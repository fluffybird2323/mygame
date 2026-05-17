import { TroopType } from '../types';

// Troops unlocked at each barracks level
export const BARRACKS_TROOP_UNLOCKS: Record<number, TroopType[]> = {
  1: [TroopType.BARBARIAN],
  2: [TroopType.BARBARIAN, TroopType.ARCHER],
  3: [TroopType.BARBARIAN, TroopType.ARCHER, TroopType.GIANT],
  4: [TroopType.BARBARIAN, TroopType.ARCHER, TroopType.GIANT, TroopType.WALL_BREAKER],
  5: [TroopType.BARBARIAN, TroopType.ARCHER, TroopType.GIANT, TroopType.WALL_BREAKER, TroopType.BALLOON, TroopType.WIZARD],
};

export function getUnlockedTroops(barracksLevel: number): TroopType[] {
  return BARRACKS_TROOP_UNLOCKS[Math.min(barracksLevel, 5)] ?? BARRACKS_TROOP_UNLOCKS[1];
}
