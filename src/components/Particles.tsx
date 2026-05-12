import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface Particle {
  id: string;
  x: number;
  y: number;
  type: 'gold' | 'elixir' | 'build';
}

interface ParticlesProps {
  particles: Particle[];
  onComplete: (id: string) => void;
}

export function Particles({ particles, onComplete }: ParticlesProps) {
  return (
    <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
      <AnimatePresence>
        {particles.map(p => (
          <motion.div
            key={p.id}
            initial={{ 
              opacity: 1, 
              x: p.x, 
              y: p.y, 
              scale: 0.5 
            }}
            animate={{ 
              opacity: 0, 
              y: p.y - 100, 
              scale: 1.5,
              x: p.x + (Math.random() * 40 - 20)
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1, ease: 'easeOut' }}
            onAnimationComplete={() => onComplete(p.id)}
            className="absolute font-bold text-2xl drop-shadow-lg"
          >
            {p.type === 'gold' && <span className="text-yellow-400">+</span>}
            {p.type === 'elixir' && <span className="text-fuchsia-400">+</span>}
            {p.type === 'build' && <span className="text-white">✨</span>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
