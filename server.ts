import express from 'express';
import path from 'path';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, AlignmentType, BorderStyle, WidthType } from 'docx';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 3000;

// Setup Multer for PDF uploads (memory storage)
const storage = multer.memoryStorage();
const upload = multer({ 
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'));
    }
  }
});

// Initialize Gemini
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Helper for alignment
const getAlignment = (align: string | undefined): any => {
  switch (align?.toLowerCase()) {
    case 'center': return AlignmentType.CENTER;
    case 'right': return AlignmentType.RIGHT;
    case 'justify': return AlignmentType.JUSTIFIED;
    default: return AlignmentType.LEFT;
  }
};

app.use(express.json());

// API route for PDF conversion
app.post('/api/convert', upload.single('pdf'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No PDF file uploaded' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is not configured in the server environment.' });
    }

    const pdfBase64 = req.file.buffer.toString('base64');

    // Prompt Gemini to extract structured data with high fidelity
    const prompt = `Analyze this PDF document and extract its content into a highly precise structured JSON format. 
    The document contains Marathi and English text, and special symbols such as circled numbers (①, ②, ❸, ④), bullets, and other unique characters.
    
    CRITICAL INSTRUCTIONS:
    1. EXTRACT ALL TEXT PERFECTLY: Do not omit any symbols, characters, or punctuations. Special symbols like ①, ②, ❸, ④ MUST be preserved as Unicode characters in the strings.
    2. MARATHI FIDELITY: Ensure Marathi text (Devanagari script) is extracted with 100% accuracy, preserving all matras and conjuncts.
    3. EXACT ALIGNMENT: Identify the alignment of every paragraph (left, center, right, or justify).
    4. TABLE TRACING: If there are tables, trace them exactly. Capture all rows and columns. If a table contains Marathi or symbols, preserve them inside the cells.
    5. FORMATTING: Capture font size and weight (bold/italic) as accurately as possible.
    
    The JSON should be an object with a "sections" array. Each section has "elements".
    Elements can be of type "paragraph" or "table".
    
    For Paragraphs:
    - text: string (including all special symbols)
    - bold: boolean
    - italic: boolean
    - alignment: "left" | "center" | "right" | "justify"
    - size: number (font size in points, e.g., 12. Try to be precise.)
    
    For Tables:
    - rows: array of array of objects. Each cell object should be: { "text": string, "bold": boolean, "alignment": string }
    
    Maintain the absolute exact order of appearance.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: 'application/pdf',
                data: pdfBase64
              }
            }
          ]
        }
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            sections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  elements: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        type: { type: Type.STRING },
                        text: { type: Type.STRING },
                        bold: { type: Type.BOOLEAN },
                        italic: { type: Type.BOOLEAN },
                        alignment: { type: Type.STRING },
                        size: { type: Type.NUMBER },
                        rows: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.ARRAY,
                            items: {
                              type: Type.OBJECT,
                              properties: {
                                text: { type: Type.STRING },
                                bold: { type: Type.BOOLEAN },
                                alignment: { type: Type.STRING }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    const structuredData = JSON.parse(response.text);

    // Build Docx
    const docChildren: any[] = [];

    structuredData.sections.forEach((section: any) => {
      section.elements.forEach((el: any) => {
        if (el.type === 'paragraph') {
          docChildren.push(
            new Paragraph({
              alignment: getAlignment(el.alignment),
              children: [
                new TextRun({
                  text: el.text || '',
                  bold: !!el.bold,
                  italics: !!el.italic,
                  size: el.size ? el.size * 2 : 24, // docx uses half-points (12pt = 24)
                }),
              ],
              spacing: {
                after: 120,
              }
            })
          );
        } else if (el.type === 'table' && el.rows) {
          const rows = el.rows.map((row: any[]) => 
            new TableRow({
              children: row.map(cell => 
                new TableCell({
                  children: [
                    new Paragraph({ 
                      children: [
                        new TextRun({
                          text: cell.text || '',
                          bold: !!cell.bold
                        })
                      ],
                      alignment: getAlignment(cell.alignment)
                    })
                  ],
                  width: { size: 100 / row.length, type: WidthType.PERCENTAGE },
                })
              ),
            })
          );
          docChildren.push(new Table({ 
            rows,
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 1 },
              bottom: { style: BorderStyle.SINGLE, size: 1 },
              left: { style: BorderStyle.SINGLE, size: 1 },
              right: { style: BorderStyle.SINGLE, size: 1 },
            }
          }));
          // Add spacing after table
          docChildren.push(new Paragraph({ text: "" }));
        }
      });
    });

    const doc = new Document({
      sections: [{
        children: docChildren,
      }],
    });

    const docBuffer = await Packer.toBuffer(doc);

    res.setHeader('Content-Disposition', 'attachment; filename="converted_document.docx"');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.send(docBuffer);

  } catch (error) {
    console.error('Conversion error:', error);
    res.status(500).json({ error: 'Failed to convert PDF. Please try again.' });
  }
});

// Vite middleware setup
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
