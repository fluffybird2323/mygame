import React from 'react';
import { BuildingType } from '../types';

interface BuildingVisualProps {
  type: BuildingType;
  level: number;
  isUpgrading?: boolean;
}

export function BuildingVisual({ type, level, isUpgrading }: BuildingVisualProps) {
  if (isUpgrading) {
    return (
      <div className="relative w-full h-full flex items-center justify-center">
        <div className="absolute bottom-0 w-3/4 h-3/4 bg-amber-900/50 rounded-sm border-2 border-dashed border-amber-600" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex gap-1">
          <div className="w-2 h-8 bg-amber-700 rotate-12" />
          <div className="w-2 h-8 bg-amber-700 -rotate-12" />
        </div>
        <div className="absolute top-2 w-full flex justify-center">
          <div className="w-1 h-1 bg-white/80 rounded-full animate-ping" />
        </div>
      </div>
    );
  }

  switch (type) {
    case BuildingType.TOWN_HALL:
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          {/* Large Stone/Wood Structure */}
          <div className="absolute bottom-0 w-5/6 h-2/3 bg-[#a8a29e] rounded-sm border-t-8 border-[#d6d3d1] shadow-2xl" />
          <div className="absolute top-1/4 w-5/6 h-1/4 bg-[#451a03]" />
          {/* Red Thatched Roof */}
          <div className="absolute top-0 w-full h-1/2 bg-[#ef4444]" style={{ clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)' }} />
          {/* Heavy Door */}
          <div className="absolute bottom-0 w-1/4 h-1/3 bg-[#78350f] rounded-t-md border-x-2 border-t-2 border-black/20" />
          {/* Banner Pole */}
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-1 h-6 bg-slate-400">
            <div className="absolute top-0 left-0 w-5 h-4 bg-red-600 animate-pulse origin-left" />
          </div>
          <div className="absolute bottom-1 right-2 text-white/50 text-[10px] font-bold">Lvl {level}</div>
        </div>
      );
    case BuildingType.GOLD_MINE:
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div className="absolute bottom-0 w-3/4 h-1/2 bg-amber-800 rounded-sm border-t-4 border-amber-700 shadow-lg" />
          <div className="absolute bottom-2 right-1 w-1/3 h-1/3 bg-slate-700 rounded-sm">
            <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-3/4 h-1/2 bg-yellow-400 rounded-t-full" />
          </div>
          <div className="absolute top-1 left-2 w-1/2 h-1/2 border-4 border-amber-900 rounded-full animate-[spin_4s_linear_infinite] border-t-amber-600" />
          <div className="absolute bottom-1 right-2 text-white/50 text-[10px] font-bold">Lvl {level}</div>
        </div>
      );
    case BuildingType.ELIXIR_COLLECTOR:
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div className="absolute bottom-0 w-3/4 h-1/3 bg-slate-600 rounded-sm border-t-4 border-slate-500 shadow-lg" />
          <div className="absolute bottom-1/4 w-1/2 h-2/3 bg-white/20 rounded-t-full border-2 border-white/40 overflow-hidden backdrop-blur-sm">
            <div className="absolute bottom-0 w-full bg-fuchsia-500/80 animate-pulse" style={{ height: '60%' }}>
              <div className="absolute bottom-0 left-1 w-1 h-1 bg-white/50 rounded-full animate-[ping_2s_infinite]" />
              <div className="absolute bottom-2 right-2 w-1.5 h-1.5 bg-white/50 rounded-full animate-[ping_3s_infinite]" />
            </div>
          </div>
          <div className="absolute bottom-1 right-2 text-white/50 text-[10px] font-bold">Lvl {level}</div>
        </div>
      );
    case BuildingType.BARRACKS:
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div className="absolute bottom-0 w-5/6 h-3/4 bg-red-600 rounded-t-3xl border-b-8 border-red-800 shadow-lg" />
          <div className="absolute bottom-0 w-1/3 h-1/2 bg-slate-900 rounded-t-full" />
          <div className="absolute bottom-2 right-2 flex gap-1">
            <div className="w-1 h-4 bg-slate-300 rotate-45" />
            <div className="w-1 h-4 bg-slate-300 -rotate-45" />
          </div>
          <div className="absolute bottom-1 right-2 text-white/50 text-[10px] font-bold">Lvl {level}</div>
        </div>
      );
    case BuildingType.ARMY_CAMP:
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div className="absolute bottom-0 w-full h-full bg-green-700/50 rounded-full border-2 border-dashed border-green-800" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1/4 h-1/4 bg-orange-500 rounded-full animate-pulse shadow-[0_0_15px_rgba(249,115,22,0.5)]" />
          <div className="absolute bottom-1 right-2 text-white/50 text-[10px] font-bold">Lvl {level}</div>
        </div>
      );
    case BuildingType.CANNON:
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          <div className="absolute bottom-0 w-2/3 h-1/3 bg-slate-700 rounded-full border-b-4 border-slate-800 shadow-lg" />
          <div className="absolute top-1/4 w-1/2 h-1/2 bg-slate-800 rounded-sm rotate-45" />
          <div className="absolute top-1/4 left-1/2 w-1/4 h-1/2 bg-slate-900 -translate-x-1/2 -translate-y-1/2 rounded-t-sm" />
          <div className="absolute bottom-1 right-2 text-white/50 text-[10px] font-bold">Lvl {level}</div>
        </div>
      );
    case BuildingType.BUILDER_HUT:
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          {/* Small Wooden Hut */}
          <div className="absolute bottom-1 w-2/3 h-1/2 bg-[#78350f] rounded-sm shadow-lg border-t-4 border-[#451a03]" />
          <div className="absolute top-1/4 w-3/4 h-1/3 bg-[#451a03]" style={{ clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)' }} />
          <div className="absolute bottom-1 w-1/4 h-1/4 bg-black/40" />
          <div className="absolute bottom-1 right-2 text-white/50 text-[10px] font-bold">Lvl {level}</div>
        </div>
      );
    case BuildingType.GOLD_STORAGE:
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          {/* Open Wooden Structure */}
          <div className="absolute bottom-0 w-5/6 h-1/4 bg-slate-700 rounded-sm" />
          <div className="absolute bottom-1 w-3/4 h-2/3 bg-[#78350f] rounded-sm border-x-4 border-slate-600">
             <div className="absolute bottom-0 w-full bg-yellow-500" style={{ height: '70%' }}>
                <div className="absolute -top-2 left-0 w-full h-3 bg-yellow-400 rounded-t-full flex flex-wrap justify-center gap-0.5 overflow-hidden">
                   {[...Array(8)].map((_, i) => <div key={i} className="w-1.5 h-1.5 bg-yellow-300 rounded-full shrink-0" />)}
                </div>
             </div>
          </div>
          <div className="absolute top-1/4 w-5/6 h-1 bg-slate-500 rounded-full" />
          <div className="absolute bottom-1 right-2 text-white/50 text-[10px] font-bold">Lvl {level}</div>
        </div>
      );
    case BuildingType.ELIXIR_STORAGE:
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          {/* Sphere on base */}
          <div className="absolute bottom-0 w-2/3 h-1/4 bg-slate-800 rounded-sm" />
          <div className="absolute bottom-2 w-3/4 h-3/4 bg-white/10 rounded-full border-2 border-white/30 overflow-hidden backdrop-blur-sm shadow-xl">
             <div className="absolute bottom-0 w-full bg-fuchsia-600/90" style={{ height: '70%' }}>
                <div className="absolute top-1 left-2 w-2 h-2 bg-white/40 rounded-full blur-[1px]" />
             </div>
          </div>
          <div className="absolute top-1 w-1/4 h-2 bg-slate-600 rounded-full" />
          <div className="absolute bottom-1 right-2 text-white/50 text-[10px] font-bold">Lvl {level}</div>
        </div>
      );
    case BuildingType.WALL:
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          {/* Heavy Stone Block */}
          <div className="w-1/2 h-1/2 bg-slate-400 rounded-sm border-2 border-slate-600 shadow-lg flex flex-col gap-1 p-1">
             <div className="w-full h-1 bg-slate-500/50" />
             <div className="w-full h-1 bg-slate-500/50" />
          </div>
        </div>
      );
    case BuildingType.ARCHER_TOWER:
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          {/* Tall Stone Tower */}
          <div className="absolute bottom-0 w-1/2 h-5/6 bg-slate-500 rounded-sm border-x-4 border-slate-600 shadow-lg" />
          <div className="absolute top-0 w-2/3 h-1/4 bg-slate-400 border-2 border-slate-500 rounded-sm" />
          <div className="absolute top-1 w-1/3 h-1/3 bg-green-800 rounded-full" />
          <div className="absolute bottom-1 right-2 text-white/50 text-[10px] font-bold">Lvl {level}</div>
        </div>
      );
    default:
      return (
        <div className="relative w-full h-full flex items-center justify-center bg-gray-500 rounded-sm">
          <span className="text-white text-xs">{type}</span>
        </div>
      );
  }
}
