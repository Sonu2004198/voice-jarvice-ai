/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Power, Globe, Terminal, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { AudioStreamer } from './lib/audio-streamer';
import { LiveSession } from './lib/live-session';
import { Visualizer } from './components/Visualizer';

export default function App() {
  const [state, setState] = useState<'idle' | 'connecting' | 'listening' | 'speaking'>('idle');
  const [lastAction, setLastAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const streamerRef = useRef<AudioStreamer | null>(null);
  const sessionRef = useRef<LiveSession | null>(null);

  const toggleSession = async () => {
    if (state !== 'idle') {
      sessionRef.current?.close();
      streamerRef.current?.stop();
      setState('idle');
      return;
    }

    try {
      setError(null);
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY is not set. Please add it to secrets.");
      }

      sessionRef.current = new LiveSession(apiKey, {
        onAudioOutput: (base64) => streamerRef.current?.addAudioChunk(base64),
        onInterrupted: () => {},
        onTranscription: (text, isUser) => {
          console.log(`${isUser ? 'User' : 'Spark'}: ${text}`);
        },
        onStateChange: (newState) => setState(newState),
        onToolCall: async (name, args) => {
          if (name === 'openWebsite') {
            setLastAction(`Opening ${args.url}...`);
            setTimeout(() => setLastAction(null), 5000);
            window.open(args.url, '_blank');
            return { success: true };
          }
          return { error: "Unknown tool" };
        }
      });

      streamerRef.current = new AudioStreamer((base64) => {
        sessionRef.current?.sendAudio(base64);
      });

      await sessionRef.current.connect();
      await streamerRef.current.start();
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to start session");
      setState('idle');
    }
  };

  useEffect(() => {
    return () => {
      sessionRef.current?.close();
      streamerRef.current?.stop();
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#08080A] text-white flex flex-col items-center justify-between p-8 overflow-hidden font-sans relative">
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-[#FF2D95]/5 blur-[150px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-[#00F0FF]/5 blur-[150px] rounded-full" />
      </div>

      {/* Header */}
      <header className="w-full flex justify-between items-start z-10">
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <div className={cn(
              "w-2.5 h-2.5 rounded-full shadow-[0_0_10px_#FF2D95]",
              state === 'idle' ? "bg-white/20 shadow-none" : "bg-[#FF2D95] animate-pulse"
            )} />
            <span className="text-[10px] font-bold tracking-[0.2em] text-[#FF2D95] uppercase">
              {state === 'idle' ? 'Ready to Start' : 'Live Session Active'}
            </span>
          </div>
          <h1 className="text-4xl font-black italic tracking-tighter mt-1 uppercase">
            SPARK<span className="text-[#00F0FF]">.</span>
          </h1>
        </div>
        
        <div className="flex flex-col items-end gap-2">
          <div className="px-3 py-1 border border-white/10 rounded-full bg-white/5 flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-[#00F0FF]" />
            <span className="text-[9px] font-mono text-white/60 tracking-wider">GEMINI-3.1-FLASH</span>
          </div>
          <div className="text-[9px] font-mono text-white/20 uppercase tracking-[0.2em]">
            Voice Experience
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center gap-12 z-10 w-full max-w-lg">
        <div className="text-center space-y-3">
          <AnimatePresence mode="wait">
            <motion.p
              key={state}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="text-2xl font-medium text-white/90 italic leading-tight px-4"
            >
              {state === 'idle' && "\"Go ahead, bring me to life. I don't bite... much.\""}
              {state === 'connecting' && "\"Hold your horses, I'm waking up...\""}
              {state === 'listening' && "\"I'm literally all ears right now, sugar.\""}
              {state === 'speaking' && "\"Listen carefully, I'm only saying this once.\""}
            </motion.p>
          </AnimatePresence>
          {state !== 'idle' && (
            <p className="text-[#FF2D95] font-bold text-xs tracking-widest uppercase">
              Spark is {state}
            </p>
          )}
        </div>

        <Visualizer state={state} />

        <div className="w-full max-w-sm space-y-4">
          <AnimatePresence>
            {lastAction && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white/5 border border-white/10 p-5 rounded-[2rem] flex flex-col gap-2 group hover:border-[#FF2D95]/50 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#FF2D95]" />
                  <span className="text-[10px] font-bold text-[#FF2D95] uppercase tracking-wider">Tool Execution</span>
                </div>
                <p className="text-xs text-white/70 leading-relaxed font-mono italic">
                   {lastAction}
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-3xl p-4 text-red-500 text-[11px] font-mono text-center tracking-tight">
              ERROR: {error}
            </div>
          )}
        </div>
      </main>

      {/* Control Footer */}
      <footer className="w-full flex items-center justify-between z-10 max-w-3xl border-t border-white/5 pt-8">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em]">Session Control</span>
          <p className="text-[11px] text-white/60 font-medium">Click to {state === 'idle' ? 'Wake up' : 'Sleep'}</p>
        </div>

        <button
          onClick={toggleSession}
          disabled={state === 'connecting'}
          className="group relative"
        >
          {/* Animated glow when active */}
          {state !== 'idle' && (
             <motion.div 
               className="absolute inset-0 bg-[#FF2D95] blur-[30px] rounded-full"
               animate={{ scale: [1, 1.4, 1], opacity: [0.3, 0.6, 0.3] }}
               transition={{ duration: 2, repeat: Infinity }}
             />
          )}

          <div className={cn(
            "relative z-10 w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 transform group-active:scale-90",
            state === 'idle' 
              ? "bg-white/5 border border-white/10 text-white/40 hover:bg-white/10 hover:border-white/20" 
              : "bg-[#FF2D95] text-black shadow-[0_0_30px_rgba(255,45,149,0.5)]"
          )}>
            {state === 'idle' ? (
              <Power className="w-7 h-7" />
            ) : (
              <Mic className="w-7 h-7" />
            )}
          </div>
        </button>

        <div className="flex items-center gap-4">
           <button className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-[#00F0FF] hover:border-[#00F0FF]/40 transition-all">
             <Terminal className="w-5 h-5" />
           </button>
           <button className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/40 hover:text-[#00F0FF] hover:border-[#00F0FF]/40 transition-all">
             <Info className="w-5 h-5" />
           </button>
        </div>
      </footer>

      {/* Global Aesthetics */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&family=JetBrains+Mono&display=swap');
        
        body {
          font-family: 'Inter', sans-serif;
          overscroll-behavior: none;
          user-select: none;
          -webkit-tap-highlight-color: transparent;
        }

        .font-mono {
          font-family: 'JetBrains Mono', monospace;
        }
      `}</style>
    </div>
  );
}

