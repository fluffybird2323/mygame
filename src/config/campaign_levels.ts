import { BuildingType } from '../types';

export interface CampaignLevel {
  id: string;
  name: string;
  thLevel: number;
  x: number; // map coordinate x (0-100)
  y: number; // map coordinate y (0-100)
  lootGold: number;
  lootElixir: number;
  baseData: any; // the JSON format for battle state creation
}

export const CAMPAIGN_LEVELS: CampaignLevel[] = [
  {
    id: 'payback',
    name: 'Payback',
    thLevel: 1,
    x: 19,
    y: 82,
    lootGold: 500,
    lootElixir: 500,
    baseData: {
      buildings: [
        { type: BuildingType.TOWN_HALL, level: 1, position: { x: 44, z: 44 } },
        { type: BuildingType.CANNON, level: 1, position: { x: 44, z: 47 } },
      ],
      walls: [],
      traps: [],
      resources: { gold: 500, elixir: 500 }
    }
  },
  {
    id: 'goblin_forest',
    name: 'Goblin Forest',
    thLevel: 2,
    x: 38,
    y: 64,
    lootGold: 1500,
    lootElixir: 1500,
    baseData: {
      buildings: [
        { type: BuildingType.TOWN_HALL, level: 2, position: { x: 44, z: 44 } },
        { type: BuildingType.CANNON, level: 2, position: { x: 41, z: 44 } },
        { type: BuildingType.ARCHER_TOWER, level: 1, position: { x: 47, z: 44 } },
        { type: BuildingType.GOLD_MINE, level: 2, position: { x: 44, z: 41 } },
        { type: BuildingType.ELIXIR_COLLECTOR, level: 2, position: { x: 44, z: 48 } },
      ],
      walls: [
        // A simple wall line protecting the front
        { type: BuildingType.WALL, level: 1, position: { x: 40, z: 40 } },
        { type: BuildingType.WALL, level: 1, position: { x: 41, z: 40 } },
        { type: BuildingType.WALL, level: 1, position: { x: 42, z: 40 } },
        { type: BuildingType.WALL, level: 1, position: { x: 43, z: 40 } },
        { type: BuildingType.WALL, level: 1, position: { x: 44, z: 40 } },
        { type: BuildingType.WALL, level: 1, position: { x: 45, z: 40 } },
        { type: BuildingType.WALL, level: 1, position: { x: 46, z: 40 } },
        { type: BuildingType.WALL, level: 1, position: { x: 47, z: 40 } },
        { type: BuildingType.WALL, level: 1, position: { x: 48, z: 40 } },
      ],
      traps: [],
      resources: { gold: 1500, elixir: 1500 }
    }
  },
  {
    id: 'outpost_rush',
    name: 'Outpost Rush',
    thLevel: 3,
    x: 66,
    y: 73,
    lootGold: 3000,
    lootElixir: 3000,
    baseData: {
      buildings: [
        { type: BuildingType.TOWN_HALL, level: 3, position: { x: 44, z: 44 } },
        { type: BuildingType.MORTAR, level: 1, position: { x: 44, z: 40 } },
        { type: BuildingType.CANNON, level: 3, position: { x: 40, z: 44 } },
        { type: BuildingType.CANNON, level: 3, position: { x: 48, z: 44 } },
        { type: BuildingType.GOLD_STORAGE, level: 3, position: { x: 42, z: 47 } },
        { type: BuildingType.ELIXIR_STORAGE, level: 3, position: { x: 46, z: 47 } },
      ],
      walls: [
        // Box around TH and Mortar
        ...Array.from({length: 8}).map((_, i) => ({ type: BuildingType.WALL, level: 2, position: { x: 39 + i, z: 39 } })),
        ...Array.from({length: 8}).map((_, i) => ({ type: BuildingType.WALL, level: 2, position: { x: 39 + i, z: 48 } })),
        ...Array.from({length: 8}).map((_, i) => ({ type: BuildingType.WALL, level: 2, position: { x: 39, z: 40 + i } })),
        ...Array.from({length: 8}).map((_, i) => ({ type: BuildingType.WALL, level: 2, position: { x: 48, z: 40 + i } })),
      ],
      traps: [
        { type: 'BOMB', level: 1, position: { x: 44, z: 49 }, isArmed: true }
      ],
      resources: { gold: 3000, elixir: 3000 }
    }
  },
  {
    id: 'rocky_fort',
    name: 'Rocky Fort',
    thLevel: 4,
    x: 82,
    y: 18,
    lootGold: 8000,
    lootElixir: 8000,
    baseData: {
      buildings: [
        { type: BuildingType.TOWN_HALL, level: 4, position: { x: 44, z: 44 } },
        { type: BuildingType.MORTAR, level: 2, position: { x: 44, z: 41 } },
        { type: BuildingType.ARCHER_TOWER, level: 3, position: { x: 41, z: 44 } },
        { type: BuildingType.ARCHER_TOWER, level: 3, position: { x: 47, z: 44 } },
        { type: BuildingType.CANNON, level: 4, position: { x: 44, z: 48 } },
        { type: BuildingType.AIR_DEFENSE, level: 1, position: { x: 44, z: 46 } },
        { type: BuildingType.GOLD_STORAGE, level: 4, position: { x: 41, z: 41 } },
        { type: BuildingType.ELIXIR_STORAGE, level: 4, position: { x: 47, z: 41 } },
      ],
      walls: [
        // Double walls in front
        ...Array.from({length: 12}).map((_, i) => ({ type: BuildingType.WALL, level: 3, position: { x: 38 + i, z: 50 } })),
        ...Array.from({length: 12}).map((_, i) => ({ type: BuildingType.WALL, level: 3, position: { x: 38 + i, z: 51 } })),
        // Sides
        ...Array.from({length: 10}).map((_, i) => ({ type: BuildingType.WALL, level: 3, position: { x: 38, z: 40 + i } })),
        ...Array.from({length: 10}).map((_, i) => ({ type: BuildingType.WALL, level: 3, position: { x: 49, z: 40 + i } })),
        // Back
        ...Array.from({length: 12}).map((_, i) => ({ type: BuildingType.WALL, level: 3, position: { x: 38 + i, z: 39 } })),
      ],
      traps: [
        { type: 'SPRING_TRAP', level: 1, position: { x: 44, z: 52 }, isArmed: true },
        { type: 'BOMB', level: 2, position: { x: 42, z: 52 }, isArmed: true },
        { type: 'BOMB', level: 2, position: { x: 46, z: 52 }, isArmed: true }
      ],
      resources: { gold: 8000, elixir: 8000 }
    }
  },
  {
    id: 'goblin_peak',
    name: 'Goblin Peak',
    thLevel: 5,
    x: 52,
    y: 10,
    lootGold: 20000,
    lootElixir: 20000,
    baseData: {
      buildings: [
        { type: BuildingType.TOWN_HALL, level: 5, position: { x: 44, z: 44 } },
        { type: BuildingType.WIZARD_TOWER, level: 1, position: { x: 44, z: 41 } },
        { type: BuildingType.MORTAR, level: 3, position: { x: 44, z: 48 } },
        { type: BuildingType.ARCHER_TOWER, level: 4, position: { x: 40, z: 44 } },
        { type: BuildingType.ARCHER_TOWER, level: 4, position: { x: 48, z: 44 } },
        { type: BuildingType.CANNON, level: 5, position: { x: 40, z: 40 } },
        { type: BuildingType.CANNON, level: 5, position: { x: 48, z: 40 } },
        { type: BuildingType.CANNON, level: 5, position: { x: 40, z: 48 } },
        { type: BuildingType.CANNON, level: 5, position: { x: 48, z: 48 } },
      ],
      walls: [
        // Outer ring
        ...Array.from({length: 16}).map((_, i) => ({ type: BuildingType.WALL, level: 4, position: { x: 36 + i, z: 36 } })),
        ...Array.from({length: 16}).map((_, i) => ({ type: BuildingType.WALL, level: 4, position: { x: 36 + i, z: 52 } })),
        ...Array.from({length: 17}).map((_, i) => ({ type: BuildingType.WALL, level: 4, position: { x: 36, z: 36 + i } })),
        ...Array.from({length: 17}).map((_, i) => ({ type: BuildingType.WALL, level: 4, position: { x: 52, z: 36 + i } })),
        // Inner cross compartments
        ...Array.from({length: 5}).map((_, i) => ({ type: BuildingType.WALL, level: 4, position: { x: 44, z: 36 + i } })),
        ...Array.from({length: 5}).map((_, i) => ({ type: BuildingType.WALL, level: 4, position: { x: 44, z: 48 + i } })),
        ...Array.from({length: 5}).map((_, i) => ({ type: BuildingType.WALL, level: 4, position: { x: 36 + i, z: 44 } })),
        ...Array.from({length: 5}).map((_, i) => ({ type: BuildingType.WALL, level: 4, position: { x: 48 + i, z: 44 } })),
      ],
      traps: [
        { type: 'SPRING_TRAP', level: 1, position: { x: 43, z: 37 }, isArmed: true },
        { type: 'SPRING_TRAP', level: 1, position: { x: 45, z: 37 }, isArmed: true },
        { type: 'SPRING_TRAP', level: 1, position: { x: 43, z: 51 }, isArmed: true },
        { type: 'SPRING_TRAP', level: 1, position: { x: 45, z: 51 }, isArmed: true },
        { type: 'BOMB', level: 3, position: { x: 37, z: 43 }, isArmed: true },
        { type: 'BOMB', level: 3, position: { x: 51, z: 45 }, isArmed: true },
      ],
      resources: { gold: 20000, elixir: 20000 }
    }
  },
  {
    id: 'dark_citadel',
    name: 'Dark Citadel',
    thLevel: 5,
    x: 28,
    y: 5,
    lootGold: 40000,
    lootElixir: 40000,
    baseData: {
      buildings: [
        { type: BuildingType.TOWN_HALL,     level: 5, position: { x: 44, z: 44 } },
        { type: BuildingType.WIZARD_TOWER,  level: 3, position: { x: 41, z: 41 } },
        { type: BuildingType.WIZARD_TOWER,  level: 3, position: { x: 47, z: 47 } },
        { type: BuildingType.MORTAR,        level: 4, position: { x: 44, z: 39 } },
        { type: BuildingType.MORTAR,        level: 4, position: { x: 44, z: 50 } },
        { type: BuildingType.ARCHER_TOWER,  level: 5, position: { x: 37, z: 44 } },
        { type: BuildingType.ARCHER_TOWER,  level: 5, position: { x: 51, z: 44 } },
        { type: BuildingType.CANNON,        level: 5, position: { x: 39, z: 39 } },
        { type: BuildingType.CANNON,        level: 5, position: { x: 49, z: 39 } },
        { type: BuildingType.CANNON,        level: 5, position: { x: 39, z: 49 } },
        { type: BuildingType.CANNON,        level: 5, position: { x: 49, z: 49 } },
        { type: BuildingType.AIR_DEFENSE,   level: 2, position: { x: 41, z: 47 } },
        { type: BuildingType.AIR_DEFENSE,   level: 2, position: { x: 47, z: 41 } },
        { type: BuildingType.GOLD_STORAGE,  level: 5, position: { x: 41, z: 44 } },
        { type: BuildingType.ELIXIR_STORAGE,level: 5, position: { x: 47, z: 44 } },
      ],
      walls: [
        // Outer ring lv5
        ...Array.from({length: 18}).map((_, i) => ({ type: BuildingType.WALL, level: 5, position: { x: 35 + i, z: 35 } })),
        ...Array.from({length: 18}).map((_, i) => ({ type: BuildingType.WALL, level: 5, position: { x: 35 + i, z: 54 } })),
        ...Array.from({length: 18}).map((_, i) => ({ type: BuildingType.WALL, level: 5, position: { x: 35, z: 36 + i } })),
        ...Array.from({length: 18}).map((_, i) => ({ type: BuildingType.WALL, level: 5, position: { x: 53, z: 36 + i } })),
        // Inner ring lv4 protecting TH core
        ...Array.from({length: 8}).map((_, i) => ({ type: BuildingType.WALL, level: 4, position: { x: 42 + i, z: 42 } })),
        ...Array.from({length: 8}).map((_, i) => ({ type: BuildingType.WALL, level: 4, position: { x: 42 + i, z: 50 } })),
        ...Array.from({length: 7}).map((_, i) => ({ type: BuildingType.WALL, level: 4, position: { x: 42, z: 43 + i } })),
        ...Array.from({length: 7}).map((_, i) => ({ type: BuildingType.WALL, level: 4, position: { x: 50, z: 43 + i } })),
      ],
      traps: [
        { type: 'SPRING_TRAP', level: 1, position: { x: 43, z: 36 }, isArmed: true },
        { type: 'SPRING_TRAP', level: 1, position: { x: 45, z: 36 }, isArmed: true },
        { type: 'SPRING_TRAP', level: 1, position: { x: 43, z: 53 }, isArmed: true },
        { type: 'SPRING_TRAP', level: 1, position: { x: 45, z: 53 }, isArmed: true },
        { type: 'BOMB', level: 3, position: { x: 36, z: 43 }, isArmed: true },
        { type: 'BOMB', level: 3, position: { x: 52, z: 43 }, isArmed: true },
        { type: 'BOMB', level: 3, position: { x: 36, z: 47 }, isArmed: true },
        { type: 'BOMB', level: 3, position: { x: 52, z: 47 }, isArmed: true },
      ],
      resources: { gold: 40000, elixir: 40000 }
    }
  }
];
