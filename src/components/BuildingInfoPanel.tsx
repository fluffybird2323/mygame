import { useEffect, useState } from 'react';
import { ArrowUpCircle, Clock, Coins, Droplet, X, ChevronRight, Ban, Info } from 'lucide-react';
import { Building, BuildingType } from '../types';
import { useGameStore } from '../store/useGameStore';
import { BUILDING_STATS } from '../constants';
import buildingStatsData from '../config/building_stats.json';
import thProgressionData from '../config/TownHallProgression.json';
import { toast } from '../store/useToastStore';

const rawStats = buildingStatsData as Record<string, any>;
const thProgression = thProgressionData as Record<string, any>;

function formatTime(seconds: number): string {
  if (seconds <= 0) return 'Instant';
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  if (seconds < 86400) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  return h > 0 ? `${d}d ${h}h` : `${d}d`;
}

function formatNum(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return n.toString();
}

interface Props {
  building: Building;
  onClose: () => void;
  onViewTownHallInfo?: () => void;
}

export function BuildingInfoPanel({ building, onClose, onViewTownHallInfo }: Props) {
  const { buildings, gold, elixir, upgradeBuilding, cancelUpgrade } = useGameStore();
  const [remaining, setRemaining] = useState<number>(0);

  // Countdown tick
  useEffect(() => {
    if (!building.isUpgrading || !building.upgradeEndTime) return;
    const tick = () => setRemaining(Math.max(0, Math.ceil((building.upgradeEndTime! - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [building.isUpgrading, building.upgradeEndTime]);

  const th = buildings.find(b => b.type === BuildingType.TOWN_HALL);
  const thLevel = th ? th.level : 1;
  const progression = thProgression[thLevel.toString()] || thProgression['1'];
  const maxLevel = progression.maxBuildingLevel[building.type] || 1;

  const currentStats = rawStats[building.type]?.levels[building.level.toString()];
  const nextLevelKey = (building.level + 1).toString();
  const nextStats = rawStats[building.type]?.levels[nextLevelKey];

  const isMaxed = building.level >= maxLevel;
  const isWall = building.type === BuildingType.WALL;

  const canAfford = nextStats
    ? (nextStats.buildCostGold || 0) <= gold && (nextStats.buildCostElixir || 0) <= elixir
    : false;

  const hasBuilder = useGameStore.getState().builders.some(b => !b.isBusy);

  const upgradeBlocked = !nextStats || isMaxed || building.isUpgrading
    || (!isWall && !hasBuilder)
    || !canAfford;

  const buildingName = BUILDING_STATS[building.type]?.name ?? building.type;

  return (
    <div className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-[#2a2a3e] text-white rounded-2xl border-2 border-[#4a4a6e] shadow-2xl z-40 min-w-[320px] max-w-[380px] w-full animate-in slide-in-from-bottom-8 duration-200">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#4a4a6e]">
        <div>
          <span className="font-bold text-base">{buildingName}</span>
          <span className="ml-2 text-xs bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full border border-amber-500/30">
            Lvl {building.level}
          </span>
          {isMaxed && (
            <span className="ml-2 text-xs bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/30">MAX</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {onViewTownHallInfo && (
            <button
              onClick={onViewTownHallInfo}
              className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 px-2 py-1 rounded-lg border border-blue-500/20 transition-colors"
            >
              <Info size={13} />
              View Info
            </button>
          )}
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="px-4 py-3 flex flex-col gap-3">
        {/* Description (Tesla Tower etc.) */}
        {BUILDING_STATS[building.type]?.description && (
          <p className="text-xs text-cyan-300/80 italic border-l-2 border-cyan-500/40 pl-2 leading-relaxed">
            {BUILDING_STATS[building.type].description}
          </p>
        )}
        {/* HP bar */}
        <div className="flex items-center gap-2 text-sm">
          <span className="text-slate-400 w-6">HP</span>
          <div className="flex-1 bg-slate-700 rounded-full h-2 overflow-hidden">
            <div
              className="h-full bg-green-500 rounded-full transition-all"
              style={{ width: `${Math.max(0, (building.health / building.maxHealth) * 100)}%` }}
            />
          </div>
          <span className="text-slate-300 text-xs tabular-nums">{Math.floor(building.health)}/{building.maxHealth}</span>
        </div>

        {/* Stats comparison */}
        {(currentStats || nextStats) && !building.isUpgrading && (
          <div className="bg-slate-800/60 rounded-xl p-3 text-xs flex flex-col gap-1.5">
            <div className="flex justify-between text-slate-400 mb-1">
              <span>Stat</span>
              <div className="flex gap-6">
                <span>Now</span>
                {nextStats && !isMaxed && <span className="text-amber-300">Lvl {building.level + 1}</span>}
              </div>
            </div>
            {['productionRatePerHour', 'capacity', 'damagePerSecond', 'range', 'housingSpace'].map(key => {
              const cur = currentStats?.[key];
              const nxt = nextStats?.[key];
              if (cur === undefined && nxt === undefined) return null;
              const labels: Record<string, string> = {
                productionRatePerHour: 'Prod/hr', capacity: 'Capacity',
                damagePerSecond: 'DPS', range: 'Range', housingSpace: 'Housing',
              };
              return (
                <div key={key} className="flex justify-between items-center">
                  <span className="text-slate-400">{labels[key]}</span>
                  <div className="flex gap-6 items-center">
                    <span className="text-slate-200 tabular-nums">{cur !== undefined ? formatNum(cur) : '—'}</span>
                    {nextStats && !isMaxed && (
                      <span className={`tabular-nums ${nxt !== undefined && cur !== undefined && nxt > cur ? 'text-green-400' : 'text-slate-400'}`}>
                        {nxt !== undefined ? formatNum(nxt) : '—'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Health</span>
              <div className="flex gap-6 items-center">
                <span className="text-slate-200 tabular-nums">{currentStats?.maxHealth ?? building.maxHealth}</span>
                {nextStats && !isMaxed && (
                  <span className="text-green-400 tabular-nums">{nextStats.maxHealth}</span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Upgrading state */}
        {building.isUpgrading && building.upgradeEndTime && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2 text-amber-400 font-semibold">
                <Clock size={15} className="animate-pulse" />
                <span>Upgrading to Level {building.level + 1}</span>
              </div>
              <span className="text-slate-300 tabular-nums text-xs">{formatTime(remaining)}</span>
            </div>
            {/* Progress bar */}
            {(() => {
              const totalDuration = (nextStats?.buildTimeSeconds || 1) * 1000;
              const elapsed = totalDuration - (building.upgradeEndTime - Date.now());
              const pct = Math.min(100, Math.max(0, (elapsed / totalDuration) * 100));
              return (
                <div className="bg-slate-700 rounded-full h-2 overflow-hidden">
                  <div className="h-full bg-amber-400 rounded-full transition-all duration-1000" style={{ width: `${pct}%` }} />
                </div>
              );
            })()}

            {/* Cancel */}
            {nextStats && (
              <button
                onClick={() => { cancelUpgrade(building.id); onClose(); }}
                className="flex items-center justify-center gap-2 bg-red-900/40 hover:bg-red-800/60 border border-red-700/40 text-red-300 rounded-lg px-3 py-2 text-xs font-medium transition-colors"
              >
                <Ban size={13} />
                Cancel (refund {nextStats.buildCostGold > 0 ? (
                  <><Coins size={11} className="text-yellow-400 inline mx-0.5" />{formatNum(Math.floor(nextStats.buildCostGold * 0.5))}</>
                ) : (
                  <><Droplet size={11} className="text-fuchsia-400 inline mx-0.5" />{formatNum(Math.floor(nextStats.buildCostElixir * 0.5))}</>
                )})
              </button>
            )}
          </div>
        )}

        {/* Upgrade button */}
        {!building.isUpgrading && !isMaxed && nextStats && (
          <button
            disabled={upgradeBlocked}
            onClick={() => {
              const ok = upgradeBuilding(building.id);
              if (ok) { onClose(); }
              else if (!hasBuilder && !isWall) { toast.warning('No builder available', '🔨'); }
              else if (!canAfford) { toast.error(`Not enough ${nextStats.buildCostGold > 0 ? 'Gold' : 'Elixir'}`, '💸'); }
            }}
            className={`flex items-center justify-center gap-2 rounded-xl py-3 px-4 font-bold text-sm border-b-4 transition-all active:translate-y-0.5 active:border-b-0
              ${upgradeBlocked
                ? 'bg-slate-700 border-slate-800 text-slate-500 cursor-not-allowed'
                : 'bg-amber-500 hover:bg-amber-400 border-amber-700 text-slate-900 cursor-pointer'
              }`}
          >
            <ArrowUpCircle size={18} />
            <span>Upgrade to Level {building.level + 1}</span>
            <ChevronRight size={14} className="opacity-60" />
            <div className="flex items-center gap-1 ml-1 bg-black/20 px-2 py-1 rounded-md text-xs">
              {nextStats.buildCostGold > 0 ? (
                <><Coins size={12} className="text-yellow-200" /><span className={canAfford ? '' : 'text-red-300'}>{formatNum(nextStats.buildCostGold)}</span></>
              ) : (
                <><Droplet size={12} className="text-fuchsia-200" /><span className={canAfford ? '' : 'text-red-300'}>{formatNum(nextStats.buildCostElixir)}</span></>
              )}
            </div>
            <div className="flex items-center gap-1 bg-black/20 px-2 py-1 rounded-md text-xs">
              <Clock size={11} className="opacity-70" />
              <span>{formatTime(nextStats.buildTimeSeconds || 0)}</span>
            </div>
          </button>
        )}

        {/* Disabled reasons */}
        {!building.isUpgrading && !isMaxed && nextStats && upgradeBlocked && (
          <div className="text-xs text-slate-400 text-center -mt-1">
            {!hasBuilder && !isWall && 'No builder available'}
            {hasBuilder && !canAfford && `Need ${nextStats.buildCostGold > 0 ? `${formatNum(nextStats.buildCostGold)} gold` : `${formatNum(nextStats.buildCostElixir)} elixir`}`}
          </div>
        )}
      </div>
    </div>
  );
}
