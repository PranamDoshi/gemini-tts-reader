import React from 'react';
import { VoiceName, PlaybackMode } from '../types';
import { Mic2, Download, PlayCircle, Loader2 } from 'lucide-react';

interface ControlsProps {
  voice: VoiceName;
  setVoice: (v: VoiceName) => void;
  mode: PlaybackMode;
  setMode: (m: PlaybackMode) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  disabled: boolean;
}

const Controls: React.FC<ControlsProps> = ({
  voice,
  setVoice,
  mode,
  setMode,
  onGenerate,
  isGenerating,
  disabled
}) => {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Voice Selector */}
        <div className="space-y-2">
          <label className="flex items-center space-x-2 text-sm font-medium text-slate-700">
            <Mic2 className="w-4 h-4" />
            <span>Select Voice</span>
          </label>
          <select
            value={voice}
            onChange={(e) => setVoice(e.target.value as VoiceName)}
            className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none bg-white"
          >
            {Object.values(VoiceName).map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>

        {/* Mode Selector */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Output Format
          </label>
          <div className="flex bg-slate-100 p-1 rounded-lg">
            <button
              onClick={() => setMode('stream')}
              className={`flex-1 flex items-center justify-center space-x-2 py-1.5 rounded-md text-sm font-medium transition-all ${
                mode === 'stream'
                  ? 'bg-white text-brand-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <PlayCircle className="w-4 h-4" />
              <span>Stream</span>
            </button>
            <button
              onClick={() => setMode('download')}
              className={`flex-1 flex items-center justify-center space-x-2 py-1.5 rounded-md text-sm font-medium transition-all ${
                mode === 'download'
                  ? 'bg-white text-brand-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Download className="w-4 h-4" />
              <span>Download File</span>
            </button>
          </div>
        </div>
      </div>

      <button
        onClick={onGenerate}
        disabled={disabled || isGenerating}
        className="w-full py-3 bg-brand-600 hover:bg-brand-500 text-white rounded-xl font-semibold shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
      >
        {isGenerating ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Generating Speech...</span>
          </>
        ) : (
          <>
            {mode === 'stream' ? <PlayCircle className="w-5 h-5" /> : <Download className="w-5 h-5" />}
            <span>{mode === 'stream' ? 'Listen Now' : 'Generate & Download'}</span>
          </>
        )}
      </button>
    </div>
  );
};

export default Controls;
