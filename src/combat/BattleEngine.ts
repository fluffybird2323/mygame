import { BattleBuilding, BattleTroop, BattleTrap, BattleState, TroopType, BuildingType } from '../types';
import troopStatsData from '../config/troop_stats.json';
import buildingStatsData from '../config/building_stats.json';

const troopStats = troopStatsData as Record<string, any>;
const buildingStats = buildingStatsData as Record<string, any>;

// Defense building types
const DEFENSE_TYPES = new Set([BuildingType.CANNON, BuildingType.ARCHER_TOWER]);
const RESOURCE_TYPES = new Set([BuildingType.GOLD_MINE, BuildingType.ELIXIR_COLLECTOR, BuildingType.GOLD_STORAGE, BuildingType.ELIXIR_STORAGE]);
const GROUND_ONLY_DEFENSES = new Set([BuildingType.CANNON]); // cannon can't hit air

export function getWalkableGrid(buildings: BattleBuilding[]): boolean[][] {
  const grid: boolean[][] = Array.from({ length: 88 }, () => new Array(88).fill(true));
  for (const b of buildings) {
    if (b.isDestroyed) continue;
    const stats = buildingStats[b.type]?.levels?.[b.level.toString()];
    const w = stats?.width ?? 1;
    const h = stats?.height ?? 1;
    for (let dx = 0; dx < w; dx++) {
      for (let dz = 0; dz < h; dz++) {
        const gx = b.position.x + dx;
        const gz = b.position.z + dz;
        if (gx >= 0 && gx < 88 && gz >= 0 && gz < 88) {
          grid[gz][gx] = false;
        }
      }
    }
  }
  return grid;
}

// A* pathfinding — returns next step tile or null
export function aStarNextStep(
  fromX: number, fromZ: number,
  toX: number, toZ: number,
  grid: boolean[][]
): { x: number; z: number } | null {
  const sx = Math.round(fromX);
  const sz = Math.round(fromZ);
  const ex = Math.round(toX);
  const ez = Math.round(toZ);
  if (sx === ex && sz === ez) return null;

  type Node = { x: number; z: number; g: number; f: number; parent: Node | null };
  const open: Node[] = [];
  const closed = new Set<string>();

  const h = (x: number, z: number) => Math.abs(x - ex) + Math.abs(z - ez);
  const key = (x: number, z: number) => `${x},${z}`;

  open.push({ x: sx, z: sz, g: 0, f: h(sx, sz), parent: null });

  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift()!;
    if (cur.x === ex && cur.z === ez) {
      // Trace back to first step
      let node: Node = cur;
      while (node.parent && (node.parent.x !== sx || node.parent.z !== sz)) {
        node = node.parent;
      }
      return { x: node.x, z: node.z };
    }
    closed.add(key(cur.x, cur.z));
    const dirs = [[0,1],[0,-1],[1,0],[-1,0]];
    for (const [dx, dz] of dirs) {
      const nx = cur.x + dx;
      const nz = cur.z + dz;
      if (nx < 0 || nx >= 88 || nz < 0 || nz >= 88) continue;
      if (closed.has(key(nx, nz))) continue;
      if (!grid[nz][nx] && !(nx === ex && nz === ez)) continue; // blocked (but target tile itself is ok)
      const g = cur.g + 1;
      const existing = open.find(n => n.x === nx && n.z === nz);
      if (existing && existing.g <= g) continue;
      if (existing) open.splice(open.indexOf(existing), 1);
      open.push({ x: nx, z: nz, g, f: g + h(nx, nz), parent: cur });
    }
  }
  return null; // no path found
}

function getBuildingCenter(b: BattleBuilding): { x: number; z: number } {
  const stats = buildingStats[b.type]?.levels?.[b.level.toString()];
  const w = (stats?.width ?? 1) / 2;
  const h = (stats?.height ?? 1) / 2;
  return { x: b.position.x + w, z: b.position.z + h };
}

function dist(ax: number, az: number, bx: number, bz: number): number {
  return Math.sqrt((ax - bx) ** 2 + (az - bz) ** 2);
}

function findTroopTarget(troop: BattleTroop, buildings: BattleBuilding[]): BattleBuilding | null {
  const stats = troopStats[troop.type]?.levels?.[troop.level.toString()];
  const targetType = stats?.targetType ?? 'ANY';

  const candidates = buildings.filter(b => {
    if (b.isDestroyed) return false;
    if (b.type === BuildingType.WALL) return false; // walls handled separately
    switch (targetType) {
      case 'DEFENSES': return DEFENSE_TYPES.has(b.type);
      case 'RESOURCES': return RESOURCE_TYPES.has(b.type);
      case 'WALLS': return false; // handled in wall targeting
      default: return true; // ANY
    }
  });

  if (candidates.length === 0) {
    // Fall back to any non-destroyed building (except walls for now)
    return buildings.find(b => !b.isDestroyed && b.type !== BuildingType.WALL) ?? null;
  }

  let nearest: BattleBuilding | null = null;
  let minD = Infinity;
  for (const b of candidates) {
    const c = getBuildingCenter(b);
    const d = dist(troop.x, troop.z, c.x, c.z);
    if (d < minD) { minD = d; nearest = b; }
  }
  return nearest;
}

function findNearestWallBlockingPath(troop: BattleTroop, target: BattleBuilding, buildings: BattleBuilding[]): BattleBuilding | null {
  const walls = buildings.filter(b => b.type === BuildingType.WALL && !b.isDestroyed);
  if (walls.length === 0) return null;

  const tc = getBuildingCenter(target);
  const dirX = tc.x - troop.x;
  const dirZ = tc.z - troop.z;
  const len = Math.sqrt(dirX * dirX + dirZ * dirZ);
  if (len < 0.01) return null;

  // Find the nearest wall that's roughly along the line from troop → target
  let nearest: BattleBuilding | null = null;
  let minD = Infinity;
  for (const w of walls) {
    const wc = getBuildingCenter(w);
    // Project wall center onto the troop→target line
    const toWallX = wc.x - troop.x;
    const toWallZ = wc.z - troop.z;
    const dot = (toWallX * dirX + toWallZ * dirZ) / len;
    if (dot < 0 || dot > len) continue; // wall is behind troop or past target
    // Perpendicular distance from wall center to the line
    const projX = troop.x + (dirX / len) * dot;
    const projZ = troop.z + (dirZ / len) * dot;
    const perpDist = dist(wc.x, wc.z, projX, projZ);
    if (perpDist > 1.5) continue; // wall is too far from the path
    const d = dist(troop.x, troop.z, wc.x, wc.z);
    if (d < minD) { minD = d; nearest = w; }
  }
  return nearest;
}

// Tick the entire battle by deltaSeconds
// Returns mutated state (mutates in place for performance)
export function tickBattle(state: BattleState, deltaSeconds: number): void {
  if (state.ended) return;

  const now = Date.now();
  const elapsed = now - state.startTime;
  if (elapsed >= state.timeLimit) {
    endBattle(state, 'time');
    return;
  }

  const walkableGrid = getWalkableGrid(state.buildings);

  // --- DEFENSE TARGETING & FIRING ---
  for (const def of state.buildings) {
    if (def.isDestroyed) continue;
    if (!DEFENSE_TYPES.has(def.type)) continue;

    const defStats = buildingStats[def.type]?.levels?.[def.level.toString()];
    if (!defStats) continue;

    const defCenter = getBuildingCenter(def);
    const range: number = defStats.range ?? 9;
    const dps: number = defStats.damagePerSecond ?? 7;
    const attackSpeed = 1.0; // seconds per shot
    const groundOnly = GROUND_ONLY_DEFENSES.has(def.type);

    // Clear dead/out-of-range target
    if (def.currentTargetId) {
      const t = state.troops.find(t => t.id === def.currentTargetId);
      if (!t || t.state === 'DEAD' || t.state === 'DYING') {
        def.currentTargetId = null;
      } else {
        const d = dist(defCenter.x, defCenter.z, t.x, t.z);
        if (d > range) def.currentTargetId = null;
      }
    }

    // Acquire target
    if (!def.currentTargetId) {
      let nearest: BattleTroop | null = null;
      let minD = Infinity;
      for (const t of state.troops) {
        if (t.state === 'DEAD' || t.state === 'DYING') continue;
        if (groundOnly && t.canFly) continue;
        const d = dist(defCenter.x, defCenter.z, t.x, t.z);
        if (d <= range && d < minD) { minD = d; nearest = t; }
      }
      def.currentTargetId = nearest?.id ?? null;
    }

    // Fire
    if (def.currentTargetId) {
      const timeSinceLastAttack = (now - def.lastAttackTime) / 1000;
      if (timeSinceLastAttack >= attackSpeed) {
        def.lastAttackTime = now;
        const target = state.troops.find(t => t.id === def.currentTargetId);
        if (target) {
          const damage = dps * attackSpeed;
          target.hp -= damage;
          if (target.hp <= 0) {
            target.hp = 0;
            target.state = 'DYING';
          }
        }
      }
    }
  }

  // --- TRAP TRIGGERING ---
  for (const trap of state.traps) {
    if (!trap.isArmed || trap.isTriggered) continue;
    const trapCx = trap.position.x + 0.5;
    const trapCz = trap.position.z + 0.5;
    for (const troop of state.troops) {
      if (troop.state === 'DEAD' || troop.state === 'DYING') continue;
      if (troop.canFly) continue; // ground traps only
      const d = dist(troop.x, troop.z, trapCx, trapCz);
      if (d <= 1.5) {
        trap.isTriggered = true;
        trap.isArmed = false;
        if (trap.type === 'BOMB') {
          // Splash damage in 2-tile radius
          const splashRadius = 2;
          for (const t of state.troops) {
            if (t.state === 'DEAD' || t.state === 'DYING') continue;
            if (dist(t.x, t.z, trapCx, trapCz) <= splashRadius) {
              t.hp -= 50;
              if (t.hp <= 0) { t.hp = 0; t.state = 'DYING'; }
            }
          }
        } else if (trap.type === 'SPRING_TRAP') {
          // Remove troops up to 15 housing space instantly
          let spaceRemoved = 0;
          for (const t of state.troops) {
            if (t.state === 'DEAD' || t.state === 'DYING') continue;
            if (dist(t.x, t.z, trapCx, trapCz) <= 1.0) {
              const ts = troopStats[t.type]?.levels?.[t.level.toString()];
              const space = ts?.housingSpace ?? 1;
              if (spaceRemoved + space <= 15) {
                spaceRemoved += space;
                t.state = 'DYING';
                t.hp = 0;
              }
            }
          }
        }
        break; // only trigger once per tick
      }
    }
  }

  // --- TROOP AI ---
  for (const troop of state.troops) {
    if (troop.state === 'DEAD') continue;
    if (troop.state === 'DYING') {
      troop.state = 'DEAD';
      troop.targetBuildingId = null;
      continue;
    }

    const stats = troopStats[troop.type]?.levels?.[troop.level.toString()];
    if (!stats) continue;

    const speed: number = stats.movementSpeed / 10; // tiles/sec (scale down)
    const range: number = stats.range;
    const dps: number = stats.damagePerSecond;
    const attackSpeed: number = stats.attackSpeed;
    const isRanged = range >= 2.0; // Archer (3.5), Wizard (3.0) shoot over walls
    const isMelee = !isRanged && !troop.canFly;

    // Find/validate target
    let target: BattleBuilding | null = null;
    if (troop.targetBuildingId) {
      target = state.buildings.find(b => b.id === troop.targetBuildingId) ?? null;
      if (!target || target.isDestroyed) {
        troop.targetBuildingId = null;
        target = null;
      }
      // If a melee troop was temporarily targeting a wall and it's destroyed, re-target
      if (target && target.type === BuildingType.WALL && target.isDestroyed) {
        troop.targetBuildingId = null;
        target = null;
      }
    }
    if (!target) {
      if (stats.targetType === 'WALLS') {
        // Wall breaker: target nearest wall, else nearest building
        const walls = state.buildings.filter(b => b.type === BuildingType.WALL && !b.isDestroyed);
        if (walls.length > 0) {
          let minD = Infinity;
          for (const w of walls) {
            const c = getBuildingCenter(w);
            const d = dist(troop.x, troop.z, c.x, c.z);
            if (d < minD) { minD = d; target = w; }
          }
        } else {
          target = findTroopTarget(troop, state.buildings);
        }
      } else {
        // All other troops target buildings (never walls directly)
        target = findTroopTarget(troop, state.buildings);
      }
      troop.targetBuildingId = target?.id ?? null;
    }

    if (!target) {
      troop.state = 'IDLE';
      continue;
    }

    const targetCenter = getBuildingCenter(target);
    const distToTarget = dist(troop.x, troop.z, targetCenter.x, targetCenter.z);

    if (distToTarget <= range + 0.5) {
      // ATTACK
      troop.state = 'ATTACKING';
      const timeSinceAttack = (now - troop.lastAttackTime) / 1000;
      if (timeSinceAttack >= attackSpeed) {
        troop.lastAttackTime = now;
        const damage = dps * attackSpeed;

        if (stats.damageType === 'SPLASH' && target.type === BuildingType.WALL) {
          // Wall breaker: massive wall splash
          const splashR = 1.5;
          for (const b of state.buildings) {
            if (b.type !== BuildingType.WALL || b.isDestroyed) continue;
            const bc = getBuildingCenter(b);
            if (dist(targetCenter.x, targetCenter.z, bc.x, bc.z) <= splashR) {
              b.hp -= damage * 40;
              if (b.hp <= 0) { b.hp = 0; b.isDestroyed = true; b.currentTargetId = null; }
            }
          }
          // Wall breaker dies (kamikaze)
          troop.state = 'DYING';
          troop.hp = 0;
        } else if (stats.damageType === 'SPLASH') {
          const splashR = 1.5;
          for (const b of state.buildings) {
            if (b.isDestroyed) continue;
            const bc = getBuildingCenter(b);
            if (dist(targetCenter.x, targetCenter.z, bc.x, bc.z) <= splashR) {
              b.hp -= damage;
              if (b.hp <= 0) { b.hp = 0; b.isDestroyed = true; b.currentTargetId = null; }
            }
          }
        } else {
          target.hp -= damage;
          if (target.hp <= 0) {
            target.hp = 0;
            target.isDestroyed = true;
            target.currentTargetId = null;
            troop.targetBuildingId = null;
          }
        }
      }
    } else {
      // MOVE
      troop.state = 'MOVING';
      if (troop.canFly) {
        // Flying troops move in a straight line (ignore walls entirely)
        const angle = Math.atan2(targetCenter.z - troop.z, targetCenter.x - troop.x);
        troop.x += Math.cos(angle) * speed * deltaSeconds;
        troop.z += Math.sin(angle) * speed * deltaSeconds;
      } else {
        // Ground troops (melee AND ranged) use A* pathfinding
        const tx = Math.round(targetCenter.x);
        const tz = Math.round(targetCenter.z);
        const nextStep = aStarNextStep(troop.x, troop.z, tx, tz, walkableGrid);
        if (nextStep) {
          const angle = Math.atan2(nextStep.z - troop.z, nextStep.x - troop.x);
          troop.x += Math.cos(angle) * speed * deltaSeconds;
          troop.z += Math.sin(angle) * speed * deltaSeconds;
        } else {
          // No walkable path — a wall is blocking
          if (isRanged && distToTarget <= range + 0.5) {
            // Ranged troop is close enough to shoot OVER the wall — attack the building
            troop.state = 'ATTACKING';
            const timeSinceAttack = (now - troop.lastAttackTime) / 1000;
            if (timeSinceAttack >= attackSpeed) {
              troop.lastAttackTime = now;
              const damage = dps * attackSpeed;
              if (stats.damageType === 'SPLASH') {
                const splashR = 1.5;
                for (const b of state.buildings) {
                  if (b.isDestroyed) continue;
                  const bc = getBuildingCenter(b);
                  if (dist(targetCenter.x, targetCenter.z, bc.x, bc.z) <= splashR) {
                    b.hp -= damage;
                    if (b.hp <= 0) { b.hp = 0; b.isDestroyed = true; b.currentTargetId = null; }
                  }
                }
              } else {
                target.hp -= damage;
                if (target.hp <= 0) {
                  target.hp = 0; target.isDestroyed = true;
                  target.currentTargetId = null; troop.targetBuildingId = null;
                }
              }
            }
          } else {
            // Out of range or melee — target the blocking wall to break through
            const wall = findNearestWallBlockingPath(troop, target, state.buildings);
            if (wall) {
              troop.targetBuildingId = wall.id;
            }
            // Move directly toward target to stay unstuck
            const angle = Math.atan2(targetCenter.z - troop.z, targetCenter.x - troop.x);
            troop.x += Math.cos(angle) * speed * deltaSeconds;
            troop.z += Math.sin(angle) * speed * deltaSeconds;
          }
        }
      }
    }
  }

  // --- RECALCULATE STATS ---
  const allBuildings = state.buildings;
  const totalMaxHp = allBuildings.reduce((s, b) => s + b.maxHp, 0);
  const destroyedHp = allBuildings.reduce((s, b) => b.isDestroyed ? s + b.maxHp : s, 0);
  state.destructionPct = totalMaxHp > 0 ? (destroyedHp / totalMaxHp) * 100 : 0;

  // Stars
  const thDestroyed = allBuildings.find(b => b.type === BuildingType.TOWN_HALL)?.isDestroyed ?? false;
  let stars = 0;
  if (state.destructionPct >= 50) stars = 1;
  if (thDestroyed) stars = Math.max(stars, 2);
  if (state.destructionPct >= 100) stars = 3;
  state.stars = stars;

  // Check 100% destruction
  if (state.destructionPct >= 100) {
    endBattle(state, 'destruction');
  }
}

export function endBattle(state: BattleState, reason: 'time' | 'destruction' | 'surrender'): void {
  state.ended = true;
  state.endReason = reason;

  // Calculate loot
  let goldLoot = 0;
  let elixirLoot = 0;
  for (const b of state.buildings) {
    if (!b.isDestroyed) continue;
    if (b.type === BuildingType.GOLD_MINE || b.type === BuildingType.GOLD_STORAGE) {
      const stored = b.storedAmount ?? 0;
      const rate = b.type === BuildingType.GOLD_MINE ? 0.5 : 0.2;
      goldLoot += Math.floor(stored * rate);
    }
    if (b.type === BuildingType.ELIXIR_COLLECTOR || b.type === BuildingType.ELIXIR_STORAGE) {
      const stored = b.storedAmount ?? 0;
      const rate = b.type === BuildingType.ELIXIR_COLLECTOR ? 0.5 : 0.2;
      elixirLoot += Math.floor(stored * rate);
    }
    if (b.type === BuildingType.TOWN_HALL) {
      goldLoot += 1000;
      elixirLoot += 1000;
    }
  }
  state.lootGold = goldLoot;
  state.lootElixir = elixirLoot;
}

export function createBattleState(sampleBase: any): BattleState {
  const now = Date.now();
  const bStatsData = buildingStatsData as any;
  const buildings: BattleBuilding[] = [];
  let idCounter = 0;

  for (const b of [...sampleBase.buildings, ...sampleBase.walls]) {
    const ls = bStatsData[b.type]?.levels?.[b.level.toString()];
    const hp = ls?.maxHealth ?? 100;
    buildings.push({
      id: `eb-${idCounter++}`,
      type: b.type as BuildingType,
      level: b.level,
      position: b.position,
      hp,
      maxHp: hp,
      isDestroyed: false,
      currentTargetId: null,
      lastAttackTime: 0,
      storedAmount: 0,
    });
  }

  // Assign stored amounts based on sample base resources (distributed evenly)
  const resourceBuildings = buildings.filter(b =>
    b.type === BuildingType.GOLD_MINE || b.type === BuildingType.GOLD_STORAGE ||
    b.type === BuildingType.ELIXIR_COLLECTOR || b.type === BuildingType.ELIXIR_STORAGE
  );
  const goldBuildings = resourceBuildings.filter(b => b.type === BuildingType.GOLD_MINE || b.type === BuildingType.GOLD_STORAGE);
  const elixirBuildings = resourceBuildings.filter(b => b.type === BuildingType.ELIXIR_COLLECTOR || b.type === BuildingType.ELIXIR_STORAGE);
  const totalGold = sampleBase.resources?.gold ?? 0;
  const totalElixir = sampleBase.resources?.elixir ?? 0;
  goldBuildings.forEach(b => { b.storedAmount = Math.floor(totalGold / Math.max(goldBuildings.length, 1)); });
  elixirBuildings.forEach(b => { b.storedAmount = Math.floor(totalElixir / Math.max(elixirBuildings.length, 1)); });

  const traps: BattleTrap[] = (sampleBase.traps ?? []).map((t: any, i: number) => ({
    id: `trap-${i}`,
    type: t.type as 'BOMB' | 'SPRING_TRAP',
    level: t.level,
    position: t.position,
    isArmed: t.isArmed ?? true,
    isTriggered: false,
  }));

  return {
    active: true,
    startTime: now,
    timeLimit: 180000,
    buildings,
    traps,
    troops: [],
    deployedTroopTypes: [],
    lootGold: 0,
    lootElixir: 0,
    stars: 0,
    destructionPct: 0,
    ended: false,
    endReason: null,
  };
}
