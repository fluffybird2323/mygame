import { BuildingType } from './types';
import buildingStatsData from './config/building_stats.json';

const stats = buildingStatsData as Record<string, any>;

export const GRID_SIZE = 88;
export const TILE_SIZE = 48; // pixels

// Keep this around for some old UI that might still reference it, though we rely on TownHallProgression.json now
export const TOWN_HALL_LIMITS: Record<number, Record<string, number>> = {
  1: { [BuildingType.TOWN_HALL]: 1, [BuildingType.GOLD_MINE]: 1, [BuildingType.ELIXIR_COLLECTOR]: 1, [BuildingType.BARRACKS]: 1, [BuildingType.ARMY_CAMP]: 1, [BuildingType.CANNON]: 2 },
};

function getBuildingLevels(type: string) {
  const buildingStats = stats[type]?.levels || {};
  return Object.values(buildingStats).map((levelStats: any) => {
    // Determine the primary cost type
    let costType: 'gold' | 'elixir' = 'gold';
    let costAmount = 0;
    
    if (levelStats.buildCostGold > 0) {
      costType = 'gold';
      costAmount = levelStats.buildCostGold;
    } else if (levelStats.buildCostElixir > 0) {
      costType = 'elixir';
      costAmount = levelStats.buildCostElixir;
    }

    return {
      cost: { type: costType, amount: costAmount },
      hp: levelStats.maxHealth,
      productionRate: levelStats.productionRatePerHour ? levelStats.productionRatePerHour / 3600 : undefined, // Convert per hour to per second
      capacity: levelStats.capacity,
      upgradeTime: levelStats.buildTimeSeconds
    };
  });
}

export const BUILDING_STATS: Record<BuildingType, {
  name: string;
  width: number;
  height: number;
  color: string;
  description?: string;
  levels: {
    cost: { type: 'gold' | 'elixir'; amount: number };
    hp: number;
    productionRate?: number; // per second
    capacity?: number;
    upgradeTime: number; // seconds
  }[]
}> = {
  [BuildingType.TOWN_HALL]: { 
    name: 'Town Hall', width: stats.TOWN_HALL.levels["1"].width, height: stats.TOWN_HALL.levels["1"].height, color: '#f59e0b',
    levels: getBuildingLevels('TOWN_HALL')
  },
  [BuildingType.GOLD_MINE]: { 
    name: 'Gold Mine', width: stats.GOLD_MINE.levels["1"].width, height: stats.GOLD_MINE.levels["1"].height, color: '#fbbf24',
    levels: getBuildingLevels('GOLD_MINE')
  },
  [BuildingType.ELIXIR_COLLECTOR]: { 
    name: 'Elixir Collector', width: stats.ELIXIR_COLLECTOR.levels["1"].width, height: stats.ELIXIR_COLLECTOR.levels["1"].height, color: '#d946ef',
    levels: getBuildingLevels('ELIXIR_COLLECTOR')
  },
  [BuildingType.GOLD_STORAGE]: { 
    name: 'Gold Storage', width: stats.GOLD_STORAGE.levels["1"].width, height: stats.GOLD_STORAGE.levels["1"].height, color: '#fcd34d',
    levels: getBuildingLevels('GOLD_STORAGE')
  },
  [BuildingType.ELIXIR_STORAGE]: { 
    name: 'Elixir Storage', width: stats.ELIXIR_STORAGE.levels["1"].width, height: stats.ELIXIR_STORAGE.levels["1"].height, color: '#f0abfc',
    levels: getBuildingLevels('ELIXIR_STORAGE')
  },
  [BuildingType.BARRACKS]: { 
    name: 'Barracks', width: stats.BARRACKS.levels["1"].width, height: stats.BARRACKS.levels["1"].height, color: '#ef4444',
    levels: getBuildingLevels('BARRACKS')
  },
  [BuildingType.ARMY_CAMP]: { 
    name: 'Army Camp', width: stats.ARMY_CAMP.levels["1"].width, height: stats.ARMY_CAMP.levels["1"].height, color: '#84cc16',
    levels: getBuildingLevels('ARMY_CAMP')
  },
  [BuildingType.CANNON]: {
    name: 'Cannon', width: stats.CANNON.levels["1"].width, height: stats.CANNON.levels["1"].height, color: '#4b5563',
    levels: getBuildingLevels('CANNON')
  },
  [BuildingType.ARCHER_TOWER]: {
    name: 'Archer Tower', width: stats.ARCHER_TOWER.levels["1"].width, height: stats.ARCHER_TOWER.levels["1"].height, color: '#84cc16',
    description: 'A stone watchtower with archers firing through narrow slits. At higher levels, builders add a protective roof to keep the archer safer.',
    levels: getBuildingLevels('ARCHER_TOWER')
  },
  [BuildingType.TESLA_TOWER]: {
    name: 'Tesla Tower', width: stats.TESLA_TOWER.levels["1"].width, height: stats.TESLA_TOWER.levels["1"].height, color: '#06b6d4',
    description: 'An arcane spire that charges mystical energy and unleashes devastating lightning strikes on nearby enemies. Gains chain-lightning at higher levels.',
    levels: getBuildingLevels('TESLA_TOWER')
  },
  [BuildingType.MORTAR]: {
    name: 'Mortar', width: stats.MORTAR.levels["1"].width, height: stats.MORTAR.levels["1"].height, color: '#7c3aed',
    levels: getBuildingLevels('MORTAR')
  },
  [BuildingType.AIR_DEFENSE]: {
    name: 'Air Defense', width: stats.AIR_DEFENSE.levels["1"].width, height: stats.AIR_DEFENSE.levels["1"].height, color: '#dc2626',
    description: 'Fires powerful rockets at flying units. Cannot target ground troops.',
    levels: getBuildingLevels('AIR_DEFENSE')
  },
  [BuildingType.WIZARD_TOWER]: {
    name: 'Wizard Tower', width: stats.WIZARD_TOWER.levels["1"].width, height: stats.WIZARD_TOWER.levels["1"].height, color: '#8b5cf6',
    description: 'A mystical tower that unleashes devastating splash fireballs at both ground and air troops.',
    levels: getBuildingLevels('WIZARD_TOWER')
  },
  [BuildingType.WALL]: { 
    name: 'Wall', width: stats.WALL.levels["1"].width, height: stats.WALL.levels["1"].height, color: '#374151',
    levels: getBuildingLevels('WALL')
  },
  [BuildingType.BUILDER_HUT]: {
    name: 'Builder Hut', width: stats.BUILDER_HUT.levels["1"].width, height: stats.BUILDER_HUT.levels["1"].height, color: '#6ee7b7',
    levels: getBuildingLevels('BUILDER_HUT')
  },
  [BuildingType.SPELL_FACTORY]: {
    name: 'Spell Factory', width: stats.SPELL_FACTORY.levels["1"].width, height: stats.SPELL_FACTORY.levels["1"].height, color: '#a855f7',
    description: 'Brews powerful spells to use during attacks. Level 1 unlocks Lightning Spell, Level 2 unlocks Rage Spell.',
    levels: getBuildingLevels('SPELL_FACTORY')
  },
  [BuildingType.BOMB]: {
    name: 'Bomb', width: stats.BOMB.levels["1"].width, height: stats.BOMB.levels["1"].height, color: '#ef4444',
    levels: getBuildingLevels('BOMB')
  },
  [BuildingType.SPRING_TRAP]: {
    name: 'Spring Trap', width: stats.SPRING_TRAP.levels["1"].width, height: stats.SPRING_TRAP.levels["1"].height, color: '#84cc16',
    levels: getBuildingLevels('SPRING_TRAP')
  },
};

export const TROOP_STATS = {
  soldier: {
    name: 'Soldier',
    cost: 25,
    trainingTime: 5, // seconds
    hp: 45,
    damage: 8, // per second
    speed: 1, // tiles per second
    space: 1,
    color: '#fcd34d'
  }
};
