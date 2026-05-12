import { Building, BuildingType, BuildingPosition } from '../types';
import { BUILDING_STATS } from '../constants';

export class BuildingManager {
  private buildings: Map<string, Building> = new Map();

  public setBuildings(buildings: Building[]) {
    this.buildings.clear();
    for (const b of buildings) {
      this.buildings.set(b.id, { ...b });
    }
  }

  public getAllBuildings(): Building[] {
    return Array.from(this.buildings.values());
  }

  public getBuildingById(id: string): Building | undefined {
    return this.buildings.get(id);
  }

  public getBuildingAtPosition(x: number, z: number): Building | undefined {
    for (const b of this.buildings.values()) {
      const stats = BUILDING_STATS[b.type];
      if (
        x >= b.position.x && x < b.position.x + stats.width &&
        z >= b.position.z && z < b.position.z + stats.height
      ) {
        return b;
      }
    }
    return undefined;
  }

  public instantiateBuilding(type: BuildingType, position: BuildingPosition): Building {
    const stats = BUILDING_STATS[type];
    const newBuilding: Building = {
      id: `${type}_${crypto.randomUUID()}`,
      type,
      level: 1,
      position: { ...position },
      isUpgrading: false,
      upgradeEndTime: null,
      queuedUpgrade: false,
      health: stats.levels[0].hp,
      maxHealth: stats.levels[0].hp,
    };
    return newBuilding;
  }

  public addBuilding(building: Building): void {
    this.buildings.set(building.id, building);
  }

  public canPlaceBuilding(type: BuildingType, x: number, z: number, ignoreBuildingIds?: string | string[]): boolean {
    const stats = BUILDING_STATS[type];
    const width = stats.width;
    const height = stats.height;

    // Validation 1: Bounds check (use the same GRID_SIZE as GameScene)
    if (x < 0 || x + width > 88 || z < 0 || z + height > 88) {
      return false;
    }

    // Validation 2: Overlap check & 1-tile gap rule
    // For overlap: actual area. For gap rule: 1-tile expanded area.
    // Walls can touch anything (or at least each other). 
    // Standard rule: 1 tile gap between all buildings EXCEPT WALL.
    // If placing a WALL, it can be adjacent to anything.
    // If placing another building, it must be 1 tile away from everything EXCEPT WALLs.
    
    // So the exclusion zone for a normal building expands by 1 in all directions,
    // but doesn't apply against walls. And walls don't enforce an exclusion zone.
    
    for (const b of this.buildings.values()) {
      const ignoreList = Array.isArray(ignoreBuildingIds) ? ignoreBuildingIds : (ignoreBuildingIds ? [ignoreBuildingIds] : []);
      if (ignoreList.includes(b.id)) continue;

      const bStats = BUILDING_STATS[b.type];
      const bLeft = b.position.x;
      const bRight = b.position.x + bStats.width;
      const bTop = b.position.z;
      const bBottom = b.position.z + bStats.height;

      const newLeft = x;
      const newRight = x + width;
      const newTop = z;
      const newBottom = z + height;

      // Check precise overlap first (always forbidden)
      const overlaps = !(
        newRight <= bLeft ||
        newLeft >= bRight ||
        newBottom <= bTop ||
        newTop >= bBottom
      );

      if (overlaps) {
        return false;
      }

      // Check gap rule: if neither is a WALL, enforce 1 tile gap
      if (type !== BuildingType.WALL && b.type !== BuildingType.WALL) {
        // Gap area means expanding the new building bounds by 1
        const gapOverlaps = !(
          newRight + 1 <= bLeft ||
          newLeft - 1 >= bRight ||
          newBottom + 1 <= bTop ||
          newTop - 1 >= bBottom
        );
        if (gapOverlaps) {
          return false;
        }
      }
    }

    return true;
  }
}
