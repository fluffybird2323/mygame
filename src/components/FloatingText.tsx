import { useState, useEffect, useRef, useCallback } from 'react';

export interface FloatingTextEntry {
  id: string;
  text: string;
  x: number; // screen-space pixels from left
  y: number; // screen-space pixels from top
  color: string;
  size?: 'sm' | 'md' | 'lg';
}

interface FloatingTextLayerProps {
  entries: FloatingTextEntry[];
}

function FloatingTextItem({ entry }: { entry: FloatingTextEntry }) {
  const [phase, setPhase] = useState<'enter' | 'float' | 'exit'>('enter');

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('float'), 50);
    const t2 = setTimeout(() => setPhase('exit'), 900);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  const sizeClass = entry.size === 'lg' ? 'text-2xl' : entry.size === 'sm' ? 'text-sm' : 'text-base';

  return (
    <div
      className={`absolute pointer-events-none font-black select-none drop-shadow-lg tabular-nums ${sizeClass} transition-all duration-700 ease-out`}
      style={{
        left: entry.x,
        top: entry.y,
        color: entry.color,
        transform: phase === 'enter' ? 'translateY(0px) scale(1.3)' : phase === 'float' ? 'translateY(-48px) scale(1)' : 'translateY(-64px) scale(0.85)',
        opacity: phase === 'exit' ? 0 : 1,
        textShadow: '0 2px 8px rgba(0,0,0,0.8)',
        zIndex: 9999,
      }}
    >
      {entry.text}
    </div>
  );
}

export function FloatingTextLayer({ entries }: FloatingTextLayerProps) {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: 9998 }}>
      {entries.map(e => <FloatingTextItem key={e.id} entry={e} />)}
    </div>
  );
}

// Hook to manage floating text state
export function useFloatingText() {
  const [entries, setEntries] = useState<FloatingTextEntry[]>([]);
  const counterRef = useRef(0);

  const spawn = useCallback((
    text: string,
    screenX: number,
    screenY: number,
    color: string,
    size: FloatingTextEntry['size'] = 'md'
  ) => {
    const id = `ft-${Date.now()}-${counterRef.current++}`;
    setEntries(prev => [...prev.slice(-20), { id, text, x: screenX, y: screenY, color, size }]);
    setTimeout(() => setEntries(prev => prev.filter(e => e.id !== id)), 1200);
  }, []);

  return { entries, spawn };
}
