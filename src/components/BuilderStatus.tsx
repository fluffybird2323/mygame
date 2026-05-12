import React, { useEffect } from 'react';
import { Hammer } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

export function BuilderStatus() {
  const { builders, updateBuilders, assignBuilderToTask } = useGameStore();

  useEffect(() => {
    // Update builder status every second
    const interval = setInterval(() => {
      updateBuilders();
    }, 1000);
    return () => clearInterval(interval);
  }, [updateBuilders]);

  const totalBuilders = builders.length;
  const busyBuilders = builders.filter(b => b.isBusy);
  const freeBuilders = totalBuilders - busyBuilders.length;

  return (
    <div className="absolute top-4 right-4 flex flex-col gap-2 z-40">
      <div className="bg-slate-900/80 backdrop-blur-md border-2 border-slate-700 p-2 rounded-xl flex items-center gap-3 shadow-lg">
        <div className="bg-amber-600 p-2 rounded-lg">
          <Hammer className="text-amber-100" size={20} />
        </div>
        <div className="flex flex-col pr-2">
          <span className="text-white font-bold text-sm">
            Builders
          </span>
          <span className={`font-bold text-xs ${freeBuilders > 0 ? 'text-green-400' : 'text-red-400'}`}>
            {freeBuilders}/{totalBuilders} Free
          </span>
        </div>
      </div>
      
      {/* Show timers for busy builders */}
      {busyBuilders.map((builder, i) => {
        const remainingSeconds = builder.freeAtTime ? Math.max(0, Math.floor((builder.freeAtTime - Date.now()) / 1000)) : 0;
        return (
          <div key={builder.id} className="bg-slate-900/80 backdrop-blur-md border border-slate-700 p-2 rounded-lg text-xs font-bold text-amber-400 text-right shadow-md">
            Working... {remainingSeconds}s
          </div>
        );
      })}

      {/* Debug button to assign a builder */}
      {freeBuilders > 0 && (
        <button 
          onClick={() => assignBuilderToTask(10)}
          className="bg-purple-600/80 hover:bg-purple-500 text-white font-bold py-1 px-2 rounded border border-purple-400 text-xs shadow-lg transition-colors"
        >
          Debug: Assign 10s Task
        </button>
      )}
    </div>
  );
}
