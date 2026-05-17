import { useEffect, useState } from 'react';
import { X, Droplet, Clock } from 'lucide-react';
import { SpellType } from '../types';
import { useSpellStore } from '../store/spellStore';
import { useGameStore } from '../store/useGameStore';
import { BuildingType } from '../types';
import spellStatsData from '../config/spell_stats.json';

const spellStats = spellStatsData as Record<string, any>;

function formatTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

const SPELL_EMOJI: Record<string, string> = {
  LIGHTNING: '⚡', RAGE: '💜',
};

interface SpellMenuProps {
  onClose: () => void;
}

export function SpellMenu({ onClose }: SpellMenuProps) {
  const { elixir, buildings } = useGameStore();
  const { queues, spells, initQueues, addToQueue, removeFromQueue, tickQueues, getTotalSpellsUsed, getSpellCapacity } = useSpellStore();
  const [, setTick] = useState(0);

  const factoryIds = buildings.filter(b => b.type === BuildingType.SPELL_FACTORY).map(b => b.id);

  useEffect(() => {
    initQueues(factoryIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [factoryIds.join(',')]);

  useEffect(() => {
    // Advance queue state every 100ms
    const queueInterval = setInterval(tickQueues, 100);
    // Force re-render every 500ms so remaining time display stays live
    const displayInterval = setInterval(() => setTick(n => n + 1), 500);
    return () => { clearInterval(queueInterval); clearInterval(displayInterval); };
  }, [tickQueues]);

  const capacity = getSpellCapacity();
  const used = getTotalSpellsUsed();

  // Compute queue size
  const queuedCount = queues.reduce((sum, q) => sum + q.queue.length, 0);

  const totalUsed = used + queuedCount;

  // Active factory
  const primaryFactoryId = factoryIds[0] ?? '';

  return (
    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#1e1e2e] border-2 border-[#4a4a6e] rounded-3xl w-full max-w-lg flex flex-col shadow-2xl overflow-hidden max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#2a2a3e] px-5 py-4 flex justify-between items-center border-b border-[#4a4a6e]">
          <div>
            <h2 className="text-xl font-bold text-white">Brew Spells</h2>
            <p className="text-slate-400 text-xs mt-0.5">
              Capacity: <span className={totalUsed > capacity ? 'text-red-400' : 'text-emerald-400'}>{totalUsed}</span>/{capacity}
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X size={22} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1">
          {/* Spell grid */}
          <div className="p-4 grid grid-cols-3 gap-3">
            {Object.values(SpellType).map(type => {
              const stats = spellStats[type];
              if (!stats) return null;
              
              // Unlocking logic based on factory level
              const factory = buildings.find(b => b.id === primaryFactoryId);
              const factoryLevel = factory?.level ?? 1;
              const isLocked = type === SpellType.RAGE && factoryLevel < 2;

              const canAfford = elixir >= stats.costElixir;
              const canFit = totalUsed + 1 <= capacity;
              const canAdd = !isLocked && canAfford && canFit && !!primaryFactoryId;
              const brewed = spells[type]?.count ?? 0;

              return (
                <button
                  key={type}
                  disabled={!canAdd}
                  onClick={() => primaryFactoryId && addToQueue(primaryFactoryId, type)}
                  className={`flex flex-col items-center p-3 rounded-2xl border-2 transition-all relative
                    ${isLocked ? 'bg-[#1a1a2e] border-red-900/50 opacity-50 grayscale cursor-not-allowed' :
                    canAdd
                      ? 'bg-[#2a2a3e] border-[#4a4a6e] hover:border-purple-400 active:scale-95'
                      : 'bg-[#1a1a2e] border-[#2a2a3e] opacity-60 cursor-not-allowed'
                    }`}
                >
                  {brewed > 0 && (
                    <div className="absolute top-1.5 right-1.5 bg-emerald-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                      {brewed}
                    </div>
                  )}
                  {isLocked && (
                    <div className="absolute top-1.5 right-1.5 bg-red-900/80 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow">
                      Lvl 2
                    </div>
                  )}
                  <div className="text-3xl mb-1">{SPELL_EMOJI[type]}</div>
                  <span className="text-white font-bold text-xs text-center">{type.replace('_', ' ')}</span>
                  <div className="flex items-center gap-1 mt-1.5 bg-fuchsia-900/30 px-2 py-0.5 rounded-full">
                    <Droplet size={10} className="text-fuchsia-400" />
                    <span className={`text-xs font-bold ${canAfford && !isLocked ? 'text-fuchsia-300' : 'text-red-400'}`}>
                      {stats.costElixir}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 mt-1 text-slate-400 text-xs">
                    <Clock size={9} />
                    {formatTime(stats.brewTime)}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Brewing queues */}
          {queues.some(q => q.queue.length > 0) && (
            <div className="px-4 pb-4">
              <h3 className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-2">Brewing Queue</h3>
              {queues.map(q => {
                if (q.queue.length === 0) return null;
                const now = Date.now();
                return (
                  <div key={q.factoryId} className="bg-[#2a2a3e] rounded-xl p-3 mb-2">
                    <div className="text-slate-500 text-xs mb-2">Spell Factory</div>
                    {q.queue.map((item, idx) => {
                      const remaining = Math.max(0, Math.ceil((item.endTime - now) / 1000));
                      const total = Math.ceil((item.endTime - item.startTime) / 1000);
                      const pct = idx === 0 ? Math.min(100, ((total - remaining) / total) * 100) : 0;
                      return (
                        <div key={item.id} className="flex items-center gap-3 py-1.5 border-b border-[#3a3a4e] last:border-0">
                          <div className="text-lg">{SPELL_EMOJI[item.spellType]}</div>
                          <div className="flex-1 min-w-0">
                            <div className="text-white text-xs font-bold">{item.spellType.replace('_', ' ')}</div>
                            {idx === 0 && remaining > 0 && (
                              <div className="mt-1 bg-slate-700 rounded-full h-1.5 overflow-hidden">
                                <div className="h-full bg-purple-400 rounded-full transition-all duration-150" style={{ width: `${pct}%` }} />
                              </div>
                            )}
                          </div>
                          {(idx !== 0 || remaining > 0) && (
                            <span className="text-slate-400 text-xs tabular-nums">{idx === 0 ? formatTime(remaining) : formatTime(total)}</span>
                          )}
                          <button
                            onClick={() => removeFromQueue(q.factoryId, item.id)}
                            className="text-slate-600 hover:text-red-400 ml-1"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
