import { useEffect, useState } from 'react';
import { Hammer, ChevronDown, ChevronUp, Clock } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { BUILDING_STATS } from '../constants';

function formatTime(seconds: number): string {
  if (seconds <= 0) return 'Done';
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return s > 0 ? `${m}m ${s}s` : `${m}m`;
  }
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function BuilderStatus() {
  const { builders, buildings, updateBuilders } = useGameStore();
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      updateBuilders();
      setTick(t => t + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [updateBuilders]);

  const total = builders.length;
  const busy = builders.filter(b => b.isBusy);
  const free = total - busy.length;
  const allFree = free === total;

  return (
    <div className="absolute top-[72px] right-3 z-40 flex flex-col items-end gap-1">
      {/* Main pill */}
      <button
        onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-2 px-3 py-2 rounded-xl border shadow-lg backdrop-blur-md transition-all
          ${allFree
            ? 'bg-slate-900/80 border-slate-700 text-white'
            : 'bg-amber-900/80 border-amber-600/70 text-amber-100'
          }`}
      >
        <div className={`p-1 rounded-lg ${allFree ? 'bg-slate-700' : 'bg-amber-600'}`}>
          <Hammer size={16} className={allFree ? 'text-slate-300' : 'text-amber-100'} />
        </div>
        <div className="flex flex-col items-start leading-none">
          <span className="text-[10px] font-semibold uppercase tracking-widest opacity-60">Builders</span>
          <span className={`text-sm font-bold ${free > 0 ? 'text-green-400' : 'text-red-400'}`}>
            {free}/{total} free
          </span>
        </div>
        {open ? <ChevronUp size={14} className="opacity-50" /> : <ChevronDown size={14} className="opacity-50" />}
      </button>

      {/* Expanded panel */}
      {open && (
        <div className="bg-slate-900/95 border border-slate-700 rounded-xl shadow-2xl backdrop-blur-md w-56 overflow-hidden animate-in slide-in-from-top-2 duration-150">
          <div className="px-3 py-2 border-b border-slate-800 text-[10px] font-bold uppercase tracking-widest text-slate-500">
            Builder Overview
          </div>
          {builders.map((builder, i) => {
            const isBusy = builder.isBusy;
            const remaining = builder.freeAtTime ? Math.max(0, Math.floor((builder.freeAtTime - Date.now()) / 1000)) : 0;
            const total_dur = builder.freeAtTime && builder.isBusy
              ? /* approximate: use building upgradeEndTime */ (() => {
                  const b = buildings.find(bld => bld.id === builder.currentBuildingId);
                  if (!b?.upgradeEndTime || !b?.isUpgrading) return remaining || 1;
                  const bStats = (BUILDING_STATS as any)[b.type];
                  const nextStats = bStats ? null : null; // just use time span
                  const span = b.upgradeEndTime - (b.upgradeEndTime - remaining * 1000 - Date.now() + Date.now());
                  return Math.max(1, Math.floor((b.upgradeEndTime - (Date.now() - remaining * 1000)) / 1000));
                })()
              : 1;
            const pct = isBusy ? Math.min(100, Math.max(0, ((total_dur - remaining) / total_dur) * 100)) : 100;

            const buildingWorkedOn = isBusy
              ? buildings.find(b => b.id === builder.currentBuildingId)
              : null;
            const bName = buildingWorkedOn
              ? `${BUILDING_STATS[buildingWorkedOn.type]?.name ?? buildingWorkedOn.type} → Lvl ${buildingWorkedOn.level + 1}`
              : null;

            return (
              <div key={builder.id} className="px-3 py-2.5 border-b border-slate-800 last:border-0">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${isBusy ? 'bg-amber-400 animate-pulse' : 'bg-green-400'}`} />
                    <span className="text-xs font-semibold text-slate-300">Builder {i + 1}</span>
                  </div>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${isBusy ? 'bg-amber-500/20 text-amber-300' : 'bg-green-500/20 text-green-300'}`}>
                    {isBusy ? 'Working' : 'Free'}
                  </span>
                </div>
                {isBusy && (
                  <>
                    {bName && <p className="text-[10px] text-slate-400 mb-1.5 truncate">{bName}</p>}
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-slate-700 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-full bg-amber-400 rounded-full transition-all duration-1000"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-amber-300 tabular-nums shrink-0">
                        <Clock size={9} />
                        {formatTime(remaining)}
                      </div>
                    </div>
                  </>
                )}
                {!isBusy && (
                  <p className="text-[10px] text-slate-500">Ready to build</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
