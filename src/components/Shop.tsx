import React from 'react';
import { X, Coins, Droplet } from 'lucide-react';
import { BUILDING_STATS } from '../constants';
import thProgressionData from '../config/TownHallProgression.json';
import { BuildingType } from '../types';
import { useGameStore } from '../store/useGameStore';
import { BuildingVisual } from './BuildingVisuals';

interface ShopProps {
  onClose: () => void;
  onSelectBuilding: (type: BuildingType) => void;
}

export function Shop({ onClose, onSelectBuilding }: ShopProps) {
  const { gold, elixir, buildings } = useGameStore();
  
  const th = buildings.find(b => b.type === BuildingType.TOWN_HALL);
  const thLevel = th ? th.level : 1;
  const progression = (thProgressionData as any)[thLevel.toString()] || (thProgressionData as any)["1"];
  const limits = progression.maxBuildingCount;

  return (
    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#8B8B8B] border-4 border-[#5A5A5A] rounded-3xl w-full max-w-3xl max-h-[80vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="bg-[#5A5A5A] p-4 flex justify-between items-center border-b-4 border-[#3A3A3A]">
          <h2 className="text-2xl font-bold text-white tracking-wide drop-shadow-md">Shop</h2>
          <button onClick={onClose} className="text-slate-300 hover:text-white transition-colors bg-black/20 p-1 rounded-lg">
            <X size={28} />
          </button>
        </div>
        
        <div className="p-4 overflow-x-auto flex gap-4 bg-[#7A7A7A] snap-x snap-mandatory">
          {(Object.entries(BUILDING_STATS) as [BuildingType, typeof BUILDING_STATS[BuildingType]][]).map(([type, stats]) => {
            const levelStats = stats.levels[0];
            const canAfford = levelStats.cost.type === 'gold' ? gold >= levelStats.cost.amount : elixir >= levelStats.cost.amount;
            const currentCount = buildings.filter(b => b.type === type).length;
            const limit = limits[type] || 0;
            if (limit === 0 || type === BuildingType.TOWN_HALL || type === BuildingType.BUILDER_HUT) return null; // Don't show if 0 limit at this TH level, or if it's TH/Builder Hut
            
            const canBuild = currentCount < limit;
            const isMaxed = currentCount >= limit;
            
            return (
              <button
                key={type}
                onClick={() => {
                  if (canAfford && canBuild) {
                    onSelectBuilding(type);
                    onClose();
                  }
                }}
                disabled={!canAfford || !canBuild}
                className={`snap-center shrink-0 w-36 flex flex-col items-center p-4 rounded-2xl border-b-4 transition-all relative overflow-hidden ${
                  canAfford && canBuild
                    ? 'bg-[#9B9B9B] border-[#5A5A5A] hover:border-amber-400 hover:bg-[#A5A5A5] cursor-pointer active:translate-y-1 active:border-b-0' 
                    : 'bg-[#6A6A6A] border-[#4A4A4A] opacity-70 cursor-not-allowed'
                }`}
              >
                <div className={`absolute top-2 right-2 px-2 py-1 rounded-md text-xs font-bold text-white ${isMaxed ? 'bg-red-500/80' : 'bg-black/40'}`}>
                  {isMaxed ? 'MAXED' : `${currentCount}/${limit}`}
                </div>

                <div className="w-20 h-20 shrink-0 mb-3 relative">
                  <BuildingVisual type={type} level={1} />
                </div>
                
                <span className="text-white font-bold text-sm mb-2 text-center drop-shadow-md">{stats.name}</span>
                
                <div className={`flex items-center gap-1 font-bold text-sm bg-black/20 px-3 py-1 rounded-lg ${canAfford ? 'text-white' : 'text-red-400'}`}>
                  {levelStats.cost.amount > 0 ? (
                    <>
                      {levelStats.cost.type === 'gold' ? <Coins size={16} className="text-yellow-400" /> : <Droplet size={16} className="text-fuchsia-400" />}
                      {levelStats.cost.amount}
                    </>
                  ) : (
                    <span className="text-green-400">FREE</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
