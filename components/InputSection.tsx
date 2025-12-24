import React, { useRef, useState } from 'react';
import { InputMode } from '../types';
import { extractTextFromPdf } from '../services/pdfService';
import { extractTextFromUrl } from '../services/urlService';
import { FileText, Link, AlignLeft, Upload, Loader2, AlertCircle } from 'lucide-react';

interface InputSectionProps {
  onTextReady: (text: string) => void;
}

const InputSection: React.FC<InputSectionProps> = ({ onTextReady }) => {
  const [mode, setMode] = useState<InputMode>('text');
  const [inputText, setInputText] = useState('');
  const [url, setUrl] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputText(e.target.value);
    onTextReady(e.target.value);
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsProcessing(true);
    try {
      const text = await extractTextFromUrl(url);
      setInputText(text);
      onTextReady(text);
      setMode('text'); // Switch to text view to show result
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setIsProcessing(true);
    try {
      if (file.type !== 'application/pdf') {
        throw new Error('Please upload a valid PDF file.');
      }
      const text = await extractTextFromPdf(file);
      setInputText(text);
      onTextReady(text);
      setMode('text');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsProcessing(false);
      // Reset input
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
      <div className="flex space-x-2 border-b border-slate-100 pb-4">
        <button
          onClick={() => setMode('text')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            mode === 'text' 
              ? 'bg-brand-50 text-brand-600' 
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <AlignLeft className="w-4 h-4" />
          <span>Text</span>
        </button>
        <button
          onClick={() => setMode('url')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            mode === 'url' 
              ? 'bg-brand-50 text-brand-600' 
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Link className="w-4 h-4" />
          <span>Web Article</span>
        </button>
        <button
          onClick={() => setMode('pdf')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            mode === 'pdf' 
              ? 'bg-brand-50 text-brand-600' 
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>PDF Upload</span>
        </button>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-3 rounded-lg flex items-start space-x-2 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {mode === 'text' && (
        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-700">
            Content to Read
          </label>
          <textarea
            value={inputText}
            onChange={handleTextChange}
            placeholder="Paste your article text or type here..."
            className="w-full h-64 p-4 rounded-lg border border-slate-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-500 outline-none resize-none text-slate-900 bg-white leading-relaxed placeholder-slate-400 shadow-inner"
          />
          <div className="text-xs text-slate-400 text-right">
            {inputText.length.toLocaleString()} characters
          </div>
        </div>
      )}

      {mode === 'url' && (
        <div className="space-y-4">
          <div className="bg-blue-50 p-4 rounded-lg text-sm text-blue-800 border border-blue-100">
            <p><strong>Note:</strong> Some websites block automated readers. If parsing fails, please copy the text and use the "Text" tab.</p>
          </div>
          <form onSubmit={handleUrlSubmit} className="flex gap-2">
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/article"
              className="flex-1 px-4 py-2 rounded-lg border border-slate-200 focus:border-brand-500 focus:ring-2 focus:ring-brand-500 outline-none bg-white text-slate-900 placeholder-slate-400"
            />
            <button
              type="submit"
              disabled={isProcessing}
              className="px-6 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-500 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-colors flex items-center shadow-sm"
            >
              {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Fetch'}
            </button>
          </form>
        </div>
      )}

      {mode === 'pdf' && (
        <div className="border-2 border-dashed border-slate-200 rounded-xl p-8 text-center hover:border-brand-300 hover:bg-slate-50 transition-all relative group">
          <input
            type="file"
            accept=".pdf"
            onChange={handleFileUpload}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            ref={fileInputRef}
            disabled={isProcessing}
          />
          <div className="flex flex-col items-center space-y-3 pointer-events-none">
            {isProcessing ? (
              <Loader2 className="w-10 h-10 text-brand-500 animate-spin" />
            ) : (
              <Upload className="w-10 h-10 text-slate-400 group-hover:text-brand-500 transition-colors" />
            )}
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-900">
                {isProcessing ? 'Extracting text...' : 'Click to upload or drag and drop'}
              </p>
              <p className="text-xs text-slate-500">PDF files only</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InputSection;