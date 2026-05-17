import { create } from 'zustand';
import { Building, BuildingType, GameState, Builder } from '../types';
import buildingStatsData from '../config/building_stats.json';
import thProgressionData from '../config/TownHallProgression.json';
import { BuildingManager } from '../core/BuildingManager';
import { BuilderManager } from '../core/BuilderManager';
import { TROOP_STATS } from '../constants';
import { loadBase, saveBase, type PersistedState } from '../api';

const buildingStats = buildingStatsData as Record<string, any>;
const thProgression = thProgressionData as Record<string, any>;

export const buildingManager = new BuildingManager();
export const builderManager = new BuilderManager();

let saveTimer: ReturnType<typeof setTimeout> | null = null;

interface GameStore extends GameState {
  playerId: string;
  serverLoaded: boolean;
  addGold: (amount: number) => void;
  addElixir: (amount: number) => void;
  spendGold: (amount: number) => boolean;
  spendElixir: (amount: number) => boolean;
  placeBuilding: (type: BuildingType, x: number, z: number) => boolean;
  moveBuilding: (id: string, x: number, z: number) => boolean;
  moveBuildings: (updates: { id: string; x: number; z: number }[]) => boolean;
  recalculateCaps: () => void;
  collectResources: (buildingId: string) => void;
  updatePassiveGeneration: () => void;
  trainTroop: (type: string) => boolean;
  useTroop: (type: string) => boolean;
  upgradeBuilding: (id: string) => boolean;
  cancelUpgrade: (id: string) => void;
  queueUpgrade: (id: string) => boolean;
  cancelQueuedUpgrade: (id: string) => void;
  finishUpgrade: (id: string) => void;
  upgradeWalls: (ids: string[]) => boolean;
  resetBase: () => void;
  setEditing: (isEditing: boolean) => void;
  setMovingBuildingId: (id: string | null) => void;
  assignBuilderToTask: (durationSeconds: number) => boolean;
  updateBuilders: () => void;
  dismissTHCelebration: () => void;
  dismissOfflineToast: () => void;
  setSelectedWallIds: (ids: string[]) => void;
  finishAllUpgrades: () => void;
  updateCampaignProgress: (levelId: string, stars: number) => void;
  loadFromServer: () => Promise<void>;
  saveToServer: () => void;
}

const initializeManagers = () => {
  const initialBuilders: Builder[] = [
    { id: 'builder-1', isBusy: false, currentBuildingId: null, freeAtTime: null },
    { id: 'builder-2', isBusy: false, currentBuildingId: null, freeAtTime: null }
  ];
  builderManager.setBuilders(initialBuilders);

  const th = buildingManager.instantiateBuilding(BuildingType.TOWN_HALL, { x: 20, z: 20 });
  const hut1 = buildingManager.instantiateBuilding(BuildingType.BUILDER_HUT, { x: 18, z: 24 });
  const hut2 = buildingManager.instantiateBuilding(BuildingType.BUILDER_HUT, { x: 24, z: 24 });

  th.id = 'th-1';
  th.lastCollected = Date.now();

  buildingManager.setBuildings([th, hut1, hut2]);
};

initializeManagers();

// --- offline completion check on module load ---
const checkOfflineCompletions = (): { buildings: Building[]; count: number } => {
  const allBuildings = buildingManager.getAllBuildings();
  let count = 0;
  const now = Date.now();
  allBuildings.forEach(b => {
    if (b.isUpgrading && b.upgradeEndTime && now >= b.upgradeEndTime) {
      _applyUpgradeCompletion(b);
      count++;
    }
  });
  return { buildings: buildingManager.getAllBuildings(), count };
};

// Mutates building object directly — called both inline and from store action
function _applyUpgradeCompletion(b: Building): void {
  const nextLevel = b.level + 1;
  const nextStats = buildingStats[b.type]?.levels[nextLevel.toString()];
  b.level = nextLevel;
  b.isUpgrading = false;
  b.upgradeEndTime = null;
  if (nextStats) {
    b.maxHealth = nextStats.maxHealth;
    b.health = nextStats.maxHealth;
  }
  builderManager.freeBuilderForBuilding(b.id);
}

const { buildings: initialBuildings, count: initialOffline } = checkOfflineCompletions();

// Stable guest ID persisted in localStorage so refreshes keep the same player
function getOrCreatePlayerId(): string {
  let id = localStorage.getItem('playerId');
  if (!id) {
    id = `guest_${crypto.randomUUID()}`;
    localStorage.setItem('playerId', id);
  }
  return id;
}

const INITIAL_STATE = {
  playerId: getOrCreatePlayerId(),
  serverLoaded: false,
  gold: 500,
  elixir: 500,
  maxGold: 500,
  maxElixir: 500,
  isEditing: false,
  movingBuildingId: null,
  buildings: initialBuildings,
  troops: [] as GameState['troops'],
  armyCapacity: 20,
  trainedTroops: [{ type: 'soldier', count: 3 }] as GameState['trainedTroops'],
  builders: builderManager.getAllBuilders(),
  offlineCompletions: initialOffline,
  pendingTHCelebration: null as number | null,
  selectedWallIds: [] as string[],
  campaignProgress: {} as Record<string, number>,
};

export const useGameStore = create<GameStore>((set, get) => ({
  ...INITIAL_STATE,

  addGold: (amount) => {
    const state = get();
    set({ gold: Math.min(state.maxGold, state.gold + amount) });
  },
  addElixir: (amount) => {
    const state = get();
    set({ elixir: Math.min(state.maxElixir, state.elixir + amount) });
  },

  spendGold: (amount) => {
    const state = get();
    if (state.gold >= amount) { set({ gold: state.gold - amount }); return true; }
    return false;
  },

  spendElixir: (amount) => {
    const state = get();
    if (state.elixir >= amount) { set({ elixir: state.elixir - amount }); return true; }
    return false;
  },

  placeBuilding: (type, x, z) => {
    const state = get();
    const stats = buildingStats[type]?.levels['1'] || buildingStats[type];

    const th = state.buildings.find(b => b.type === BuildingType.TOWN_HALL);
    const thLevel = th ? th.level : 1;
    const progression = thProgression[thLevel.toString()] || thProgression['1'];
    const limit = progression.maxBuildingCount[type] || 0;

    const currentCount = state.buildings.filter(b => b.type === type).length;
    if (currentCount >= limit) return false;
    if (state.gold < stats.buildCostGold) return false;
    if (state.elixir < stats.buildCostElixir) return false;
    if (!buildingManager.canPlaceBuilding(type, x, z)) return false;

    if (stats.buildCostGold > 0) set({ gold: state.gold - stats.buildCostGold });
    if (stats.buildCostElixir > 0) set({ elixir: state.elixir - stats.buildCostElixir });

    const newBuilding = buildingManager.instantiateBuilding(type, { x, z });
    newBuilding.lastCollected = Date.now();
    newBuilding.storedAmount = 0;
    buildingManager.addBuilding(newBuilding);

    set({ buildings: buildingManager.getAllBuildings() });
    get().recalculateCaps();
    get().saveToServer();
    return true;
  },

  moveBuilding: (id, x, z) => {
    return get().moveBuildings([{ id, x, z }]);
  },

  moveBuildings: (updates) => {
    // Validate all first
    for (const update of updates) {
      const building = buildingManager.getBuildingById(update.id);
      if (!building) return false;
      // When checking placement for multiple buildings, we need to ignore ALL buildings that are moving
      const movingIds = updates.map(u => u.id);
      if (!buildingManager.canPlaceBuilding(building.type, update.x, update.z, movingIds)) return false;
    }

    // Apply all
    for (const update of updates) {
      const building = buildingManager.getBuildingById(update.id);
      if (building) building.position = { x: update.x, z: update.z };
    }

    set({ buildings: buildingManager.getAllBuildings() });
    get().saveToServer();
    return true;
  },

  setEditing: (isEditing) => {
    const wasEditing = get().isEditing;
    set({ isEditing });
    if (wasEditing && !isEditing) get().saveToServer(); // Save when exiting edit mode
  },
  setMovingBuildingId: (movingBuildingId) => set({ movingBuildingId }),
  setSelectedWallIds: (ids) => set({ selectedWallIds: ids }),
  updateCampaignProgress: (levelId, stars) => {
    const state = get();
    const currentStars = state.campaignProgress?.[levelId] || 0;
    if (stars > currentStars) {
      set({
        campaignProgress: {
          ...state.campaignProgress,
          [levelId]: stars
        }
      });
      get().saveToServer();
    }
  },

  upgradeBuilding: (id) => {
    const state = get();
    const building = buildingManager.getBuildingById(id);
    if (!building) return false;
    if (building.isUpgrading) return false;

    const th = state.buildings.find(b => b.type === BuildingType.TOWN_HALL);
    const thLevel = th ? th.level : 1;
    const progression = thProgression[thLevel.toString()] || thProgression['1'];
    const maxLevel = progression.maxBuildingLevel[building.type] || 1;
    if (building.level >= maxLevel) return false;

    const nextLevelKey = (building.level + 1).toString();
    const nextStats = buildingStats[building.type]?.levels[nextLevelKey];
    if (!nextStats) return false;

    const costGold = nextStats.buildCostGold || 0;
    const costElixir = nextStats.buildCostElixir || 0;
    if (state.gold < costGold) return false;
    if (state.elixir < costElixir) return false;

    // Walls: instant — no builder needed
    if (building.type === BuildingType.WALL) {
      if (costGold > 0 && !get().spendGold(costGold)) return false;
      if (costElixir > 0 && !get().spendElixir(costElixir)) return false;
      _applyUpgradeCompletion(building);
      set({ buildings: buildingManager.getAllBuildings() });
      return true;
    }

    if (builderManager.getFreeCount() === 0) return false;

    if (costGold > 0 && !get().spendGold(costGold)) return false;
    if (costElixir > 0 && !get().spendElixir(costElixir)) return false;

    const duration = nextStats.buildTimeSeconds || 1;
    builderManager.assignBuilder(id, duration);

    building.isUpgrading = true;
    building.upgradeEndTime = Date.now() + duration * 1000;

    set({ buildings: buildingManager.getAllBuildings(), builders: builderManager.getAllBuilders() });
    get().saveToServer();
    return true;
  },

  cancelUpgrade: (id) => {
    const state = get();
    const building = buildingManager.getBuildingById(id);
    if (!building || !building.isUpgrading) return;

    const nextLevelKey = (building.level + 1).toString();
    const nextStats = buildingStats[building.type]?.levels[nextLevelKey];
    if (nextStats) {
      const refundGold = Math.floor((nextStats.buildCostGold || 0) * 0.5);
      const refundElixir = Math.floor((nextStats.buildCostElixir || 0) * 0.5);
      if (refundGold > 0) set({ gold: Math.min(state.maxGold, state.gold + refundGold) });
      if (refundElixir > 0) set({ elixir: Math.min(state.maxElixir, state.elixir + refundElixir) });
    }

    builderManager.freeBuilderForBuilding(id);
    building.isUpgrading = false;
    building.upgradeEndTime = null;
    building.queuedUpgrade = false;

    set({ buildings: buildingManager.getAllBuildings(), builders: builderManager.getAllBuilders() });
    get().saveToServer();
  },

  queueUpgrade: (id) => {
    const state = get();
    const building = buildingManager.getBuildingById(id);
    if (!building) return false;
    if (!building.isUpgrading) return false; // only queue when already upgrading
    if (building.queuedUpgrade) return false;

    const th = state.buildings.find(b => b.type === BuildingType.TOWN_HALL);
    const thLevel = th ? th.level : 1;
    const progression = thProgression[thLevel.toString()] || thProgression['1'];
    const maxLevel = progression.maxBuildingLevel[building.type] || 1;
    const nextQueueLevel = building.level + 2; // level after current upgrade
    if (nextQueueLevel > maxLevel) return false;

    const nextStats = buildingStats[building.type]?.levels[nextQueueLevel.toString()];
    if (!nextStats) return false;

    // Just mark — resources checked at start time
    building.queuedUpgrade = true;
    set({ buildings: buildingManager.getAllBuildings() });
    return true;
  },

  cancelQueuedUpgrade: (id) => {
    const building = buildingManager.getBuildingById(id);
    if (!building) return;
    building.queuedUpgrade = false;
    set({ buildings: buildingManager.getAllBuildings() });
  },

  finishUpgrade: (id) => {
    const building = buildingManager.getBuildingById(id);
    if (!building) return;

    const wasTH = building.type === BuildingType.TOWN_HALL;
    const newLevel = building.level + 1;

    _applyUpgradeCompletion(building);

    if (wasTH) {
      get().recalculateCaps();
      set({
        buildings: buildingManager.getAllBuildings(),
        builders: builderManager.getAllBuilders(),
        pendingTHCelebration: newLevel,
      });
    } else {
      if (building.type === BuildingType.GOLD_STORAGE || building.type === BuildingType.ELIXIR_STORAGE) {
        get().recalculateCaps();
      }
      set({ buildings: buildingManager.getAllBuildings(), builders: builderManager.getAllBuilders() });
    }

    // Auto-start queued upgrade if set and affordable
    if (building.queuedUpgrade) {
      building.queuedUpgrade = false;
      set({ buildings: buildingManager.getAllBuildings() });
      get().upgradeBuilding(id);
    }
    get().saveToServer();
  },

  finishAllUpgrades: () => {
    const state = get();
    state.buildings.forEach(b => {
      if (b.isUpgrading) {
        get().finishUpgrade(b.id);
      }
    });
  },

  upgradeWalls: (ids) => {
    const state = get();
    // Compute total cost first
    let totalGold = 0;
    const validIds: string[] = [];
    for (const id of ids) {
      const b = buildingManager.getBuildingById(id);
      if (!b || b.type !== BuildingType.WALL || b.isUpgrading) continue;
      const th = state.buildings.find(bld => bld.type === BuildingType.TOWN_HALL);
      const thLevel = th ? th.level : 1;
      const progression = thProgression[thLevel.toString()] || thProgression['1'];
      const maxLevel = progression.maxBuildingLevel[BuildingType.WALL] || 1;
      if (b.level >= maxLevel) continue;
      const nextStats = buildingStats[BuildingType.WALL]?.levels[(b.level + 1).toString()];
      if (!nextStats) continue;
      totalGold += nextStats.buildCostGold || 0;
      validIds.push(id);
    }
    if (validIds.length === 0) return false;
    if (state.gold < totalGold) return false;

    set({ gold: state.gold - totalGold });
    for (const id of validIds) {
      const b = buildingManager.getBuildingById(id)!;
      _applyUpgradeCompletion(b);
    }
    set({ buildings: buildingManager.getAllBuildings(), selectedWallIds: [] });
    get().saveToServer();
    return true;
  },

  recalculateCaps: () => {
    const state = get();
    let newMaxGold = 500;
    let newMaxElixir = 500;

    state.buildings.forEach(b => {
      const stats = buildingStats[b.type]?.levels[b.level.toString()];
      if (!stats) return;
      if (b.type === BuildingType.GOLD_STORAGE) newMaxGold += stats.capacity || 0;
      if (b.type === BuildingType.ELIXIR_STORAGE) newMaxElixir += stats.capacity || 0;
    });

    set({
      maxGold: newMaxGold,
      maxElixir: newMaxElixir,
      gold: Math.min(state.gold, newMaxGold),
      elixir: Math.min(state.elixir, newMaxElixir),
    });
  },

  updatePassiveGeneration: () => {
    const now = Date.now();
    let hasUpdates = false;
    const currentBuildings = get().buildings;

    currentBuildings.forEach(b => {
      if (b.type === BuildingType.GOLD_MINE || b.type === BuildingType.ELIXIR_COLLECTOR) {
        if (!b.lastCollected) b.lastCollected = now;
        if (b.storedAmount === undefined) b.storedAmount = 0;

        const stats = buildingStats[b.type]?.levels[b.level.toString()];
        if (!stats || b.isUpgrading) return;

        const elapsedHours = (now - b.lastCollected) / (1000 * 60 * 60);
        const generated = elapsedHours * (stats.productionRatePerHour || 0);

        if (generated > 0) {
          const newStored = Math.min((b.storedAmount || 0) + generated, stats.capacity || 0);
          if (Math.floor(newStored) > Math.floor(b.storedAmount || 0)) {
            b.storedAmount = newStored;
            b.lastCollected = now;
            hasUpdates = true;
          }
        }
      }
    });

    if (hasUpdates) set({ buildings: [...currentBuildings] });
  },

  collectResources: (buildingId) => {
    const state = get();
    const building = state.buildings.find(b => b.id === buildingId);
    if (!building || !building.storedAmount || building.storedAmount < 1) return;

    const amount = Math.floor(building.storedAmount);
    if (building.type === BuildingType.GOLD_MINE) {
      if (state.gold >= state.maxGold) return;
      const canAdd = Math.min(amount, state.maxGold - state.gold);
      get().addGold(canAdd);
      building.storedAmount -= canAdd;
    } else if (building.type === BuildingType.ELIXIR_COLLECTOR) {
      if (state.elixir >= state.maxElixir) return;
      const canAdd = Math.min(amount, state.maxElixir - state.elixir);
      get().addElixir(canAdd);
      building.storedAmount -= canAdd;
    }

    if (building.storedAmount < 1) {
      building.lastCollected = Date.now();
      building.storedAmount = 0;
    }

    set({ buildings: [...state.buildings] });
    get().saveToServer();
  },

  trainTroop: (type) => {
    const state = get();
    const currentTroops = state.trainedTroops.find(t => t.type === type)?.count || 0;
    if (currentTroops >= state.armyCapacity) return false;

    if (state.elixir >= TROOP_STATS.soldier.cost) {
      set({ elixir: state.elixir - TROOP_STATS.soldier.cost });
      set((s) => ({
        trainedTroops: s.trainedTroops.map(t => t.type === type ? { ...t, count: t.count + 1 } : t)
      }));
      return true;
    }
    return false;
  },

  useTroop: (type) => {
    const state = get();
    const troopData = state.trainedTroops.find(t => t.type === type);
    if (troopData && troopData.count > 0) {
      set((s) => ({
        trainedTroops: s.trainedTroops.map(t => t.type === type ? { ...t, count: t.count - 1 } : t)
      }));
      return true;
    }
    return false;
  },

  assignBuilderToTask: (durationSeconds) => {
    if (builderManager.assignBuilder('debug-task', durationSeconds)) {
      set({ builders: builderManager.getAllBuilders() });
      return true;
    }
    return false;
  },

  updateBuilders: () => {
    if (builderManager.update()) {
      set({ builders: builderManager.getAllBuilders() });
    }
  },

  dismissTHCelebration: () => set({ pendingTHCelebration: null }),
  dismissOfflineToast: () => set({ offlineCompletions: 0 }),

  saveToServer: () => {
    if (!get().serverLoaded) return;
    if (saveTimer) clearTimeout(saveTimer);
    
    // Use a short debounce to avoid spamming the server during rapid interactions
    saveTimer = setTimeout(() => {
      const s = get();
      const state: PersistedState = {
        gold: s.gold,
        elixir: s.elixir,
        maxGold: s.maxGold,
        maxElixir: s.maxElixir,
        armyCapacity: s.armyCapacity,
        trainedTroops: s.trainedTroops,
        buildings: s.buildings,
        builders: s.builders,
        campaignProgress: s.campaignProgress,
      };
      saveBase(s.playerId, state);
    }, 500);
  },

  loadFromServer: async () => {
    const s = get();
    const saved = await loadBase(s.playerId);
    if (!saved) {
      set({ serverLoaded: true });
      return;
    }

    // Validate building counts against TH progression to catch corrupt/stale saves
    const th = saved.buildings.find((b: Building) => b.type === BuildingType.TOWN_HALL);
    const thLevel = th ? th.level : 1;
    const progression = thProgression[thLevel.toString()] || thProgression['1'];
    const typeCounts: Record<string, number> = {};
    saved.buildings = saved.buildings.filter((b: Building) => {
      const limit = progression.maxBuildingCount[b.type] ?? 999;
      typeCounts[b.type] = (typeCounts[b.type] || 0) + 1;
      if (typeCounts[b.type] > limit) {
        console.warn(`[load] Dropping excess ${b.type} #${typeCounts[b.type]} (limit ${limit})`);
        return false;
      }
      return true;
    });

    // Hydrate managers from saved data
    builderManager.setBuilders(saved.builders);
    buildingManager.setBuildings(saved.buildings);

    // Check offline completions on loaded data
    const now = Date.now();
    let offlineCount = 0;
    saved.buildings.forEach((b: Building) => {
      if (b.isUpgrading && b.upgradeEndTime && now >= b.upgradeEndTime) {
        _applyUpgradeCompletion(b);
        offlineCount++;
      }
    });
    buildingManager.setBuildings(saved.buildings);

    set({
      gold: saved.gold,
      elixir: saved.elixir,
      maxGold: saved.maxGold,
      maxElixir: saved.maxElixir,
      armyCapacity: saved.armyCapacity,
      trainedTroops: saved.trainedTroops,
      buildings: buildingManager.getAllBuildings(),
      builders: builderManager.getAllBuilders(),
      offlineCompletions: offlineCount,
      campaignProgress: saved.campaignProgress || {},
      serverLoaded: true,
    });
  },

  resetBase: () => {
    initializeManagers();
    set({
      ...INITIAL_STATE,
      buildings: buildingManager.getAllBuildings(),
      builders: builderManager.getAllBuilders(),
      offlineCompletions: 0,
      pendingTHCelebration: null,
      selectedWallIds: [],
    });
    get().saveToServer();
  },
}));


