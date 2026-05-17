import { create } from 'zustand';
import { SpellType, SpellQueueItem, SpellFactoryQueue, BuildingType } from '../types';
import spellStatsData from '../config/spell_stats.json';
import buildingStatsData from '../config/building_stats.json';
import { useGameStore } from './useGameStore';

const spellStats = spellStatsData as Record<string, any>;
const buildingStatsJson = buildingStatsData as Record<string, any>;

function getSpellStats(type: SpellType) {
  return spellStats[type] ?? null;
}

export interface SpellState {
  queues: SpellFactoryQueue[];
  // Brewed spells: type -> count
  spells: Record<string, { count: number; level: number }>;

  initQueues: (factoryIds: string[]) => void;
  addToQueue: (factoryId: string, spellType: SpellType) => boolean;
  removeFromQueue: (factoryId: string, itemId: string) => void;
  tickQueues: () => void;
  getTotalSpellsUsed: () => number;
  getSpellCapacity: () => number;
  consumeSpells: (usedSpells: Record<SpellType, number>) => void;
  clearSpells: () => void;
}

export const useSpellStore = create<SpellState>((set, get) => ({
  queues: [],
  spells: {},

  initQueues: (factoryIds) => {
    const existing = get().queues;
    const updated: SpellFactoryQueue[] = factoryIds.map(id => {
      const found = existing.find(q => q.factoryId === id);
      return found ?? { factoryId: id, queue: [] };
    });
    set({ queues: updated });
  },

  addToQueue: (factoryId, spellType) => {
    const gameState = useGameStore.getState();
    const stats = getSpellStats(spellType);
    if (!stats) return false;

    // A spell factory level determines unlocked spells
    const factory = gameState.buildings.find(b => b.id === factoryId);
    if (!factory) return false;
    
    if (spellType === SpellType.RAGE && factory.level < 2) return false;

    const totalUsed = get().getTotalSpellsUsed();
    const capacity = get().getSpellCapacity();
    
    // Check total queued + built spells
    const queuedCount = get().queues.reduce((sum, q) => sum + q.queue.length, 0);
    if (totalUsed + queuedCount + 1 > capacity) return false;
    if (gameState.elixir < stats.costElixir) return false;

    // Deduct cost
    useGameStore.getState().spendElixir(stats.costElixir);

    const queues = get().queues;
    const queueIdx = queues.findIndex(q => q.factoryId === factoryId);
    if (queueIdx === -1) return false;

    const queue = queues[queueIdx].queue;
    const prevEnd = queue.length > 0 ? queue[queue.length - 1].endTime : Date.now();
    const newItem: SpellQueueItem = {
      id: `sq-${Date.now()}-${Math.random()}`,
      spellType,
      level: 1,
      startTime: prevEnd,
      endTime: prevEnd + stats.brewTime * 1000,
    };

    const newQueues = queues.map((q, i) =>
      i === queueIdx ? { ...q, queue: [...q.queue, newItem] } : q
    );
    set({ queues: newQueues });
    return true;
  },

  removeFromQueue: (factoryId, itemId) => {
    // Refund training cost
    const queues = get().queues;
    const queue = queues.find(q => q.factoryId === factoryId)?.queue ?? [];
    const item = queue.find(i => i.id === itemId);
    if (item) {
      const stats = getSpellStats(item.spellType);
      if (stats) useGameStore.getState().addElixir(stats.costElixir);
    }

    const newQueues = queues.map(q => {
      if (q.factoryId !== factoryId) return q;
      const filtered = q.queue.filter(i => i.id !== itemId);
      // Re-chain timestamps
      let prevEnd = Date.now();
      const rechained = filtered.map(i => {
        const start = Math.max(prevEnd, i.startTime);
        const duration = i.endTime - i.startTime;
        prevEnd = start + duration;
        return { ...i, startTime: start, endTime: prevEnd };
      });
      return { ...q, queue: rechained };
    });
    set({ queues: newQueues });
  },

  tickQueues: () => {
    const now = Date.now();
    const queues = get().queues;
    const spells = { ...get().spells };
    let changed = false;

    const newQueues = queues.map(q => {
      let currentQueue = [...q.queue];
      while (currentQueue.length > 0 && now >= currentQueue[0].endTime) {
        const first = currentQueue.shift()!;
        const key = first.spellType;
        spells[key] = spells[key]
          ? { count: spells[key].count + 1, level: first.level }
          : { count: 1, level: first.level };
        changed = true;
      }
      return { ...q, queue: currentQueue };
    });

    if (changed) set({ queues: newQueues, spells });
    else if (JSON.stringify(newQueues) !== JSON.stringify(queues)) set({ queues: newQueues });
  },

  getTotalSpellsUsed: () => {
    const spells = get().spells;
    return Object.values(spells).reduce((sum, s) => sum + s.count, 0);
  },

  getSpellCapacity: () => {
    const buildings = useGameStore.getState().buildings;
    return buildings.reduce((sum, b) => {
      if (b.type !== 'SPELL_FACTORY') return sum;
      const cap = buildingStatsJson['SPELL_FACTORY']?.levels?.[b.level.toString()]?.maxSpells ?? 1;
      return sum + cap;
    }, 0);
  },

  consumeSpells: (usedSpells) => {
    const spells = { ...get().spells };
    for (const [type, count] of Object.entries(usedSpells)) {
      if (spells[type] && spells[type].count >= count) {
        spells[type] = { ...spells[type], count: spells[type].count - count };
        if (spells[type].count === 0) delete spells[type];
      }
    }
    set({ spells });
  },

  clearSpells: () => set({ spells: {} }),
}));
