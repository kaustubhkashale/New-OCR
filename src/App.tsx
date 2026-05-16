import React, { useState, useRef } from 'react';
import { Upload, FileText, Download, Loader2, CheckCircle, AlertCircle, RefreshCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'processing' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (selectedFile.type !== 'application/pdf') {
        setError('Please upload a PDF file');
        return;
      }
      setFile(selectedFile);
      setError(null);
      setStatus('idle');
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setStatus('uploading');
    setProgress(10);
    setError(null);

    const formData = new FormData();
    formData.append('pdf', file);

    try {
      // Simulate progress while calling API
      const progressTimer = setInterval(() => {
        setProgress(prev => {
          if (prev >= 90) return prev;
          return prev + 5;
        });
      }, 800);

      setStatus('processing');
      
      const response = await fetch('/api/convert', {
        method: 'POST',
        body: formData,
      });

      clearInterval(progressTimer);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Conversion failed');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      setDownloadUrl(url);
      setProgress(100);
      setStatus('done');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Something went wrong during conversion');
      setStatus('error');
    }
  };

  const reset = () => {
    setFile(null);
    setStatus('idle');
    setProgress(0);
    setError(null);
    setDownloadUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const downloadFile = () => {
    if (downloadUrl) {
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = file ? file.name.replace('.pdf', '.docx') : 'document.docx';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] font-sans selection:bg-blue-100 p-6 md:p-12">
      <div className="max-w-3xl mx-auto">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center justify-center p-3 bg-white rounded-2xl shadow-sm mb-6">
            <FileText className="w-8 h-8 text-blue-600" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">
            PDF to Word <span className="text-blue-600">Pro</span>
          </h1>
          <p className="text-lg text-gray-500 max-w-xl mx-auto leading-relaxed">
            Preserve formatting, alignment, and Marathi + English content with precision using AI-powered extraction.
          </p>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="bg-white rounded-[32px] shadow-sm border border-gray-100 overflow-hidden"
        >
          <div className="p-8 md:p-12">
            <AnimatePresence mode="wait">
              {status === 'idle' && (
                <motion.div
                  key="idle"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-8"
                >
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-gray-200 rounded-3xl p-12 text-center cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-all group"
                  >
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handleFileChange} 
                      className="hidden" 
                      accept=".pdf"
                    />
                    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:bg-blue-100 transition-colors">
                      <Upload className="w-8 h-8 text-gray-400 group-hover:text-blue-600" />
                    </div>
                    {file ? (
                      <div className="space-y-2">
                        <p className="font-semibold text-xl truncate px-4">{file.name}</p>
                        <p className="text-gray-400 text-sm">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="font-semibold text-xl text-gray-600">Choose a PDF file</p>
                        <p className="text-gray-400">or drag and drop it here</p>
                      </div>
                    )}
                  </div>

                  <button
                    disabled={!file}
                    onClick={handleUpload}
                    className={`w-full py-4 rounded-2xl font-semibold text-lg transition-all shadow-lg shadow-blue-500/20 active:scale-[0.98] ${
                      file 
                        ? 'bg-blue-600 text-white hover:bg-blue-700' 
                        : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    Start Conversion
                  </button>
                </motion.div>
              )}

              {(status === 'uploading' || status === 'processing') && (
                <motion.div
                  key="processing"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="py-12 text-center space-y-8"
                >
                  <div className="relative w-32 h-32 mx-auto">
                    <motion.div 
                      animate={{ rotate: 360 }}
                      transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                      className="absolute inset-0 rounded-full border-4 border-gray-100 border-t-blue-600"
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-2xl font-bold text-blue-600">{progress}%</span>
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <h2 className="text-2xl font-bold">
                      {status === 'uploading' ? 'Uploading PDF...' : 'AI Processing...'}
                    </h2>
                    <p className="text-gray-400 max-w-sm mx-auto">
                      Analyzing layouts, Marathi fonts, and document structure for high-fidelity conversion.
                    </p>
                  </div>

                  <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden max-w-md mx-auto">
                    <motion.div 
                      className="bg-blue-600 h-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                    />
                  </div>
                </motion.div>
              )}

              {status === 'done' && (
                <motion.div
                  key="done"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="py-8 text-center space-y-8"
                >
                  <div className="w-20 h-20 bg-green-50 rounded-full flex items-center justify-center mx-auto text-green-600">
                    <CheckCircle className="w-10 h-10" />
                  </div>
                  
                  <div className="space-y-2">
                    <h2 className="text-3xl font-bold">Conversion Complete</h2>
                    <p className="text-gray-400">Your editable document is ready.</p>
                  </div>

                  <div className="space-y-4">
                    <button
                      onClick={downloadFile}
                      className="w-full py-4 bg-green-600 text-white rounded-2xl font-semibold text-lg hover:bg-green-700 transition-all shadow-lg shadow-green-500/20 active:scale-[0.98] flex items-center justify-center gap-2"
                    >
                      <Download className="w-5 h-5" />
                      Download Word File
                    </button>
                    
                    <button
                      onClick={reset}
                      className="text-gray-500 hover:text-gray-700 font-medium transition-colors flex items-center justify-center gap-2 mx-auto"
                    >
                      <RefreshCcw className="w-4 h-4" />
                      Convert another file
                    </button>
                  </div>
                </motion.div>
              )}

              {status === 'error' && (
                <motion.div
                  key="error"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="py-8 text-center space-y-8"
                >
                  <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto text-red-600">
                    <AlertCircle className="w-10 h-10" />
                  </div>
                  
                  <div className="space-y-2">
                    <h2 className="text-2xl font-bold text-red-600">Conversion Failed</h2>
                    <p className="text-gray-500">{error || 'An unexpected error occurred'}</p>
                  </div>

                  <button
                    onClick={reset}
                    className="w-full py-4 bg-gray-900 text-white rounded-2xl font-semibold text-lg hover:bg-black transition-all active:scale-[0.98]"
                  >
                    Try Again
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          <FeatureCard 
            icon={<Loader2 className="w-5 h-5 text-purple-600" />}
            title="AI Extraction"
            description="Deep analysis of PDF objects to preserve formatting."
          />
          <FeatureCard 
            icon={<RefreshCcw className="w-5 h-5 text-orange-600" />}
            title="Marathi Support"
            description="Perfect extraction of Marathi text and Devanagari script."
          />
          <FeatureCard 
            icon={<FileText className="w-5 h-5 text-green-600" />}
            title="Layout Lock"
            description="Alignment and table structures are faithfully replicated."
          />
        </div>

        <footer className="mt-20 text-center text-gray-400 text-sm">
          <p>© 2026 PDF to Docx Pro. Powered by Gemini AI.</p>
        </footer>
      </div>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
      <div className="mb-4">{icon}</div>
      <h3 className="font-bold mb-1">{title}</h3>
      <p className="text-sm text-gray-400">{description}</p>
    </div>
  );
}
