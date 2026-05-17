import { BattleBuilding, BattleTroop, BattleTrap, BattleState, BuildingType, SpellType, PendingShell, PendingLightningStrike, BattleSpellEffect } from '../types';
import troopStatsData from '../config/troop_stats.json';
import buildingStatsData from '../config/building_stats.json';
import spellStatsData from '../config/spell_stats.json';

const troopStats = troopStatsData as Record<string, any>;
const buildingStats = buildingStatsData as Record<string, any>;
const spellStats = spellStatsData as Record<string, any>;

// Defense building types
const DEFENSE_TYPES = new Set([BuildingType.CANNON, BuildingType.ARCHER_TOWER, BuildingType.TESLA_TOWER, BuildingType.MORTAR, BuildingType.AIR_DEFENSE, BuildingType.WIZARD_TOWER]);
const RESOURCE_TYPES = new Set([BuildingType.GOLD_MINE, BuildingType.ELIXIR_COLLECTOR, BuildingType.GOLD_STORAGE, BuildingType.ELIXIR_STORAGE]);
const GROUND_ONLY_DEFENSES = new Set([BuildingType.CANNON, BuildingType.MORTAR]); // can't hit air
const AIR_ONLY_DEFENSES = new Set([BuildingType.AIR_DEFENSE]); // only hits air
const SPLASH_DEFENSES = new Set([BuildingType.MORTAR, BuildingType.WIZARD_TOWER]); // splash damage

let cachedGrid: boolean[][] | null = null;
let cachedBuildingsRef: BattleBuilding[] | null = null;
let cachedDestroyedCount = -1;

export function getCachedWalkableGrid(buildings: BattleBuilding[]): boolean[][] {
  const destroyedCount = buildings.reduce((s, b) => s + (b.isDestroyed ? 1 : 0), 0);
  if (cachedBuildingsRef === buildings && cachedDestroyedCount === destroyedCount && cachedGrid) {
    return cachedGrid;
  }
  cachedBuildingsRef = buildings;
  cachedDestroyedCount = destroyedCount;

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
  cachedGrid = grid;
  return grid;
}

// Binary min-heap for A* open list
class MinHeap {
  private heap: { f: number; idx: number }[] = [];
  private nodes: AStarNode[];
  constructor(nodes: AStarNode[]) { this.nodes = nodes; }
  push(idx: number) {
    this.heap.push({ f: this.nodes[idx].f, idx });
    this._bubbleUp(this.heap.length - 1);
  }
  pop(): number {
    const top = this.heap[0].idx;
    const last = this.heap.pop()!;
    if (this.heap.length > 0) { this.heap[0] = last; this._sinkDown(0); }
    return top;
  }
  get size() { return this.heap.length; }
  private _bubbleUp(i: number) {
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.heap[p].f <= this.heap[i].f) break;
      [this.heap[p], this.heap[i]] = [this.heap[i], this.heap[p]];
      i = p;
    }
  }
  private _sinkDown(i: number) {
    const n = this.heap.length;
    while (true) {
      let min = i;
      const l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && this.heap[l].f < this.heap[min].f) min = l;
      if (r < n && this.heap[r].f < this.heap[min].f) min = r;
      if (min === i) break;
      [this.heap[min], this.heap[i]] = [this.heap[i], this.heap[min]];
      i = min;
    }
  }
}

interface AStarNode { x: number; z: number; g: number; f: number; parentIdx: number }

const DIRS = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

// A* pathfinding — returns full path to a target building
export function aStarPathToTarget(
  fromX: number, fromZ: number,
  target: BattleBuilding,
  range: number,
  grid: boolean[][]
): { x: number; z: number }[] | null {
  const sx = Math.round(fromX);
  const sz = Math.round(fromZ);

  const tc = getBuildingCenter(target);
  const bStats = buildingStats[target.type]?.levels?.[target.level.toString()];
  const targetRadius = Math.max(bStats?.width ?? 1, bStats?.height ?? 1) / 2;
  const goalDist = range + targetRadius + 0.5;

  if (dist(sx, sz, tc.x, tc.z) <= goalDist) return [];

  const nodes: AStarNode[] = [];
  // nodeIdx[z*88+x] = index in nodes array, -1 = unvisited
  const nodeIdx = new Int32Array(88 * 88).fill(-1);
  const closed = new Uint8Array(88 * 88);

  const hCost = (x: number, z: number) => Math.max(0, dist(x, z, tc.x, tc.z) - goalDist);

  const startIdx = 0;
  nodes.push({ x: sx, z: sz, g: 0, f: hCost(sx, sz), parentIdx: -1 });
  nodeIdx[sz * 88 + sx] = startIdx;

  const heap = new MinHeap(nodes);
  heap.push(startIdx);

  const MAX_ITERATIONS = 1500;
  let iterations = 0;

  while (heap.size > 0) {
    if (++iterations > MAX_ITERATIONS) return null;
    const curIdx = heap.pop();
    const cur = nodes[curIdx];

    if (dist(cur.x, cur.z, tc.x, tc.z) <= goalDist) {
      const path: { x: number; z: number }[] = [];
      let idx: number = curIdx;
      while (nodes[idx].parentIdx !== -1) {
        path.push({ x: nodes[idx].x, z: nodes[idx].z });
        idx = nodes[idx].parentIdx;
      }
      return path.reverse();
    }

    closed[cur.z * 88 + cur.x] = 1;

    for (const [dx, dz] of DIRS) {
      const nx = cur.x + dx;
      const nz = cur.z + dz;
      if (nx < 0 || nx >= 88 || nz < 0 || nz >= 88) continue;
      const nkey = nz * 88 + nx;
      if (closed[nkey]) continue;
      if (!grid[nz][nx]) continue;
      if (dx !== 0 && dz !== 0 && !grid[cur.z + dz]?.[cur.x] && !grid[cur.z]?.[cur.x + dx]) continue;

      const g = cur.g + (dx !== 0 && dz !== 0 ? 1.414 : 1);
      const existing = nodeIdx[nkey];
      if (existing !== -1 && nodes[existing].g <= g) continue;

      const newIdx = nodes.length;
      nodes.push({ x: nx, z: nz, g, f: g + hCost(nx, nz), parentIdx: curIdx });
      nodeIdx[nkey] = newIdx;
      heap.push(newIdx);
    }
  }
  return null;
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

  const walkableGrid = getCachedWalkableGrid(state.buildings);

  // --- DEFENSE TARGETING & FIRING ---
  for (const def of state.buildings) {
    if (def.isDestroyed) continue;
    if (!DEFENSE_TYPES.has(def.type)) continue;

    const defStats = buildingStats[def.type]?.levels?.[def.level.toString()];
    if (!defStats) continue;

    const defCenter = getBuildingCenter(def);
    const range: number = defStats.range ?? 9;
    const minRange: number = defStats.minRange ?? 0;
    const dps: number = defStats.damagePerSecond ?? 7;
    const attackSpeed: number = defStats.attackSpeed ?? 1.0;
    const splashRadius: number = defStats.splashRadius ?? 0;
    const groundOnly = GROUND_ONLY_DEFENSES.has(def.type);
    const airOnly = AIR_ONLY_DEFENSES.has(def.type);
    const isSplash = SPLASH_DEFENSES.has(def.type);
    const isMortar = def.type === BuildingType.MORTAR;

    // Clear dead/out-of-range/wrong-range target
    if (def.currentTargetId) {
      const t = state.troops.find(t => t.id === def.currentTargetId);
      if (!t || t.state === 'DEAD' || t.state === 'DYING') {
        def.currentTargetId = null;
      } else {
        const d = dist(defCenter.x, defCenter.z, t.x, t.z);
        if (d > range || d < minRange) def.currentTargetId = null;
      }
    }

    // Acquire target
    if (!def.currentTargetId) {
      let nearest: BattleTroop | null = null;
      let minD = Infinity;
      for (const t of state.troops) {
        if (t.state === 'DEAD' || t.state === 'DYING') continue;
        if (groundOnly && t.canFly) continue;
        if (airOnly && !t.canFly) continue;
        const d = dist(defCenter.x, defCenter.z, t.x, t.z);
        if (d < minRange) continue; // mortar blind spot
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

          if (isMortar) {
            // Mortar fires a shell that lands after travel time (ground only)
            state.pendingShells.push({
              targetX: target.x,
              targetZ: target.z,
              damage,
              splashRadius: splashRadius || 1.5,
              landTime: now + 1000,
            });
          } else if (isSplash) {
            // Wizard Tower: direct magic bolt — hits air + ground on landing
            const travelMs = Math.max(200, dist(defCenter.x, defCenter.z, target.x, target.z) * 45);
            state.pendingShells.push({
              targetX: target.x,
              targetZ: target.z,
              damage,
              splashRadius: splashRadius || 2.0,
              landTime: now + travelMs,
              hitsAir: true,
            });
          } else {
            // Single target damage (Cannon, Archer Tower, Tesla, Air Defense)
            target.hp -= damage;
            if (target.hp <= 0) {
              target.hp = 0;
              target.state = 'DYING';
            }
          }
        }
      }
    }
  }

  // --- SHELL LANDING (mortar + wizard tower) ---
  for (let i = state.pendingShells.length - 1; i >= 0; i--) {
    const shell = state.pendingShells[i];
    if (now >= shell.landTime) {
      for (const t of state.troops) {
        if (t.state === 'DEAD' || t.state === 'DYING') continue;
        if (t.canFly && !shell.hitsAir) continue;
        const d = dist(shell.targetX, shell.targetZ, t.x, t.z);
        if (d <= shell.splashRadius) {
          t.hp -= shell.damage;
          if (t.hp <= 0) { t.hp = 0; t.state = 'DYING'; }
        }
      }
      state.pendingShells.splice(i, 1);
    }
  }

  // --- LIGHTNING SPELL STRIKES ---
  for (let i = state.pendingLightning.length - 1; i >= 0; i--) {
    const strike = state.pendingLightning[i];
    if (now >= strike.strikeTime) {
      // Damage all buildings in radius
      for (const b of state.buildings) {
        if (b.isDestroyed) continue;
        const bc = getBuildingCenter(b);
        const d = dist(strike.x, strike.z, bc.x, bc.z);
        if (d <= strike.radius) {
          b.hp -= strike.damage;
          if (b.hp <= 0) { b.hp = 0; b.isDestroyed = true; b.currentTargetId = null; }
        }
      }
      // Damage all troops in radius
      for (const t of state.troops) {
        if (t.state === 'DEAD' || t.state === 'DYING') continue;
        const d = dist(strike.x, strike.z, t.x, t.z);
        if (d <= strike.radius) {
          t.hp -= strike.damage;
          if (t.hp <= 0) { t.hp = 0; t.state = 'DYING'; }
        }
      }
      state.pendingLightning.splice(i, 1);
    }
  }

  // --- RAGE SPELL EFFECTS ---
  // Reset all rage multipliers first
  for (const t of state.troops) { t.rageMultiplier = 1.0; }
  // Apply active rage effects
  for (let i = state.activeSpells.length - 1; i >= 0; i--) {
    const spell = state.activeSpells[i];
    if (now - spell.startTime >= spell.duration) {
      state.activeSpells.splice(i, 1);
      continue;
    }
    if (spell.type === SpellType.RAGE) {
      const rageStats = spellStats['RAGE'];
      const rageRadius = rageStats?.radius ?? 5;
      for (const t of state.troops) {
        if (t.state === 'DEAD' || t.state === 'DYING') continue;
        const d = dist(spell.x, spell.z, t.x, t.z);
        if (d <= rageRadius) {
          t.rageMultiplier = rageStats?.damageMultiplier ?? 2.0;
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

    const rageMult = troop.rageMultiplier ?? 1.0;
    const rageSpeedMult = rageMult > 1.0 ? (spellStats['RAGE']?.speedMultiplier ?? 1.5) : 1.0;
    const speed: number = (stats.movementSpeed / 10) * rageSpeedMult; // tiles/sec (scale down)
    const range: number = stats.range;
    const dps: number = stats.damagePerSecond; // per-hit damage unchanged by rage
    const attackSpeed: number = stats.attackSpeed;
    const effectiveAttackSpeed = rageMult > 1.0 ? attackSpeed / rageMult : attackSpeed;
    const isRanged = range >= 2.0; // Archer (3.5), Wizard (3.0) shoot over walls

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
    const targetBStats = buildingStats[target.type]?.levels?.[target.level.toString()];
    const targetRadius = Math.max(targetBStats?.width ?? 1, targetBStats?.height ?? 1) / 2;

    if (distToTarget <= range + targetRadius + 0.5) {
      // ATTACK
      troop.state = 'ATTACKING';
      const timeSinceAttack = (now - troop.lastAttackTime) / 1000;
      if (timeSinceAttack >= effectiveAttackSpeed) {
        troop.lastAttackTime = now;
        const damage = dps * attackSpeed; // damage per hit stays at base attackSpeed interval

        if (stats.damageType === 'SPLASH' && target.type === BuildingType.WALL) {
          // Wall breaker: massive wall splash (tripled base damage)
          const splashR = 1.5;
          for (const b of state.buildings) {
            if (b.type !== BuildingType.WALL || b.isDestroyed) continue;
            const bc = getBuildingCenter(b);
            if (dist(targetCenter.x, targetCenter.z, bc.x, bc.z) <= splashR) {
              b.hp -= damage * 150;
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
        const tAny = troop as any;

        // Invalidate path if target changed, grid changed, or troop drifted far from path start
        const pathStale = tAny._path === undefined
          || tAny._pathTargetId !== target.id
          || tAny._pathCachedDestroyedCount !== cachedDestroyedCount;
        if (pathStale) {
          tAny._path = aStarPathToTarget(troop.x, troop.z, target, range, walkableGrid) ?? [];
          tAny._pathTargetId = target.id;
          tAny._pathCachedDestroyedCount = cachedDestroyedCount;
        }

        let nextStep: { x: number; z: number } | null = null;
        if (tAny._path && tAny._path.length > 0) {
          nextStep = tAny._path[0];
          // If we reached the next step, pop it
          if (dist(troop.x, troop.z, nextStep.x, nextStep.z) < 0.2) {
            tAny._path.shift();
            nextStep = tAny._path.length > 0 ? tAny._path[0] : null;
          }
        }

        if (nextStep) {
          const angle = Math.atan2(nextStep.z - troop.z, nextStep.x - troop.x);
          troop.x += Math.cos(angle) * speed * deltaSeconds;
          troop.z += Math.sin(angle) * speed * deltaSeconds;
        } else {
          // No walkable path or reached the end of the path
          if (isRanged && distToTarget <= range + targetRadius + 0.2) {
            // Ranged troop is close enough to shoot OVER the wall — handled by outer ATTACK block
          } else {
            // Out of range or melee — target the blocking wall to break through
            const wall = findNearestWallBlockingPath(troop, target, state.buildings);
            if (wall) {
              troop.targetBuildingId = wall.id;
              tAny._path = undefined; // Clear path so it recalculates to wall next tick
            }
            // Move directly toward target to stay unstuck / close final gap
            const angle = Math.atan2(targetCenter.z - troop.z, targetCenter.x - troop.x);
            troop.x += Math.cos(angle) * speed * deltaSeconds;
            troop.z += Math.sin(angle) * speed * deltaSeconds;
          }
        }
      }
    }
  }

  // --- RECALCULATE STATS ---
  const countableBuildings = state.buildings.filter(b => b.type !== BuildingType.WALL);
  const totalMaxHp = countableBuildings.reduce((s, b) => s + b.maxHp, 0);
  const destroyedHp = countableBuildings.reduce((s, b) => b.isDestroyed ? s + b.maxHp : s, 0);
  state.destructionPct = totalMaxHp > 0 ? (destroyedHp / totalMaxHp) * 100 : 0;

  // Stars
  const thDestroyed = state.buildings.find(b => b.type === BuildingType.TOWN_HALL)?.isDestroyed ?? false;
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
    pendingShells: [],
    activeSpells: [],
    pendingLightning: [],
    spellInventory: {},
  };
}

// Cast a spell during battle
export function castSpell(state: BattleState, spellType: SpellType, x: number, z: number): boolean {
  if (state.ended) return false;
  const count = state.spellInventory[spellType] ?? 0;
  if (count <= 0) return false;

  state.spellInventory[spellType] = count - 1;
  const now = Date.now();

  if (spellType === SpellType.LIGHTNING) {
    const ls = spellStats['LIGHTNING'];
    const charges = ls?.charges ?? 3;
    const delay = ls?.chargeDelay ?? 500;
    const damage = ls?.damage ?? 300;
    const radius = ls?.radius ?? 2;
    for (let i = 0; i < charges; i++) {
      state.pendingLightning.push({
        x, z,
        damage,
        radius,
        strikeTime: now + i * delay,
      });
    }
  } else if (spellType === SpellType.RAGE) {
    const rs = spellStats['RAGE'];
    state.activeSpells.push({
      id: `spell-${now}-${Math.random()}`,
      type: SpellType.RAGE,
      x, z,
      startTime: now,
      duration: rs?.duration ?? 8000,
    });
  }

  return true;
}
