import { useState, useEffect, useRef, useCallback } from 'react';
import { Sword, Clock, Star, Coins, Droplet, X, ChevronRight, Zap, Flame } from 'lucide-react';
import { TroopType, BattleTroop, SpellType, BuildingType } from '../types';
import { useGameStore } from '../store/useGameStore';
import { useTrainingStore } from '../store/trainingStore';
import { useSpellStore } from '../store/spellStore';
import { createBattleState, tickBattle, endBattle, castSpell } from '../combat/BattleEngine';
import { AttackScene3D } from './3d/AttackScene3D';
import { AttackMap } from './AttackMap';
import { CampaignLevel } from '../config/campaign_levels';
import sampleBaseData from '../config/sample_base_th3.json';
import troopStatsData from '../config/troop_stats.json';

const troopStats = troopStatsData as Record<string, any>;

const TROOP_EMOJI: Record<string, string> = {
  BARBARIAN: '⚔️', ARCHER: '🏹', GIANT: '🦣',
  WALL_BREAKER: '💣', BALLOON: '🎈', WIZARD: '🔮',
};

const SPELL_INFO: Record<string, { emoji: string; name: string; color: string }> = {
  LIGHTNING: { emoji: '⚡', name: 'Lightning', color: 'amber' },
  RAGE: { emoji: '💜', name: 'Rage', color: 'purple' },
};

function formatTime(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

interface AttackViewProps {
  onClose: () => void;
}

export function AttackView({ onClose }: AttackViewProps) {
  const { addGold, addElixir, updateCampaignProgress } = useGameStore();
  const { army, consumeArmy } = useTrainingStore();
  const { spells, consumeSpells } = useSpellStore();
  const initialSpellsRef = useRef<Record<string, number>>({});

  const [phase, setPhase] = useState<'map' | 'prep' | 'battle' | 'results'>('map');
  const [selectedLevel, setSelectedLevel] = useState<CampaignLevel | null>(null);
  const [selectedTroop, setSelectedTroop] = useState<TroopType | null>(null);
  const [selectedSpell, setSelectedSpell] = useState<SpellType | null>(null);
  const [battleState, setBattleState] = useState(() => createBattleState(sampleBaseData));
  const [, forceRender] = useState(0);
  const battleRef = useRef(battleState);
  battleRef.current = battleState;
  const rafRef = useRef<number>(0);
  const lastTickRef = useRef<number>(0);

  const deployedRef = useRef<TroopType[]>([]);

  // Army summary for prep screen
  const armyEntries = Object.entries(army).filter(([, v]) => v.count > 0);
  const totalTroops = armyEntries.reduce((s, [, v]) => s + v.count, 0);

  const startBattle = () => {
    const fresh = createBattleState(selectedLevel ? selectedLevel.baseData : sampleBaseData);
    setBattleState(fresh);
    battleRef.current = fresh;
    deployedRef.current = [];
    lastTickRef.current = performance.now();
    setPhase('battle');
    // Select first available troop
    const first = armyEntries[0]?.[0] as TroopType | undefined;
    setSelectedTroop(first ?? null);
    setSelectedSpell(null);

    // Initialize spell inventory based on player's brewed spells
    const initSpells: Record<string, number> = {};
    for (const [type, data] of Object.entries(spells)) {
      initSpells[type] = data.count;
    }
    fresh.spellInventory = initSpells;
    initialSpellsRef.current = { ...initSpells };
  };

  // Game loop
  useEffect(() => {
    if (phase !== 'battle') return;
    const loop = (now: number) => {
      const delta = Math.min((now - lastTickRef.current) / 1000, 0.1);
      lastTickRef.current = now;
      tickBattle(battleRef.current, delta);
      forceRender(n => n + 1);
      if (!battleRef.current.ended) {
        rafRef.current = requestAnimationFrame(loop);
      } else {
        setPhase('results');
      }
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase]);

  const handleDeploy = useCallback((tx: number, tz: number) => {
    if (phase !== 'battle') return;
    const bs = battleRef.current;
    if (bs.ended) return;

    // Spell mode: cast spell instead of deploying troop
    if (selectedSpell) {
      const success = castSpell(bs, selectedSpell, tx, tz);
      if (success) {
        // Check if more of this spell remain
        const remaining = bs.spellInventory[selectedSpell] ?? 0;
        if (remaining <= 0) setSelectedSpell(null);
        forceRender(n => n + 1);
      }
      return;
    }

    if (!selectedTroop) return;
    const remaining = (army[selectedTroop]?.count ?? 0) - deployedRef.current.filter(t => t === selectedTroop).length;
    if (remaining <= 0) return;

    const stats = troopStats[selectedTroop]?.levels?.['1'];
    if (!stats) return;

    const newTroop: BattleTroop = {
      id: `troop-${Date.now()}-${Math.random()}`,
      type: selectedTroop,
      level: 1,
      x: Math.max(0, Math.min(87, tx)),
      z: Math.max(0, Math.min(87, tz)),
      hp: stats.health,
      maxHp: stats.health,
      state: 'IDLE',
      targetBuildingId: null,
      lastAttackTime: 0,
      canFly: stats.canFly,
    };

    battleRef.current.troops.push(newTroop);
    deployedRef.current.push(selectedTroop);
    forceRender(n => n + 1);
  }, [phase, selectedTroop, selectedSpell, army]);

  const handleEndBattle = () => {
    const bs = battleRef.current;
    endBattle(bs, 'surrender');
    setPhase('results');
  };

  const handleReturnHome = () => {
    const bs = battleRef.current;
    addGold(bs.lootGold);
    addElixir(bs.lootElixir);
    // Consume all deployed troops and cast spells
    consumeArmy(deployedRef.current);
    
    const usedSpells: Record<string, number> = {};
    for (const [type, initialCount] of Object.entries(initialSpellsRef.current)) {
      const remaining = bs.spellInventory[type as SpellType] ?? 0;
      if (initialCount > remaining) {
        usedSpells[type] = initialCount - remaining;
      }
    }
    if (Object.keys(usedSpells).length > 0) {
      consumeSpells(usedSpells as Record<SpellType, number>);
    }

    if (selectedLevel) {
      updateCampaignProgress(selectedLevel.id, bs.stars);
    }
    onClose();
  };

  // --- MAP SCREEN ---
  if (phase === 'map') {
    return (
      <AttackMap 
        onClose={onClose}
        onSelectLevel={(level) => {
          setSelectedLevel(level);
          setPhase('prep');
        }}
      />
    );
  }

  // --- PREP SCREEN ---
  if (phase === 'prep') {
    return (
      <div className="absolute inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
        <div className="bg-[#1e1e2e] border-2 border-[#4a4a6e] rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
          <div className="bg-[#2a2a3e] px-5 py-4 flex justify-between items-center border-b border-[#4a4a6e]">
            <h2 className="text-xl font-bold text-white flex items-center gap-2"><Sword size={20} className="text-amber-400" /> Attack</h2>
            <button onClick={onClose} className="text-slate-400 hover:text-white p-1"><X size={22} /></button>
          </div>
          <div className="p-5 flex flex-col gap-4">
            <div className="bg-[#2a2a3e] rounded-xl p-4">
              <div className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-3">Your Army ({totalTroops} troops)</div>
              {armyEntries.length === 0 ? (
                <div className="text-slate-500 text-sm text-center py-4">No troops trained. Go train some first!</div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {armyEntries.map(([type, { count }]) => (
                    <div key={type} className="flex flex-col items-center bg-[#1e1e2e] rounded-xl px-3 py-2 min-w-[60px]">
                      <div className="text-2xl">{TROOP_EMOJI[type]}</div>
                      <div className="text-white font-bold text-sm">{count}</div>
                      <div className="text-slate-500 text-xs">{type.replace('_', ' ')}</div>
                    </div>
                  ))}
                </div>
              )}
              {Object.keys(spells).length > 0 && (
                <div className="flex flex-wrap gap-3 mt-3 pt-3 border-t border-slate-700">
                  {Object.entries(spells).map(([type, { count }]) => (
                    <div key={type} className="flex flex-col items-center bg-[#1e1e2e] rounded-xl px-3 py-2 min-w-[60px]">
                      <div className="text-2xl">{SPELL_INFO[type]?.emoji}</div>
                      <div className="text-white font-bold text-sm">{count}</div>
                      <div className="text-slate-500 text-xs">{type.replace('_', ' ')}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="bg-amber-900/20 border border-amber-500/30 rounded-xl p-3 text-amber-200 text-sm">
              Attacking {selectedLevel ? `${selectedLevel.name} (TH${selectedLevel.thLevel})` : 'Sample Base'} — 3 minute time limit
            </div>
            <button
              onClick={startBattle}
              disabled={armyEntries.length === 0}
              className="bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-500 text-slate-900 font-bold py-3 px-6 rounded-xl flex items-center justify-center gap-2 text-base border-b-4 border-amber-700 disabled:border-slate-800 active:translate-y-0.5 active:border-b-0 transition-all"
            >
              <Sword size={18} /> Find Match <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- RESULTS SCREEN ---
  if (phase === 'results') {
    const bs = battleRef.current;
    return (
      <div className="absolute inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
        <div className="bg-[#1e1e2e] border-2 border-[#4a4a6e] rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden">
          <div className="bg-[#2a2a3e] px-5 py-4 text-center border-b border-[#4a4a6e]">
            <h2 className="text-2xl font-bold text-white">Battle Over!</h2>
          </div>
          <div className="p-5 flex flex-col items-center gap-5">
            {/* Stars */}
            <div className="flex gap-3">
              {[1, 2, 3].map(s => (
                <Star key={s} size={40} className={s <= bs.stars ? 'text-amber-400 fill-amber-400' : 'text-slate-600'} />
              ))}
            </div>
            <div className="text-slate-300 font-bold text-lg">{Math.floor(bs.destructionPct)}% Destruction</div>
            {/* Loot */}
            <div className="flex gap-6">
              <div className="flex flex-col items-center bg-amber-900/20 px-4 py-3 rounded-xl border border-amber-500/30">
                <Coins size={20} className="text-amber-400 mb-1" />
                <span className="text-amber-300 font-bold text-xl">+{bs.lootGold.toLocaleString()}</span>
                <span className="text-slate-400 text-xs">Gold</span>
              </div>
              <div className="flex flex-col items-center bg-fuchsia-900/20 px-4 py-3 rounded-xl border border-fuchsia-500/30">
                <Droplet size={20} className="text-fuchsia-400 mb-1" />
                <span className="text-fuchsia-300 font-bold text-xl">+{bs.lootElixir.toLocaleString()}</span>
                <span className="text-slate-400 text-xs">Elixir</span>
              </div>
            </div>
            <div className="text-slate-500 text-sm">
              {deployedRef.current.length} troops expended
            </div>
            <button
              onClick={handleReturnHome}
              className="w-full bg-amber-500 hover:bg-amber-400 text-slate-900 font-bold py-3 rounded-xl text-base border-b-4 border-amber-700 active:translate-y-0.5 active:border-b-0 transition-all"
            >
              Return Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- BATTLE SCREEN ---
  const bs = battleRef.current;
  const remaining = bs.timeLimit - (Date.now() - bs.startTime);

  // Per-type remaining counts
  const deployedCounts = deployedRef.current.reduce((acc, t) => {
    acc[t] = (acc[t] ?? 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const remainingArmy: Record<string, number> = {};
  for (const [type, { count }] of Object.entries(army)) {
    remainingArmy[type] = count - (deployedCounts[type] ?? 0);
  }

  return (
    <div className="absolute inset-0 z-50 flex flex-col overflow-hidden">
      {/* 3D scene fills the background */}
      <AttackScene3D battleRef={battleRef} onDeploy={handleDeploy} isSpellMode={!!selectedSpell} />

      {/* Top HUD overlay */}
      <div className="relative z-10 bg-black/60 px-4 py-2 flex items-center justify-between flex-shrink-0 pointer-events-auto">
        <div className="flex items-center gap-2 text-amber-300 font-bold">
          <Clock size={16} />
          <span className={`tabular-nums text-lg ${remaining < 30000 ? 'text-red-400 animate-pulse' : ''}`}>
            {formatTime(remaining)}
          </span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-slate-300">{Math.floor(bs.destructionPct)}% 💥</span>
          <div className="flex gap-1">
            {[1,2,3].map(s => <Star key={s} size={16} className={s <= bs.stars ? 'text-amber-400 fill-amber-400' : 'text-slate-600'} />)}
          </div>
        </div>
        <button onClick={handleEndBattle} className="bg-red-600/80 hover:bg-red-500 text-white px-3 py-1 rounded-lg text-sm font-bold">
          End
        </button>
      </div>

      {/* Spacer to push bottom bar down */}
      <div className="flex-1 pointer-events-none" />

      {/* Bottom bar: troop bar + spell bar */}
      <div className="relative z-10 bg-black/70 px-3 py-2 flex gap-2 overflow-x-auto flex-shrink-0 pointer-events-auto">
        {/* Troop buttons */}
        {Object.values(TroopType).map(type => {
          const count = remainingArmy[type] ?? 0;
          if (count <= 0 && !(army[type]?.count)) return null;
          return (
            <button
              key={type}
              onClick={() => { setSelectedTroop(type); setSelectedSpell(null); }}
              className={`flex flex-col items-center px-3 py-1.5 rounded-xl border-2 min-w-[56px] transition-all
                ${selectedTroop === type && !selectedSpell ? 'border-amber-400 bg-amber-500/20' : 'border-slate-700 bg-slate-800/60'}
                ${count === 0 ? 'opacity-40' : ''}
              `}
            >
              <div className="text-xl">{TROOP_EMOJI[type]}</div>
              <div className={`font-bold text-xs ${count === 0 ? 'text-red-400' : 'text-white'}`}>{count}</div>
            </button>
          );
        })}

        {/* Divider */}
        {Object.keys(bs.spellInventory).length > 0 && (
          <div className="w-px bg-slate-600 mx-1 self-stretch" />
        )}

        {/* Spell buttons */}
        {Object.entries(bs.spellInventory).map(([spellType, count]) => {
          const info = SPELL_INFO[spellType];
          if (!info) return null;
          return (
            <button
              key={spellType}
              onClick={() => {
                if (count > 0) {
                  setSelectedSpell(spellType as SpellType);
                  setSelectedTroop(null);
                }
              }}
              className={`flex flex-col items-center px-3 py-1.5 rounded-xl border-2 min-w-[56px] transition-all
                ${selectedSpell === spellType ? 'border-purple-400 bg-purple-500/20 ring-2 ring-purple-400/50' : 'border-slate-700 bg-slate-800/60'}
                ${count === 0 ? 'opacity-40' : ''}
              `}
            >
              <div className="text-xl">{info.emoji}</div>
              <div className={`font-bold text-xs ${count === 0 ? 'text-red-400' : 'text-white'}`}>{count}</div>
            </button>
          );
        })}
      </div>

      {/* Spell mode indicator */}
      {selectedSpell && (
        <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-20 bg-purple-600/90 text-white px-4 py-1.5 rounded-full text-sm font-bold animate-pulse pointer-events-none">
          🎯 Tap map to cast {SPELL_INFO[selectedSpell]?.name ?? selectedSpell}
        </div>
      )}
    </div>
  );
}
