import { useEffect } from 'react';
import { X, Droplet, Clock } from 'lucide-react';
import { TroopType } from '../types';
import { useTrainingStore } from '../store/trainingStore';
import { useGameStore } from '../store/useGameStore';
import { BuildingType } from '../types';
import troopStatsData from '../config/troop_stats.json';

const troopStats = troopStatsData as Record<string, any>;

function formatTime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
}

const TROOP_EMOJI: Record<string, string> = {
  BARBARIAN: '⚔️', ARCHER: '🏹', GIANT: '🦣',
  WALL_BREAKER: '💣', BALLOON: '🎈', WIZARD: '🔮',
};

// Barracks level required to unlock each troop
const TROOP_UNLOCK_BARRACKS: Record<string, number> = {
  BARBARIAN: 1, ARCHER: 2, GIANT: 3,
  WALL_BREAKER: 4, BALLOON: 5, WIZARD: 5,
};

interface TrainingMenuProps {
  onClose: () => void;
}

export function TrainingMenu({ onClose }: TrainingMenuProps) {
  const { elixir, buildings } = useGameStore();
  const { queues, army, initQueues, addToQueue, removeFromQueue, tickQueues, getTotalHousingUsed, getArmyCapacity } = useTrainingStore();

  const barracksBuildings = buildings.filter(b => b.type === BuildingType.BARRACKS);
  const barracksIds = barracksBuildings.map(b => b.id);
  const maxBarracksLevel = barracksBuildings.reduce((max, b) => Math.max(max, b.level), 0);

  useEffect(() => {
    initQueues(barracksIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [barracksIds.join(',')]);

  useEffect(() => {
    const interval = setInterval(tickQueues, 100);
    return () => clearInterval(interval);
  }, [tickQueues]);

  const capacity = getArmyCapacity();
  const used = getTotalHousingUsed();

  // Compute queue size (housing used in queues)
  const queuedHousing = queues.reduce((sum, q) => {
    return sum + q.queue.reduce((s, item) => {
      const ts = troopStats[item.troopType]?.levels?.['1'];
      return s + (ts?.housingSpace ?? 1);
    }, 0);
  }, 0);

  const totalUsed = used + queuedHousing;

  // Active barracks (first one for simplicity)
  const primaryBarracksId = barracksIds[0] ?? '';

  return (
    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#1e1e2e] border-2 border-[#4a4a6e] rounded-3xl w-full max-w-lg flex flex-col shadow-2xl overflow-hidden max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#2a2a3e] px-5 py-4 flex justify-between items-center border-b border-[#4a4a6e]">
          <div>
            <h2 className="text-xl font-bold text-white">Train Troops</h2>
            <p className="text-slate-400 text-xs mt-0.5">
              Army: <span className={totalUsed > capacity ? 'text-red-400' : 'text-emerald-400'}>{totalUsed}</span>/{capacity}
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X size={22} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1">
          {/* Troop grid */}
          <div className="p-4 grid grid-cols-3 gap-3">
            {Object.values(TroopType).map(type => {
              const stats = troopStats[type]?.levels?.['1'];
              if (!stats) return null;
              const requiredBarracks = TROOP_UNLOCK_BARRACKS[type] ?? 1;
              const isLocked = maxBarracksLevel < requiredBarracks;
              const canAfford = elixir >= stats.trainingCostElixir;
              const canFit = totalUsed + stats.housingSpace <= capacity;
              const canAdd = !isLocked && canAfford && canFit && !!primaryBarracksId;
              const trained = army[type]?.count ?? 0;

              return (
                <button
                  key={type}
                  disabled={!canAdd}
                  onClick={() => !isLocked && primaryBarracksId && addToQueue(primaryBarracksId, type)}
                  className={`flex flex-col items-center p-3 rounded-2xl border-2 transition-all relative
                    ${isLocked
                      ? 'bg-[#111118] border-[#1e1e2e] opacity-50 cursor-not-allowed grayscale'
                      : canAdd
                        ? 'bg-[#2a2a3e] border-[#4a4a6e] hover:border-amber-400 active:scale-95'
                        : 'bg-[#1a1a2e] border-[#2a2a3e] opacity-60 cursor-not-allowed'
                    }`}
                >
                  {/* Lock overlay */}
                  {isLocked && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-black/40 z-10">
                      <span className="text-lg">🔒</span>
                      <span className="text-[10px] text-slate-400 font-bold mt-0.5">Lvl {requiredBarracks}</span>
                    </div>
                  )}
                  {trained > 0 && !isLocked && (
                    <div className="absolute top-1.5 right-1.5 bg-emerald-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                      {trained}
                    </div>
                  )}
                  <div className="text-3xl mb-1">{TROOP_EMOJI[type]}</div>
                  <span className="text-white font-bold text-xs text-center">{type.replace('_', ' ')}</span>
                  {!isLocked && (
                    <>
                      <div className="flex items-center gap-1 mt-1.5 bg-fuchsia-900/30 px-2 py-0.5 rounded-full">
                        <Droplet size={10} className="text-fuchsia-400" />
                        <span className={`text-xs font-bold ${canAfford ? 'text-fuchsia-300' : 'text-red-400'}`}>
                          {stats.trainingCostElixir}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 mt-1 text-slate-400 text-xs">
                        <Clock size={9} />
                        {formatTime(stats.trainingTime)}
                      </div>
                      <div className="text-slate-500 text-xs mt-0.5">🏠 {stats.housingSpace}</div>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          {/* Training queues */}
          {queues.some(q => q.queue.length > 0) && (
            <div className="px-4 pb-4">
              <h3 className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-2">Training Queue</h3>
              {queues.map(q => {
                if (q.queue.length === 0) return null;
                const now = Date.now();
                return (
                  <div key={q.barracksId} className="bg-[#2a2a3e] rounded-xl p-3 mb-2">
                    <div className="text-slate-500 text-xs mb-2">Barracks</div>
                    {q.queue.map((item, idx) => {
                      const remaining = Math.max(0, Math.ceil((item.endTime - now) / 1000));
                      const total = Math.ceil((item.endTime - item.startTime) / 1000);
                      const pct = idx === 0 ? Math.min(100, ((total - remaining) / total) * 100) : 0;
                      return (
                        <div key={item.id} className="flex items-center gap-3 py-1.5 border-b border-[#3a3a4e] last:border-0">
                          <div className="text-lg">{TROOP_EMOJI[item.troopType]}</div>
                          <div className="flex-1 min-w-0">
                            <div className="text-white text-xs font-bold">{item.troopType.replace('_', ' ')}</div>
                            {idx === 0 && remaining > 0 && (
                              <div className="mt-1 bg-slate-700 rounded-full h-1.5 overflow-hidden">
                                <div className="h-full bg-amber-400 rounded-full transition-all duration-150" style={{ width: `${pct}%` }} />
                              </div>
                            )}
                          </div>
                          {(idx !== 0 || remaining > 0) && (
                            <span className="text-slate-400 text-xs tabular-nums">{idx === 0 ? formatTime(remaining) : formatTime(total)}</span>
                          )}
                          <button
                            onClick={() => removeFromQueue(q.barracksId, item.id)}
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
