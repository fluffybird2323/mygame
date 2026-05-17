export type ResourceType = 'gold' | 'elixir';

export enum BuildingType {
  TOWN_HALL = 'TOWN_HALL',
  GOLD_MINE = 'GOLD_MINE',
  ELIXIR_COLLECTOR = 'ELIXIR_COLLECTOR',
  GOLD_STORAGE = 'GOLD_STORAGE',
  ELIXIR_STORAGE = 'ELIXIR_STORAGE',
  BARRACKS = 'BARRACKS',
  ARMY_CAMP = 'ARMY_CAMP',
  CANNON = 'CANNON',
  ARCHER_TOWER = 'ARCHER_TOWER',
  TESLA_TOWER = 'TESLA_TOWER',
  MORTAR = 'MORTAR',
  AIR_DEFENSE = 'AIR_DEFENSE',
  WIZARD_TOWER = 'WIZARD_TOWER',
  WALL = 'WALL',
  BUILDER_HUT = 'BUILDER_HUT',
  SPELL_FACTORY = 'SPELL_FACTORY',
  BOMB = 'BOMB',
  SPRING_TRAP = 'SPRING_TRAP',
}

export interface BuildingPosition {
  x: number;
  z: number;
}

export interface Building {
  id: string;
  type: BuildingType;
  level: number;
  position: BuildingPosition;
  isUpgrading: boolean;
  upgradeEndTime: number | null;
  // queued next upgrade: cost already validated at queue time but NOT deducted
  queuedUpgrade: boolean;
  health: number;
  maxHealth: number;
  lastCollected?: number;
  storedAmount?: number;
}

export interface Builder {
  id: string;
  isBusy: boolean;
  currentBuildingId: string | null;
  freeAtTime: number | null;
}

export interface Troop {
  id: string;
  type: 'soldier';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  targetId?: string;
}

export interface GameState {
  gold: number;
  elixir: number;
  maxGold: number;
  maxElixir: number;
  isEditing: boolean;
  movingBuildingId: string | null;
  buildings: Building[];
  troops: Troop[];
  armyCapacity: number;
  trainedTroops: { type: string; count: number }[];
  builders: Builder[];
  offlineCompletions: number; // toast count on load
  pendingTHCelebration: number | null; // new TH level to celebrate
  selectedWallIds: string[]; // batch wall selection
  trainingQueues?: BarracksQueue[];
  battleState?: BattleState | null;
  campaignProgress?: Record<string, number>; // maps levelId to stars (0-3)
}

// Troop types
export enum TroopType {
  BARBARIAN = 'BARBARIAN',
  ARCHER = 'ARCHER',
  GIANT = 'GIANT',
  WALL_BREAKER = 'WALL_BREAKER',
  BALLOON = 'BALLOON',
  WIZARD = 'WIZARD',
}

export type TroopTargetType = 'ANY' | 'DEFENSES' | 'RESOURCES' | 'WALLS';
export type DamageType = 'SINGLE' | 'SPLASH';

export interface TroopStats {
  health: number;
  damagePerSecond: number;
  attackSpeed: number;
  movementSpeed: number;
  range: number;
  housingSpace: number;
  targetType: TroopTargetType;
  damageType: DamageType;
  canFly: boolean;
  trainingTime: number;
  trainingCostElixir: number;
}

// Training queue
export interface TrainingQueueItem {
  id: string;
  troopType: TroopType;
  level: number;
  startTime: number;
  endTime: number;
}

export interface BarracksQueue {
  barracksId: string;
  queue: TrainingQueueItem[];
}

export interface SpellQueueItem {
  id: string;
  spellType: SpellType;
  level: number;
  startTime: number;
  endTime: number;
}

export interface SpellFactoryQueue {
  factoryId: string;
  queue: SpellQueueItem[];
}

// Battle types
export type TroopState = 'IDLE' | 'MOVING' | 'ATTACKING' | 'DYING' | 'DEAD';

export interface BattleTroop {
  id: string;
  type: TroopType;
  level: number;
  x: number; // tile coords (float for smooth movement)
  z: number;
  hp: number;
  maxHp: number;
  state: TroopState;
  targetBuildingId: string | null;
  lastAttackTime: number;
  canFly: boolean;
  rageMultiplier?: number; // 1.0 normal, 2.0 raged
}

export interface BattleBuilding {
  id: string;
  type: BuildingType;
  level: number;
  position: { x: number; z: number };
  hp: number;
  maxHp: number;
  isDestroyed: boolean;
  // Defense-specific
  currentTargetId: string | null;
  lastAttackTime: number;
  // Resource building stored amount (for loot calc)
  storedAmount?: number;
}

export interface BattleTrap {
  id: string;
  type: 'BOMB' | 'SPRING_TRAP';
  level: number;
  position: { x: number; z: number };
  isArmed: boolean;
  isTriggered: boolean;
}

export interface PendingShell {
  targetX: number;
  targetZ: number;
  damage: number;
  splashRadius: number;
  landTime: number; // Date.now() when it lands
  hitsAir?: boolean; // wizard tower shells hit both air and ground
}

export enum SpellType {
  LIGHTNING = 'LIGHTNING',
  RAGE = 'RAGE',
}

export interface BattleSpellEffect {
  id: string;
  type: SpellType;
  x: number;
  z: number;
  startTime: number;
  duration: number; // ms
}

export interface PendingLightningStrike {
  x: number;
  z: number;
  damage: number;
  radius: number;
  strikeTime: number; // Date.now() when it strikes
}

export interface BattleState {
  active: boolean;
  startTime: number;
  timeLimit: number; // ms, 180000 = 3min
  buildings: BattleBuilding[];
  traps: BattleTrap[];
  troops: BattleTroop[];
  deployedTroopTypes: TroopType[];
  lootGold: number;
  lootElixir: number;
  stars: number;
  destructionPct: number;
  ended: boolean;
  endReason: 'time' | 'destruction' | 'surrender' | null;
  pendingShells: PendingShell[];
  activeSpells: BattleSpellEffect[];
  pendingLightning: PendingLightningStrike[];
  spellInventory: Record<string, number>; // spellType → count remaining
}

// Trap building type
export enum TrapType {
  BOMB = 'BOMB',
  SPRING_TRAP = 'SPRING_TRAP',
}
