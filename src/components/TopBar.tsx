import React from 'react';
import { Coins, Droplet, Plus } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

export function TopBar() {
  const { gold, elixir, maxGold, maxElixir, addGold, addElixir } = useGameStore();

  return (
    <div className="absolute top-0 left-0 w-full p-4 flex justify-between items-start pointer-events-none z-40">
      {/* Player Stats */}
      <div className="flex flex-col gap-2 pointer-events-auto">
        <div className="bg-slate-900/80 backdrop-blur-md border-2 border-slate-700 p-2 rounded-xl flex items-center gap-3 shadow-lg min-w-[200px]">
          <div className="bg-yellow-500/20 p-2 rounded-lg relative overflow-hidden">
            <Coins className="text-yellow-400 relative z-10" size={20} />
            <div className="absolute bottom-0 left-0 w-full bg-yellow-500/30" style={{ height: `${(gold / maxGold) * 100}%` }} />
          </div>
          <div className="flex flex-col flex-1">
            <span className="text-white font-bold text-sm tracking-wide">Gold</span>
            <span className="font-bold text-yellow-400 text-sm">{Math.floor(gold).toLocaleString()} <span className="text-slate-400 text-xs">/ {maxGold.toLocaleString()}</span></span>
          </div>
        </div>
        
        <div className="bg-slate-900/80 backdrop-blur-md border-2 border-slate-700 p-2 rounded-xl flex items-center gap-3 shadow-lg min-w-[200px]">
          <div className="bg-fuchsia-500/20 p-2 rounded-lg relative overflow-hidden">
            <Droplet className="text-fuchsia-400 relative z-10" size={20} />
            <div className="absolute bottom-0 left-0 w-full bg-fuchsia-500/30" style={{ height: `${(elixir / maxElixir) * 100}%` }} />
          </div>
          <div className="flex flex-col flex-1">
            <span className="text-white font-bold text-sm tracking-wide">Elixir</span>
            <span className="font-bold text-fuchsia-400 text-sm">{Math.floor(elixir).toLocaleString()} <span className="text-slate-400 text-xs">/ {maxElixir.toLocaleString()}</span></span>
          </div>
        </div>
      </div>

      {/* Debug Buttons */}
      <div className="flex flex-col gap-2 pointer-events-auto mt-16 mr-32">
        <button onClick={() => addGold(100000)} className="bg-yellow-600/80 hover:bg-yellow-500 text-white font-bold py-1 px-2 rounded border border-yellow-400 text-xs shadow-lg flex items-center gap-1 transition-colors">
          <Plus size={12} /> Max Gold
        </button>
        <button onClick={() => addElixir(100000)} className="bg-fuchsia-600/80 hover:bg-fuchsia-500 text-white font-bold py-1 px-2 rounded border border-fuchsia-400 text-xs shadow-lg flex items-center gap-1 transition-colors">
          <Plus size={12} /> Max Elixir
        </button>
        <button 
          onClick={() => useGameStore.getState().finishAllUpgrades()} 
          className="bg-emerald-600/80 hover:bg-emerald-500 text-white font-bold py-1 px-2 rounded border border-emerald-400 text-xs shadow-lg flex items-center gap-1 transition-colors"
        >
          <Plus size={12} /> Finish All
        </button>
      </div>
    </div>
  );
}
