import React, { useState, useRef, useEffect } from 'react';
import { VoiceName, PlaybackMode } from './types';
import { generateSpeechStream, generateSpeech } from './services/geminiService';
import { decode, decodeAudioData, createWavBlob } from './services/audioUtils';
import InputSection from './components/InputSection';
import Controls from './components/Controls';
import { Sparkles, StopCircle, Volume2, Play, Pause, Info, Loader2 } from 'lucide-react';

export default function App() {
  const [text, setText] = useState('');
  const [voice, setVoice] = useState<VoiceName>(VoiceName.Kore);
  const [mode, setMode] = useState<PlaybackMode>('stream');
  const [isGenerating, setIsGenerating] = useState(false);
  
  // Audio Streaming States
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isStreamActive, setIsStreamActive] = useState(false);
  const [totalDuration, setTotalDuration] = useState(0);
  const [isBuffering, setIsBuffering] = useState(false);

  // Refs for low-level audio management
  const audioCtxRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const audioPlaybackStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const animationFrameRef = useRef<number | null>(null);
  const playbackSpeedRef = useRef<number>(1);

  // Initialize or get audio context
  const getAudioContext = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    return audioCtxRef.current;
  };

  const cleanupAudio = () => {
    sourcesRef.current.forEach(source => {
      try { source.stop(); } catch (e) {}
    });
    sourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    audioPlaybackStartTimeRef.current = 0;
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    setIsPlaying(false);
    setIsStreamActive(false);
    setElapsedTime(0);
    setTotalDuration(0);
    setIsBuffering(false);
  };

  const updateProgress = () => {
    if (!audioCtxRef.current || audioPlaybackStartTimeRef.current === 0) return;
    
    const ctx = audioCtxRef.current;
    if (ctx.state === 'running') {
      // Real-time position = (current_time - start_time) * speed
      // This gives the "content time" passed
      const played = (ctx.currentTime - audioPlaybackStartTimeRef.current) * playbackSpeedRef.current;
      setElapsedTime(Math.min(played, totalDuration));

      // Check if we've run out of buffer while still generating
      if (played >= totalDuration - 0.1 && isGenerating) {
        setIsBuffering(true);
      } else {
        setIsBuffering(false);
      }
    }
    animationFrameRef.current = requestAnimationFrame(updateProgress);
  };

  const handleGenerate = async () => {
    if (!text.trim()) return;

    cleanupAudio();
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') await ctx.resume();
    
    setIsGenerating(true);

    if (mode === 'stream') {
      let isFirstChunk = true;

      try {
        const streamResponse = await generateSpeechStream(text, voice);
        
        for await (const chunk of streamResponse) {
          const base64 = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (base64) {
            const rawBytes = decode(base64);
            const audioBuffer = await decodeAudioData(rawBytes, ctx);
            
            if (isFirstChunk) {
              isFirstChunk = false;
              setIsStreamActive(true);
              setIsPlaying(true);
              audioPlaybackStartTimeRef.current = ctx.currentTime;
              nextStartTimeRef.current = ctx.currentTime;
              animationFrameRef.current = requestAnimationFrame(updateProgress);
            }

            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.playbackRate.value = playbackSpeedRef.current;
            source.connect(ctx.destination);
            
            // Calculate scheduling
            const startTime = Math.max(nextStartTimeRef.current, ctx.currentTime);
            source.start(startTime);
            
            // Duration of this chunk at current speed
            const chunkDuration = audioBuffer.duration; // Content duration
            nextStartTimeRef.current = startTime + (chunkDuration / playbackSpeedRef.current);
            setTotalDuration(prev => prev + chunkDuration);

            sourcesRef.current.add(source);
            source.onended = () => {
              sourcesRef.current.delete(source);
              if (sourcesRef.current.size === 0 && !isGenerating) {
                setIsPlaying(false);
                if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
              }
            };
          }
        }
      } catch (error) {
        console.error("Streaming failed:", error);
        alert("Streaming failed. Please check your connection.");
        cleanupAudio();
      } finally {
        setIsGenerating(false);
      }
    } else {
      // Download Mode logic
      try {
        const base64 = await generateSpeech(text, voice);
        const rawBytes = decode(base64);
        const wavBlob = createWavBlob(rawBytes);
        const url = URL.createObjectURL(wavBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `speech-${voice}-${Date.now()}.wav`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } catch (e) {
        alert("Download failed.");
      } finally {
        setIsGenerating(false);
      }
    }
  };

  const togglePlayPause = async () => {
    const ctx = getAudioContext();
    if (ctx.state === 'running') {
      await ctx.suspend();
      setIsPlaying(false);
    } else {
      await ctx.resume();
      setIsPlaying(true);
    }
  };

  const changeSpeed = (speed: number) => {
    setPlaybackSpeed(speed);
    playbackSpeedRef.current = speed;
    
    // Update all currently playing and scheduled nodes
    sourcesRef.current.forEach(source => {
      source.playbackRate.setTargetAtTime(speed, getAudioContext().currentTime, 0.1);
    });

    // Recalculate nextStartTimeRef for the remaining queue
    // This is an approximation since chunks are already scheduled in the context's timeline
    // The most robust way is to set playbackRate on all nodes as we did above.
  };

  const formatTime = (time: number) => {
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-12 pb-32">
      <header className="mb-10 text-center space-y-3">
        <div className="flex items-center justify-center space-x-3 mb-4">
          <div className="bg-brand-100 p-3 rounded-2xl">
            <Sparkles className="w-8 h-8 text-brand-600" />
          </div>
        </div>
        <h1 className="text-4xl font-bold text-slate-900 tracking-tight">
          Gemini <span className="text-brand-600">TTS Reader</span>
        </h1>
        <p className="text-lg text-slate-600 max-w-2xl mx-auto">
          Experience real-time speech generation with Gemini 2.5. Fast, fluid, and natural.
        </p>
      </header>

      <main className="space-y-8">
        <InputSection onTextReady={setText} />
        
        <Controls 
          voice={voice}
          setVoice={setVoice}
          mode={mode}
          setMode={setMode}
          onGenerate={handleGenerate}
          isGenerating={isGenerating}
          disabled={!text.trim() || (isStreamActive && isGenerating)}
        />

        {isStreamActive && (
          <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 w-full max-w-2xl px-4 z-50">
            <div className="bg-slate-900 text-white rounded-2xl shadow-2xl p-4 flex flex-col space-y-4 animate-in fade-in slide-in-from-bottom-4 border border-slate-700">
              
              {/* Status & Progress Bar */}
              <div className="space-y-1">
                <div className="flex justify-between items-center text-[10px] uppercase tracking-wider font-bold">
                   <div className="flex items-center space-x-2">
                     {isBuffering || isGenerating ? (
                       <Loader2 className="w-3 h-3 text-brand-400 animate-spin" />
                     ) : (
                       <span className="w-2 h-2 rounded-full bg-green-500"></span>
                     )}
                     <span className="text-slate-400">
                       {isBuffering ? 'Buffering...' : isGenerating ? 'Streaming Chunks...' : 'Playback Finished'}
                     </span>
                   </div>
                   <div className="space-x-2">
                    <span className="text-brand-400">{formatTime(elapsedTime)}</span>
                    <span className="text-slate-600">/</span>
                    <span className="text-slate-400">{formatTime(totalDuration)}</span>
                   </div>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-brand-500 transition-all duration-150 ease-linear" 
                    style={{ width: `${Math.min(100, (elapsedTime / Math.max(0.1, totalDuration)) * 100)}%` }}
                  ></div>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="bg-brand-500/10 p-2 rounded-xl">
                    <Volume2 className={`w-5 h-5 ${isPlaying ? 'text-brand-400' : 'text-slate-400'}`} />
                  </div>
                  <div className="hidden sm:block">
                    <p className="font-semibold text-sm leading-tight">Live Audio</p>
                    <p className="text-xs text-slate-400">{voice} Voice</p>
                  </div>
                </div>

                {/* Main Controls */}
                <div className="flex items-center space-x-4">
                  <button 
                    onClick={togglePlayPause}
                    className="w-12 h-12 flex items-center justify-center bg-brand-600 hover:bg-brand-500 rounded-full text-white transition-all shadow-lg active:scale-95"
                  >
                    {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-1" />}
                  </button>
                </div>

                {/* Speed & Close */}
                <div className="flex items-center space-x-3">
                  <div className="flex bg-slate-800 rounded-lg p-1">
                    {[0.75, 1, 1.5, 2].map((s) => (
                      <button
                        key={s}
                        onClick={() => changeSpeed(s)}
                        className={`px-2 py-1 text-[10px] font-bold rounded-md transition-all ${
                          playbackSpeed === s ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {s}x
                      </button>
                    ))}
                  </div>
                  <button 
                    onClick={cleanupAudio}
                    className="p-2 text-slate-400 hover:text-red-400 transition-colors"
                    title="Stop & Clear"
                  >
                    <StopCircle className="w-6 h-6" />
                  </button>
                </div>
              </div>
              
              {isGenerating && (
                <div className="flex items-center space-x-2 text-[10px] text-slate-500 justify-center bg-slate-800/50 py-1 rounded">
                  <Info className="w-3 h-3" />
                  <span>AI is generating subsequent chunks. Playback started automatically.</span>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
      
      <footer className="mt-16 text-center text-slate-400 text-sm">
        <p>Real-time processing powered by Gemini 2.5 Flash Native Audio API</p>
      </footer>
    </div>
  );
}