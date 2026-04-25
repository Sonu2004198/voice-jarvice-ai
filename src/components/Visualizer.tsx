import { motion, AnimatePresence } from 'motion/react';
import React from 'react';
import { cn } from '@/src/lib/utils';

interface VisualizerProps {
  state: 'idle' | 'connecting' | 'listening' | 'speaking';
}

export const Visualizer: React.FC<VisualizerProps> = ({ state }) => {
  return (
    <div className="relative w-72 h-72 flex items-center justify-center">
      {/* Outer glow - Pulsing Pink/Cyan */}
      <motion.div
        className="absolute inset-0 rounded-full bg-gradient-to-r from-[#FF2D95]/10 to-[#00F0FF]/10 blur-[100px]"
        animate={{
          scale: state === 'speaking' ? [1, 1.3, 1] : 1,
          opacity: state === 'idle' ? 0.05 : 0.4,
        }}
        transition={{ duration: 3, repeat: Infinity }}
      />

      {/* Decorative Outer Rings from theme */}
      <div className="absolute -inset-12 rounded-full border border-[#FF2D95]/10 scale-90 opacity-40" />
      <div className="absolute -inset-8 rounded-full border border-[#00F0FF]/20 scale-95 opacity-50" />

      {/* Central Core - High Contrast */}
      <motion.div
        className="relative z-10 w-44 h-44 rounded-full bg-gradient-to-br from-[#121214] to-[#050505] flex items-center justify-center border border-white/10 shadow-[0_0_60px_rgba(255,45,149,0.2)]"
        animate={{
          boxShadow: state === 'speaking' 
            ? "0 0 80px rgba(255,45,149,0.4)" 
            : "0 0 50px rgba(37,99,235,0.1)",
        }}
      >
        <div className="w-40 h-40 rounded-full flex items-center justify-center overflow-hidden">
           {/* Waveform Bars */}
           <div className="flex items-end gap-1.5 h-20">
             {[...Array(7)].map((_, i) => {
               const isCyan = i === 3;
               return (
                 <motion.div
                   key={i}
                   className={cn(
                     "w-2 rounded-full",
                     isCyan ? "bg-[#00F0FF] shadow-[0_0_15px_#00F0FF]" : "bg-[#FF2D95]"
                   )}
                   animate={{
                     height: state === 'speaking' || state === 'listening' 
                       ? [12, 60, 30, 50, 12] 
                       : 6,
                   }}
                   transition={{
                     duration: 0.6,
                     repeat: Infinity,
                     delay: i * 0.08,
                   }}
                 />
               );
             })}
           </div>
        </div>

        {/* Status Badge */}
        <AnimatePresence>
          {state !== 'idle' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="absolute -bottom-4 left-1/2 -translate-x-1/2 bg-[#FF2D95] text-black text-[10px] font-black px-4 py-1 rounded-full whitespace-nowrap shadow-[0_4px_20px_rgba(255,45,149,0.5)] uppercase tracking-wider"
            >
              {state === 'connecting' && "Connecting..."}
              {state === 'listening' && "Listening..."}
              {state === 'speaking' && "Spark Speaking"}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
