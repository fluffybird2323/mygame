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
          {/* Stone Base Platform */}
          <div className="absolute bottom-1 w-3/4 h-1/3 bg-[#9ca3af] rounded-full border-b-4 border-[#6b7280] shadow-lg" />
          {/* Wooden Carriage Mount */}
          <div className="absolute bottom-3 w-1/2 h-1/3 bg-[#78350f] rounded-t-md shadow-inner" />
          {/* Steel Cannon Barrel pointing up-right */}
          <div className="absolute top-1/4 left-1/4 w-3/4 h-1/3 bg-[#d1d5db] rounded-r-lg rounded-l-sm border-2 border-[#9ca3af] -rotate-[25deg] shadow-lg flex items-center justify-end overflow-hidden">
             {/* Iron Band */}
             <div className="absolute left-1/3 w-1.5 h-full bg-[#6b7280]" />
             {/* Muzzle Hole */}
             <div className="w-2 h-3/4 bg-[#111827] rounded-l-full mr-0.5" />
          </div>
          <div className="absolute bottom-1 right-2 text-white/50 text-[10px] font-bold">Lvl {level}</div>
        </div>
      );
    case BuildingType.MORTAR:
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          {/* Heavy Stone Base */}
          <div className="absolute bottom-1 w-4/5 h-1/3 bg-[#374151] rounded-lg border-b-4 border-[#1e293b] shadow-lg" />
          {/* Thick Mortar Tube pointing up */}
          <div className="absolute bottom-2 w-3/5 h-[55%] bg-[#475569] rounded-t-xl rounded-b-md border-2 border-[#1e293b] flex flex-col items-center shadow-xl">
            {/* Hollow Opening */}
            <div className="w-4/5 h-1/4 bg-[#050505] rounded-[100%] mt-1 shadow-inner" />
            {/* Glowing Accent Band */}
            <div className="w-full h-1 bg-cyan-400 mt-1.5 opacity-80" />
          </div>
          {/* Stacked Mortar Shells */}
          <div className="absolute bottom-2 left-1 w-3 h-3 bg-slate-900 rounded-full shadow-md" />
          <div className="absolute bottom-2 right-1 w-3 h-3 bg-slate-900 rounded-full shadow-md" />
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
          {/* Stone tower shaft */}
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2/5 h-4/5 bg-stone-500 rounded-sm border-x-2 border-stone-600 shadow-lg" />
          {/* Battlements top */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/5 h-1/5 bg-stone-400 border-2 border-stone-500 flex justify-around items-end px-0.5">
            <div className="w-1/4 h-3/4 bg-stone-500 rounded-t-sm" />
            <div className="w-1/4 h-3/4 bg-stone-500 rounded-t-sm" />
            <div className="w-1/4 h-3/4 bg-stone-500 rounded-t-sm" />
          </div>
          {/* Archer figure */}
          <div className="absolute" style={{ bottom: '52%', left: '50%', transform: 'translateX(-50%)' }}>
            <div className="w-2 h-2 bg-amber-700 rounded-full mx-auto" />
            <div className="w-3 h-3 bg-green-800 mx-auto" />
          </div>
          {/* Arrow */}
          <div className="absolute" style={{ bottom: '55%', right: '18%', width: '30%', height: '2px', background: '#92400e', transform: 'rotate(-30deg)' }} />
          <div className="absolute bottom-1 right-2 text-white/50 text-[10px] font-bold">Lvl {level}</div>
        </div>
      );
    case BuildingType.TESLA_TOWER:
      return (
        <div className="relative w-full h-full flex items-center justify-center">
          {/* Tall pagoda tower */}
          <div className="absolute bottom-0 w-1/2 h-4/5 bg-slate-700 rounded-sm border-x-2 border-slate-800 shadow-lg" />
          {/* Tier rings */}
          <div className="absolute w-3/4 h-1 bg-cyan-500/60 rounded-full" style={{ bottom: '50%' }} />
          <div className="absolute w-2/3 h-1 bg-cyan-400/60 rounded-full" style={{ bottom: '65%' }} />
          {/* Apex eye glow */}
          <div className="absolute top-1 left-1/2 -translate-x-1/2 w-1/3 h-1/3 bg-cyan-400 rounded-full shadow-[0_0_6px_2px_rgba(34,211,238,0.8)]" />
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
