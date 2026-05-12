import React from 'react';
import { X, Shield } from 'lucide-react';
import { BuildingType } from '../types';
import { BUILDING_STATS } from '../constants';
import thProgressionData from '../config/TownHallProgression.json';

const thProgression = thProgressionData as Record<string, any>;

interface TownHallInfoPanelProps {
  level: number;
  onClose: () => void;
}

export function TownHallInfoPanel({ level, onClose }: TownHallInfoPanelProps) {
  const progression = thProgression[level.toString()];
  if (!progression) return null;

  return (
    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#8B8B8B] border-4 border-[#5A5A5A] rounded-3xl w-full max-w-md max-h-[80vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95">
        <div className="bg-orange-600 p-4 flex justify-between items-center border-b-4 border-orange-800">
          <div className="flex items-center gap-2">
            <Shield className="text-orange-200" size={24} />
            <h2 className="text-2xl font-bold text-white tracking-wide drop-shadow-md">Town Hall Level {level}</h2>
          </div>
          <button onClick={onClose} className="text-orange-200 hover:text-white transition-colors bg-black/20 p-1 rounded-lg">
            <X size={28} />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto bg-[#7A7A7A] flex flex-col gap-4 text-white">
          <p className="font-bold text-lg mb-2 text-slate-200 border-b-2 border-[#5A5A5A] pb-2">Maximum Buildings Allowed</p>
          
          <div className="grid grid-cols-2 gap-4">
            {(Object.entries(progression.maxBuildingCount) as [BuildingType, number][]).map(([type, maxCount]) => {
              if (maxCount === 0 || type === BuildingType.TOWN_HALL) return null;
              
              const stats = BUILDING_STATS[type];
              if (!stats) return null;

              return (
                <div key={type} className="bg-[#5A5A5A] rounded-xl p-3 border-2 border-[#4A4A4A] flex flex-col items-center gap-2">
                  <span className="font-bold text-sm text-center">{stats.name}</span>
                  <div className="bg-black/30 px-3 py-1 rounded-full font-bold text-amber-400">
                    Max: {maxCount}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
