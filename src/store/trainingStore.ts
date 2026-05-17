import { create } from 'zustand';
import { TroopType, TrainingQueueItem, BarracksQueue, TroopStats, BuildingType } from '../types';
import troopStatsData from '../config/troop_stats.json';
import buildingStatsData from '../config/building_stats.json';
import { useGameStore } from './useGameStore';
import { getUnlockedTroops } from '../config/barracks_unlocks';

const troopStats = troopStatsData as Record<string, any>;
const buildingStatsJson = buildingStatsData as Record<string, any>;

function getTroopStats(type: TroopType, level: number = 1): TroopStats | null {
  return troopStats[type]?.levels?.[level.toString()] ?? null;
}

function getHighestBarracksLevel(): number {
  const buildings = useGameStore.getState().buildings;
  let maxLevel = 1;
  for (const b of buildings) {
    if (b.type === BuildingType.BARRACKS as string && b.level > maxLevel) {
      maxLevel = b.level;
    }
  }
  return maxLevel;
}

export interface TrainingState {
  queues: BarracksQueue[];
  // Trained army: type → count
  army: Record<string, { count: number; level: number }>;

  initQueues: (barracksIds: string[]) => void;
  addToQueue: (barracksId: string, troopType: TroopType) => boolean;
  removeFromQueue: (barracksId: string, itemId: string) => void;
  tickQueues: () => void;
  getTotalHousingUsed: () => number;
  getArmyCapacity: () => number;
  consumeArmy: (deployed: TroopType[]) => void;
  clearArmy: () => void;
  getUnlockedTroopTypes: () => TroopType[];
}

export const useTrainingStore = create<TrainingState>((set, get) => ({
  queues: [],
  army: {},

  initQueues: (barracksIds) => {
    const existing = get().queues;
    const updated: BarracksQueue[] = barracksIds.map(id => {
      const found = existing.find(q => q.barracksId === id);
      return found ?? { barracksId: id, queue: [] };
    });
    set({ queues: updated });
  },

  addToQueue: (barracksId, troopType) => {
    const gameState = useGameStore.getState();
    const stats = getTroopStats(troopType);
    if (!stats) return false;

    // Check if troop is unlocked at highest barracks level
    const unlocked = get().getUnlockedTroopTypes();
    if (!unlocked.includes(troopType)) return false;

    const totalUsed = get().getTotalHousingUsed();
    const capacity = get().getArmyCapacity();
    if (totalUsed + stats.housingSpace > capacity) return false;
    if (gameState.elixir < stats.trainingCostElixir) return false;
    useGameStore.getState().spendElixir(stats.trainingCostElixir);

    const queues = get().queues;
    const queueIdx = queues.findIndex(q => q.barracksId === barracksId);
    if (queueIdx === -1) return false;

    const queue = queues[queueIdx].queue;
    const prevEnd = queue.length > 0 ? queue[queue.length - 1].endTime : Date.now();
    const newItem: TrainingQueueItem = {
      id: `tq-${Date.now()}-${Math.random()}`,
      troopType,
      level: 1,
      startTime: prevEnd,
      endTime: prevEnd, // Set to 0 training time for instant readiness
    };

    const newQueues = queues.map((q, i) =>
      i === queueIdx ? { ...q, queue: [...q.queue, newItem] } : q
    );
    set({ queues: newQueues });
    return true;
  },

  removeFromQueue: (barracksId, itemId) => {
    // Refund training cost
    const queues = get().queues;
    const queue = queues.find(q => q.barracksId === barracksId)?.queue ?? [];
    const item = queue.find(i => i.id === itemId);
    if (item) {
      const stats = getTroopStats(item.troopType, item.level);
      if (stats) useGameStore.getState().addElixir(stats.trainingCostElixir);
    }

    const newQueues = queues.map(q => {
      if (q.barracksId !== barracksId) return q;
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
    const army = { ...get().army };
    let changed = false;

    const newQueues = queues.map(q => {
      let currentQueue = [...q.queue];
      while (currentQueue.length > 0 && now >= currentQueue[0].endTime) {
        const first = currentQueue.shift()!;
        const key = first.troopType;
        army[key] = army[key]
          ? { count: army[key].count + 1, level: first.level }
          : { count: 1, level: first.level };
        changed = true;
      }
      return { ...q, queue: currentQueue };
    });

    if (changed) set({ queues: newQueues, army });
    else if (JSON.stringify(newQueues) !== JSON.stringify(queues)) set({ queues: newQueues });
  },

  getTotalHousingUsed: () => {
    const army = get().army;
    return Object.entries(army).reduce((sum, [type, { count }]) => {
      const stats = getTroopStats(type as TroopType);
      return sum + (stats?.housingSpace ?? 1) * count;
    }, 0);
  },

  getArmyCapacity: () => {
    const buildings = useGameStore.getState().buildings;
    return buildings.reduce((sum, b) => {
      if (b.type !== 'ARMY_CAMP') return sum;
      const cap = buildingStatsJson['ARMY_CAMP']?.levels?.[b.level.toString()]?.housingSpace ?? 20;
      return sum + cap;
    }, 0);
  },

  consumeArmy: (deployed) => {
    const army = { ...get().army };
    for (const type of deployed) {
      if (army[type] && army[type].count > 0) {
        army[type] = { ...army[type], count: army[type].count - 1 };
        if (army[type].count === 0) delete army[type];
      }
    }
    set({ army });
  },

  clearArmy: () => set({ army: {} }),

  getUnlockedTroopTypes: () => {
    const level = getHighestBarracksLevel();
    return getUnlockedTroops(level);
  },
}));
