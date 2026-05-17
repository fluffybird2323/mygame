import { useState, useEffect, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrthographicCamera, OrbitControls } from '@react-three/drei';
import { useGameStore, buildingManager } from '../../store/useGameStore';
import { BUILDING_STATS, GRID_SIZE } from '../../constants';
import { Building3D } from './Building3D';
import { Particles3D } from './Particles3D';
import { Environment3D } from './Environment3D';
import { BuildingType, Building } from '../../types';
import * as THREE from 'three';
import { toast } from '../../store/useToastStore';
import { FloatingTextLayer, useFloatingText } from '../FloatingText';

interface GameSceneProps {
  placingBuilding: BuildingType | null;
  onCancelPlacement: () => void;
  onBuildingClick: (buildingId: string, type: BuildingType) => void;
  setSelectedBuildingId: (id: string | null) => void;
  selectedBuildingId: string | null;
}

/** 4-bit neighbor mask for a wall at (bx, bz): N=1 E=2 S=4 W=8 */
function computeWallMask(bx: number, bz: number, allBuildings: { type: BuildingType; position: { x: number; z: number } }[]): number {
  let mask = 0;
  for (const other of allBuildings) {
    if (other.type !== BuildingType.WALL) continue;
    const ox = other.position.x;
    const oz = other.position.z;
    if (ox === bx && oz === bz - 1) mask |= 1; // N
    if (ox === bx + 1 && oz === bz) mask |= 2; // E
    if (ox === bx && oz === bz + 1) mask |= 4; // S
    if (ox === bx - 1 && oz === bz) mask |= 8; // W
  }
  return mask;
}

const Terrain = ({ showGrid, onPointerMove, onPointerDown }: { showGrid: boolean, onPointerMove: (e: any) => void, onPointerDown: (e: any) => void }) => {
  const shaderRef = useRef<any>(null);

  useEffect(() => {
    if (shaderRef.current) {
      shaderRef.current.uniforms.showGrid.value = showGrid ? 1 : 0;
    }
  }, [showGrid]);

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, -0.1, 0]}
      receiveShadow
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
    >
      <planeGeometry args={[GRID_SIZE, GRID_SIZE, 32, 32]} />
      <meshStandardMaterial
        color="#22c55e"
        roughness={1}
        metalness={0}
        onBeforeCompile={(shader) => {
          shader.uniforms.showGrid = { value: 0 };
          shader.fragmentShader = shader.fragmentShader.replace(
            `#include <common>`,
            `
            #include <common>
            varying vec2 vWorldPos;
            uniform float showGrid;
            `
          ).replace(
            `#include <color_fragment>`,
            `
            #include <color_fragment>

            float halfSize = float(${Math.floor(GRID_SIZE / 2)});
            float nx = vWorldPos.x + halfSize;
            float ny = vWorldPos.y + halfSize;
            float dx = (nx + ny) * 0.5;
            float dy = (nx - ny) * 0.5;
            float checker = mod(floor(dx) + floor(dy), 2.0);
            vec3 grassLight = vec3(0.28, 0.80, 0.22);
            vec3 grassDark  = vec3(0.22, 0.68, 0.16);
            vec3 finalColor = mix(grassDark, grassLight, checker);

            float patches = sin(vWorldPos.x * 0.18) * cos(vWorldPos.y * 0.18) * 0.5 + 0.5;
            finalColor = mix(finalColor, finalColor * 1.12, patches * 0.35);

            float edgeDist = min(min(nx, float(${GRID_SIZE}) - nx), min(ny, float(${GRID_SIZE}) - ny));
            float borderW = 2.2;
            float borderMask = 1.0 - smoothstep(0.0, borderW, edgeDist);
            vec3 stoneColor = vec3(0.76, 0.70, 0.55);
            float stoneNoise = sin(vWorldPos.x * 3.5) * cos(vWorldPos.y * 4.2) * 0.06;
            stoneColor += stoneNoise;
            finalColor = mix(finalColor, stoneColor, borderMask * 0.95);

            if (showGrid > 0.5) {
              float gridLines = 0.0;
              float border = 0.025;
              if (mod(vWorldPos.x, 1.0) < border || mod(vWorldPos.x, 1.0) > 1.0 - border) gridLines = 1.0;
              if (mod(vWorldPos.y, 1.0) < border || mod(vWorldPos.y, 1.0) > 1.0 - border) gridLines = 1.0;
              finalColor = mix(finalColor, vec3(1.0, 1.0, 0.8), gridLines * 0.25);
            }

            diffuseColor.rgb = finalColor;
            `
          );
          shader.vertexShader = shader.vertexShader.replace(
            `#include <common>`,
            `
            #include <common>
            varying vec2 vWorldPos;
            `
          ).replace(
            `#include <begin_vertex>`,
            `
            #include <begin_vertex>
            vWorldPos = (modelMatrix * vec4(position, 1.0)).xz;
            `
          );
          shaderRef.current = shader;
        }}
      />
    </mesh>
  );
};

export function GameScene({ placingBuilding, onCancelPlacement, onBuildingClick, setSelectedBuildingId, selectedBuildingId }: GameSceneProps) {
  const {
    buildings, gold, elixir, maxGold, maxElixir,
    placeBuilding, moveBuilding, collectResources, finishUpgrade,
    isEditing, setEditing, movingBuildingId, setMovingBuildingId,
    updatePassiveGeneration, selectedWallIds, setSelectedWallIds,
  } = useGameStore();
  const [hoverPos, setHoverPos] = useState<{x: number, y: number} | null>(null);
  const [particles, setParticles] = useState<any[]>([]);
  const holdTimerRef = useRef<NodeJS.Timeout | null>(null);
  const { entries: floatEntries, spawn: spawnFloat } = useFloatingText();

  useEffect(() => {
    if (movingBuildingId || placingBuilding) {
      setEditing(true);
    } else {
      setEditing(false);
    }
  }, [movingBuildingId, placingBuilding, setEditing]);

  useEffect(() => {
    const interval = setInterval(() => {
      buildings.forEach(b => {
        if (b.isUpgrading && b.upgradeEndTime && Date.now() >= b.upgradeEndTime) {
          finishUpgrade(b.id);
          addParticle(b.position.x - GRID_SIZE / 2, b.position.z - GRID_SIZE / 2, 'build');
          const bName = BUILDING_STATS[b.type]?.name ?? b.type;
          toast.success(`${bName} upgraded to Level ${b.level + 1}!`, '🔨');
        }
      });
      updatePassiveGeneration();
    }, 1000);
    return () => clearInterval(interval);
  }, [buildings, finishUpgrade, updatePassiveGeneration]);

  const addParticle = (x: number, y: number, type: 'gold' | 'elixir' | 'build') => {
    const id = `p-${Date.now()}-${Math.random()}`;
    setParticles(prev => {
      const newParticles = [...prev, { id, x, y, type, startTime: Date.now() }];
      if (newParticles.length > 200) return newParticles.slice(newParticles.length - 200);
      return newParticles;
    });
  };

  const handlePointerMove = (e: any) => {
    if (!placingBuilding && !movingBuildingId) return;
    const point = e.point;
    const x = Math.floor(point.x + GRID_SIZE / 2);
    const y = Math.floor(point.z + GRID_SIZE / 2);
    if (x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE) {
      setHoverPos({ x, y });
    } else {
      setHoverPos(null);
    }
  };

  const handlePointerDown = (e: any) => {
    if (placingBuilding && hoverPos) {
      const state = useGameStore.getState();
      const bName = BUILDING_STATS[placingBuilding]?.name ?? placingBuilding;
      const success = placeBuilding(placingBuilding, hoverPos.x, hoverPos.y);
      if (success) {
        addParticle(hoverPos.x - GRID_SIZE / 2, hoverPos.y - GRID_SIZE / 2, 'build');
        setHoverPos(null);
        onCancelPlacement();
        setEditing(false);
      } else {
        import('../../config/building_stats.json').then(m => {
          const raw = m.default as Record<string, any>;
          const s = raw[placingBuilding]?.levels?.['1'];
          if (s?.buildCostGold > 0 && state.gold < s.buildCostGold) {
            toast.error(`Not enough Gold — need ${s.buildCostGold.toLocaleString()}`, '🪙');
          } else if (s?.buildCostElixir > 0 && state.elixir < s.buildCostElixir) {
            toast.error(`Not enough Elixir — need ${s.buildCostElixir.toLocaleString()}`, '🧪');
          } else {
            toast.warning(`Can't place ${bName} here`, '⛔');
          }
        });
      }
    } else if (movingBuildingId && hoverPos) {
      const movingBuilding = buildings.find(b => b.id === movingBuildingId);
      if (movingBuilding) {
        const isWall = movingBuilding.type === BuildingType.WALL;
        const batchMoving = isWall && selectedWallIds.includes(movingBuildingId);
        
        if (batchMoving) {
          const dx = hoverPos.x - movingBuilding.position.x;
          const dz = hoverPos.y - movingBuilding.position.z;
          let success = true;
          for (const id of selectedWallIds) {
            const b = buildings.find(wall => wall.id === id);
            if (!b) continue;
            if (!moveBuilding(id, b.position.x + dx, b.position.z + dz)) {
              success = false;
            }
          }
          if (success) {
            setMovingBuildingId(null);
            setHoverPos(null);
          }
        } else {
          const success = moveBuilding(movingBuildingId, hoverPos.x, hoverPos.y);
          if (success) {
            setMovingBuildingId(null);
            setHoverPos(null);
          }
        }
      }
    } else if (!placingBuilding && !movingBuildingId) {
      setSelectedBuildingId(null);
    }
  };

  let isValidPlacement = true;
  const activeBuildingType = placingBuilding || (movingBuildingId ? buildings.find(b => b.id === movingBuildingId)?.type : null);

  if (activeBuildingType && hoverPos) {
    const movingBuilding = movingBuildingId ? buildings.find(b => b.id === movingBuildingId) : null;
    const isWall = movingBuilding?.type === BuildingType.WALL;
    const batchMoving = movingBuildingId && isWall && selectedWallIds.includes(movingBuildingId);

    if (batchMoving && movingBuilding) {
      const dx = hoverPos.x - movingBuilding.position.x;
      const dz = hoverPos.y - movingBuilding.position.z;
      
      const movingWalls = selectedWallIds.map(id => buildings.find(b => b.id === id)).filter(Boolean) as Building[];
      
      for (const wall of movingWalls) {
        const nx = wall.position.x + dx;
        const nz = wall.position.z + dz;
        if (!buildingManager.canPlaceBuilding(BuildingType.WALL, nx, nz, selectedWallIds)) {
          isValidPlacement = false;
          break;
        }
      }
    } else {
      const stats = BUILDING_STATS[activeBuildingType];
      if (hoverPos.x + stats.width > GRID_SIZE || hoverPos.y + stats.height > GRID_SIZE) {
        isValidPlacement = false;
      } else {
        isValidPlacement = buildingManager.canPlaceBuilding(activeBuildingType, hoverPos.x, hoverPos.y, movingBuildingId || undefined);
      }
    }
  }

  const showGrid = !!(placingBuilding || movingBuildingId || isEditing);

  return (
    <div className="absolute inset-0 z-0" style={{background: 'radial-gradient(ellipse at center, #4ab8e8 0%, #1a6fa8 45%, #0a1a3a 75%, #030510 100%)'}}>
      <Canvas shadows={{ type: THREE.PCFShadowMap }} dpr={[1, 1.5]} performance={{ min: 0.5 }} gl={{ localClippingEnabled: true }}>
        <OrthographicCamera
          makeDefault
          position={[-30, 30, -30]}
          zoom={25}
          near={-1000}
          far={2000}
        />
        <OrbitControls
          enableRotate={!movingBuildingId && !placingBuilding}
          enablePan={!movingBuildingId && !placingBuilding}
          enableZoom={true}
          maxPolarAngle={Math.PI / 2.5}
          minPolarAngle={Math.PI / 6}
          minZoom={5}
          maxZoom={100}
        />

        <ambientLight intensity={1.4} color="#d4f0c0" />
        <directionalLight
          position={[20, 40, 10]}
          intensity={1.6}
          color="#fffbe8"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-30}
          shadow-camera-right={30}
          shadow-camera-top={30}
          shadow-camera-bottom={-30}
          shadow-bias={-0.0001}
        />
        <directionalLight position={[-15, 20, -20]} intensity={0.5} color="#a8e6cf" />
        <directionalLight position={[10, 5, -30]} intensity={0.3} color="#ffe0a0" />

        <Environment3D />

        <Terrain
          showGrid={showGrid}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
        />

        <fog attach="fog" args={["#7de8c8", 190, 550]} />

        {/* Buildings */}
        {buildings.map(b => {
          if (b.id === movingBuildingId) return null;

          const stats = BUILDING_STATS[b.type];
          if (!stats) return null; // unknown type (stale save being migrated)
          const cx = b.position.x - GRID_SIZE / 2 + stats.width / 2;
          const cz = b.position.z - GRID_SIZE / 2 + stats.height / 2;
          const isSelected = b.id === selectedBuildingId;
          const isWall = b.type === BuildingType.WALL;
          const isSelectedWall = isWall && selectedWallIds.includes(b.id);

          let fillPercentage = 0;
          let amountToCollect = 0;

          if (!b.isUpgrading) {
            if (b.type === BuildingType.GOLD_MINE || b.type === BuildingType.ELIXIR_COLLECTOR) {
              amountToCollect = Math.floor(b.storedAmount || 0);
              const levelStats = stats.levels[b.level - 1];
              fillPercentage = Math.min(1, amountToCollect / (levelStats?.capacity || 1));
            } else if (b.type === BuildingType.GOLD_STORAGE) {
              fillPercentage = Math.min(1, gold / (maxGold || 1));
            } else if (b.type === BuildingType.ELIXIR_STORAGE) {
              fillPercentage = Math.min(1, elixir / (maxElixir || 1));
            }
          }

          const wallMask = isWall ? computeWallMask(b.position.x, b.position.z, buildings) : 0;

          return (
            <group
              key={b.id}
              position={[cx, 0, cz]}
              onPointerDown={(e) => {
                // During place/move, let event bubble to terrain handler
                if (placingBuilding || movingBuildingId) return;
                e.stopPropagation();

                if (isWall) {
                  // Long-press to move wall (works in any mode)
                  holdTimerRef.current = setTimeout(() => {
                    setMovingBuildingId(b.id);
                    // Only clear if the wall wasn't already part of the selection
                    if (!selectedWallIds.includes(b.id)) {
                      setSelectedWallIds([b.id]);
                    }
                    setSelectedBuildingId(null);
                  }, 400);
                  return;
                }

                holdTimerRef.current = setTimeout(() => {
                  setMovingBuildingId(b.id);
                  setSelectedBuildingId(null);
                }, 400);
              }}
              onPointerUp={(e) => {
                if (placingBuilding || movingBuildingId) return;
                e.stopPropagation();

                if (isWall) {
                  if (holdTimerRef.current) {
                    clearTimeout(holdTimerRef.current);
                    holdTimerRef.current = null;
                    // Short tap: toggle batch selection
                    const alreadySelected = selectedWallIds.includes(b.id);
                    setSelectedWallIds(
                      alreadySelected
                        ? selectedWallIds.filter(id => id !== b.id)
                        : [...selectedWallIds, b.id]
                    );
                  }
                  return;
                }

                if (holdTimerRef.current) {
                  clearTimeout(holdTimerRef.current);
                  holdTimerRef.current = null;
                }

                if (!movingBuildingId && !placingBuilding) {
                  setSelectedBuildingId(b.id);
                  if (selectedWallIds.length > 0) setSelectedWallIds([]);

                  if (amountToCollect > 0) {
                    addParticle(cx, cz, b.type === BuildingType.GOLD_MINE ? 'gold' : 'elixir');
                    // Floating text — project 3D pos to rough screen center (canvas fills viewport)
                    const screenX = window.innerWidth / 2 + (cx) * 12 + Math.random() * 20 - 10;
                    const screenY = window.innerHeight / 2 + (cz) * 6 - 60;
                    const isGold = b.type === BuildingType.GOLD_MINE;
                    spawnFloat(`+${Math.floor(amountToCollect).toLocaleString()}`, screenX, screenY, isGold ? '#fbbf24' : '#d946ef', 'lg');
                  }

                  collectResources(b.id);
                  onBuildingClick(b.id, b.type);
                }
              }}
            >
              {/* Selection highlight (non-wall) */}
              {isSelected && !isWall && (
                <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[stats.width + 0.2, stats.height + 0.2]} />
                  <meshBasicMaterial color="#ffffff" transparent opacity={0.5} />
                </mesh>
              )}

              <Building3D
                type={b.type}
                level={b.level}
                isUpgrading={b.isUpgrading}
                fillPercentage={fillPercentage}
                amountToCollect={amountToCollect}
                wallNeighborMask={wallMask}
                isSelectedWall={isSelectedWall}
              />

              {/* Upgrade progress bar */}
              {b.isUpgrading && b.upgradeEndTime && (
                <group position={[0, 2, 0]}>
                  <mesh position={[0, 0, 0]}>
                    <boxGeometry args={[2, 0.2, 0.1]} />
                    <meshBasicMaterial color="#1e293b" />
                  </mesh>
                  <mesh position={[-1 + Math.max(0, Math.min(1, 1 - ((b.upgradeEndTime - Date.now()) / (stats.levels[b.level - 1]?.upgradeTime * 1000 || 1)))), 0, 0.06]}>
                    <boxGeometry args={[2 * Math.max(0, Math.min(1, 1 - ((b.upgradeEndTime - Date.now()) / (stats.levels[b.level - 1]?.upgradeTime * 1000 || 1)))), 0.15, 0.05]} />
                    <meshBasicMaterial color="#fbbf24" />
                  </mesh>
                </group>
              )}
            </group>
          );
        })}

        {/* Placement / move preview */}
        {(placingBuilding || movingBuildingId) && hoverPos && (
          <group>
            {(() => {
              const movingBuilding = movingBuildingId ? buildings.find(b => b.id === movingBuildingId) : null;
              const isWall = movingBuilding?.type === BuildingType.WALL;
              const batchMoving = movingBuildingId && isWall && selectedWallIds.includes(movingBuildingId);

              if (batchMoving && movingBuilding) {
                const dx = hoverPos.x - movingBuilding.position.x;
                const dz = hoverPos.y - movingBuilding.position.z;
                return selectedWallIds.map(id => {
                  const wall = buildings.find(b => b.id === id);
                  if (!wall) return null;
                  const stats = BUILDING_STATS[wall.type];
                  const previewX = wall.position.x + dx - GRID_SIZE / 2 + stats.width / 2;
                  const previewZ = wall.position.z + dz - GRID_SIZE / 2 + stats.height / 2;
                  return (
                    <group key={`preview-${id}`} position={[previewX, 0, previewZ]}>
                      <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                        <planeGeometry args={[stats.width, stats.height]} />
                        <meshBasicMaterial color={isValidPlacement ? "#ffffff" : "#ff0000"} transparent opacity={0.5} />
                      </mesh>
                      <group scale={[0.9, 0.9, 0.9]}>
                        <Building3D type={wall.type} level={wall.level} isUpgrading={false} fillPercentage={0} />
                      </group>
                    </group>
                  );
                });
              } else {
                const stats = BUILDING_STATS[activeBuildingType!];
                return (
                  <group
                    position={[
                      hoverPos.x - GRID_SIZE / 2 + stats.width / 2,
                      0,
                      hoverPos.y - GRID_SIZE / 2 + stats.height / 2,
                    ]}
                  >
                    <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                      <planeGeometry args={[stats.width, stats.height]} />
                      <meshBasicMaterial color={isValidPlacement ? "#ffffff" : "#ff0000"} transparent opacity={0.5} />
                    </mesh>
                    <group scale={[0.9, 0.9, 0.9]}>
                      <Building3D
                        type={activeBuildingType!}
                        level={movingBuildingId ? buildings.find(b => b.id === movingBuildingId)!.level : 1}
                        isUpgrading={false}
                        fillPercentage={0}
                      />
                    </group>
                  </group>
                );
              }
            })()}
          </group>
        )}

        <Particles3D particles={particles} />
      </Canvas>
      <FloatingTextLayer entries={floatEntries} />
    </div>
  );
}
