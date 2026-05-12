import React, { useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { BuildingType, TroopType } from '../../types';
import * as THREE from 'three';

interface Building3DProps {
  type: BuildingType;
  level: number;
  isUpgrading?: boolean;
  fillPercentage?: number;
  amountToCollect?: number;
  wallNeighborMask?: number; // bitmask: N=1 E=2 S=4 W=8
  isSelectedWall?: boolean;
}


// ── Archer Component for Tower ────────────────────────────────────────────────
function MiniArcher({ position = [0, 0, 0], scale = 0.5 }: { position?: [number, number, number], scale?: number }) {
  return (
    <group position={position} scale={scale}>
      {/* Body/Tunic */}
      <mesh position={[0, 0.4, 0]} castShadow>
        <boxGeometry args={[0.4, 0.4, 0.3]} />
        <meshStandardMaterial color="#166534" />
      </mesh>
      {/* Legs */}
      <mesh position={[-0.1, 0.12, 0]} castShadow>
        <boxGeometry args={[0.12, 0.25, 0.12]} />
        <meshStandardMaterial color="#166534" />
      </mesh>
      <mesh position={[0.1, 0.12, 0]} castShadow>
        <boxGeometry args={[0.12, 0.25, 0.12]} />
        <meshStandardMaterial color="#166534" />
      </mesh>
      {/* Head */}
      <group position={[0, 0.7, 0]}>
        <mesh castShadow><sphereGeometry args={[0.19, 10, 10]} /><meshStandardMaterial color="#fcd9a0" /></mesh>
        {/* Hood */}
        <mesh position={[0, 0.1, -0.04]}><sphereGeometry args={[0.21, 8, 8]} /><meshStandardMaterial color="#166534" /></mesh>
        {/* Eyes */}
        <mesh position={[-0.06, 0, 0.15]}><sphereGeometry args={[0.035, 6, 6]} /><meshBasicMaterial color="#1e293b" /></mesh>
        <mesh position={[0.06, 0, 0.15]}><sphereGeometry args={[0.035, 6, 6]} /><meshBasicMaterial color="#1e293b" /></mesh>
      </group>
      {/* Bow */}
      <group position={[0.28, 0.45, 0]} rotation={[0, -Math.PI/4, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.22, 0.025, 5, 14, Math.PI]} />
          <meshStandardMaterial color="#92400e" roughness={0.9} />
        </mesh>
        <mesh><cylinderGeometry args={[0.01, 0.01, 0.44, 4]} /><meshBasicMaterial color="#d4d4d4" /></mesh>
      </group>
    </group>
  );
}

export function Building3D({ type, level, isUpgrading, fillPercentage = 0, amountToCollect = 0, wallNeighborMask = 0, isSelectedWall = false }: Building3DProps) {
  const group = useRef<THREE.Group>(null);
  const wheelRef = useRef<THREE.Mesh>(null);
  const liquidRef = useRef<THREE.Mesh>(null);
  const bannerRef = useRef<THREE.Mesh>(null);
  const cartRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (isUpgrading) return; // Don't animate normal parts if upgrading

    if (type === BuildingType.GOLD_MINE) {
      if (wheelRef.current) wheelRef.current.rotation.x += delta * 2;
      if (cartRef.current) {
        // Move bucket up and down along Y axis (into the pit)
        cartRef.current.position.y = 0.5 + Math.sin(state.clock.elapsedTime * 2) * 0.4;
      }
    }
    if (type === BuildingType.ELIXIR_COLLECTOR && liquidRef.current) {
      // Liquid wave effect
      liquidRef.current.scale.y = Math.max(0.1, fillPercentage) + Math.sin(state.clock.elapsedTime * 2) * 0.02;
    }
    if (type === BuildingType.TOWN_HALL && bannerRef.current) {
      // Simple flag wave
      bannerRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 3) * 0.2;
    }
  });

  let meshContent = null;
  if (isUpgrading) {
    meshContent = (
      <group position={[0, 0.5, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.8, 1, 1.8]} />
          <meshStandardMaterial color="#8B4513" wireframe />
        </mesh>
        <mesh position={[0, 1, 0]}>
          <boxGeometry args={[0.2, 0.2, 0.2]} />
          <meshStandardMaterial color="#ff0000" emissive="#ff0000" emissiveIntensity={2} />
        </mesh>
      </group>
    );
  } else {
    switch (type) {
      case BuildingType.TOWN_HALL: {
        // Each level is a distinct, grander building
        // Lv1: small wood hut  Lv2: stone hall  Lv3: fortified castle  Lv4: grand citadel  Lv5: golden palace
        const thBodyColor   = level >= 5 ? '#b8860b' : level >= 4 ? '#475569' : level >= 3 ? '#64748b' : level >= 2 ? '#a8a29e' : '#92400e';
        const thRoofColor   = level >= 5 ? '#fbbf24' : level >= 4 ? '#7c3aed' : level >= 3 ? '#1e40af' : level >= 2 ? '#dc2626' : '#fb923c';
        const thTrimColor   = level >= 5 ? '#ca8a04' : level >= 4 ? '#6d28d9' : level >= 3 ? '#1d4ed8' : '#451a03';
        const thBodyW       = 1.8 + level * 0.5;  // grows each level: 2.3→4.3
        const thBodyH       = 0.8 + level * 0.3;
        const thTowerH      = 1.0 + level * 0.5;
        const towerR        = 0.35 + level * 0.04;
        const roofH         = 1.2 + level * 0.35;
        const poleY         = thBodyH + thTowerH + roofH * 0.8;

        meshContent = (
          <group>
            {/* Stone base platform */}
            <mesh position={[0, 0.15, 0]} receiveShadow>
              <boxGeometry args={[thBodyW + 0.8, 0.3, thBodyW + 0.8]} />
              <meshStandardMaterial color={level >= 4 ? '#1e293b' : '#57534e'} roughness={0.9} />
            </mesh>

            {/* Main body */}
            <mesh position={[0, thBodyH / 2 + 0.3, 0]} castShadow receiveShadow>
              <boxGeometry args={[thBodyW, thBodyH, thBodyW]} />
              <meshStandardMaterial color={thBodyColor} roughness={level >= 4 ? 0.4 : 1} metalness={level >= 4 ? 0.3 : 0} />
            </mesh>

            {/* Trim band */}
            <mesh position={[0, thBodyH + 0.3, 0]} castShadow>
              <boxGeometry args={[thBodyW + 0.4, 0.25, thBodyW + 0.4]} />
              <meshStandardMaterial color={thTrimColor} roughness={0.8} />
            </mesh>

            {/* Tower / upper section */}
            <mesh position={[0, thBodyH + 0.3 + thTowerH / 2, 0]} castShadow>
              <boxGeometry args={[thBodyW - 0.5, thTowerH, thBodyW - 0.5]} />
              <meshStandardMaterial color={thBodyColor} roughness={level >= 4 ? 0.3 : 0.9} metalness={level >= 4 ? 0.4 : 0} />
            </mesh>

            {/* Roof */}
            <mesh position={[0, thBodyH + 0.3 + thTowerH + roofH * 0.45, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[thBodyW * 0.72, roofH, 4]} />
              <meshStandardMaterial color={thRoofColor} roughness={0.7} metalness={level >= 5 ? 0.6 : 0} />
            </mesh>

            {/* Corner towers for level 3+ */}
            {level >= 3 && [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([tx, tz], i) => (
              <group key={i} position={[tx * (thBodyW / 2 + 0.1), 0, tz * (thBodyW / 2 + 0.1)]}>
                <mesh position={[0, (thBodyH + 0.55) / 2, 0]} castShadow>
                  <cylinderGeometry args={[towerR, towerR + 0.05, thBodyH + 0.55, 8]} />
                  <meshStandardMaterial color={thBodyColor} roughness={0.8} />
                </mesh>
                <mesh position={[0, thBodyH + 0.55 + 0.35, 0]} castShadow>
                  <coneGeometry args={[towerR + 0.1, 0.7, 8]} />
                  <meshStandardMaterial color={thRoofColor} roughness={0.7} />
                </mesh>
              </group>
            ))}

            {/* Gold trim rings for level 4+ */}
            {level >= 4 && (
              <>
                <mesh position={[0, thBodyH + 0.3 + thTowerH * 0.33, 0]}>
                  <boxGeometry args={[thBodyW - 0.48, 0.1, thBodyW - 0.48]} />
                  <meshStandardMaterial color="#ca8a04" metalness={1} roughness={0.1} />
                </mesh>
                <mesh position={[0, thBodyH + 0.3 + thTowerH * 0.66, 0]}>
                  <boxGeometry args={[thBodyW - 0.48, 0.1, thBodyW - 0.48]} />
                  <meshStandardMaterial color="#ca8a04" metalness={1} roughness={0.1} />
                </mesh>
              </>
            )}

            {/* Emissive gem / orb at apex for level 5 */}
            {level >= 5 && (
              <mesh position={[0, poleY + 0.5, 0]}>
                <sphereGeometry args={[0.25, 12, 12]} />
                <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={3} />
              </mesh>
            )}

            {/* Door */}
            <mesh position={[0, 0.7 + 0.3, (thBodyW / 2) + 0.02]} castShadow>
              <boxGeometry args={[0.6 + level * 0.1, 0.8 + level * 0.1, 0.1]} />
              <meshStandardMaterial color="#78350f" roughness={1} />
            </mesh>

            {/* Flag pole */}
            <group position={[0, poleY, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.05, 0.05, 1.2, 6]} />
                <meshStandardMaterial color={level >= 4 ? '#ca8a04' : '#451a03'} metalness={level >= 4 ? 0.8 : 0} />
              </mesh>
              <mesh ref={bannerRef} position={[0.35, 0.4, 0]}>
                <planeGeometry args={[0.7 + level * 0.1, 0.45 + level * 0.05]} />
                <meshStandardMaterial color={thRoofColor} side={THREE.DoubleSide} />
              </mesh>
            </group>
          </group>
        );
        break;
      }
      case BuildingType.GOLD_MINE:
        meshContent = (
          <group>
            {/* Rocky Pit Mound - Changes from stone to metal at higher levels */}
            <mesh position={[0, 0.15, 0]} receiveShadow>
              <cylinderGeometry args={[1.4, 1.6, 0.3, 12]} />
              <meshStandardMaterial color={level >= 5 ? "#1e293b" : "#57534e"} metalness={level >= 5 ? 0.8 : 0} />
            </mesh>
            {/* Dark Hole */}
            <mesh position={[0, 0.31, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[1.0, 16]} />
              <meshBasicMaterial color="#0c0a09" />
            </mesh>
            {/* Sparkly Gold */}
            <group position={[0, 0.32, 0]}>
              {[...Array(level >= 4 ? 12 : 8)].map((_, i) => (
                <mesh key={i} position={[Math.cos(i) * 0.5, 0, Math.sin(i) * 0.5]}>
                  <sphereGeometry args={[0.08, 4, 4]} />
                  <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={1} />
                </mesh>
              ))}
            </group>
            {/* Main Frame - Wood upgrades to Gold-trimmed wood */}
            <group>
              <mesh position={[-1.1, 1.2, 0]} castShadow>
                <boxGeometry args={[0.3, 2.4, 0.3]} />
                <meshStandardMaterial color={level >= 4 ? "#78350f" : "#451a03"} />
              </mesh>
              <mesh position={[1.1, 1.2, 0]} castShadow>
                <boxGeometry args={[0.3, 2.4, 0.3]} />
                <meshStandardMaterial color={level >= 4 ? "#78350f" : "#451a03"} />
              </mesh>
              <mesh position={[0, 2.4, 0]} castShadow>
                <boxGeometry args={[2.5, 0.3, 0.3]} />
                <meshStandardMaterial color={level >= 4 ? "#78350f" : "#451a03"} />
              </mesh>

              {/* Gold accents for high level */}
              {level >= 6 && (
                <group>
                  <mesh position={[0, 2.4, 0]}>
                    <boxGeometry args={[2.6, 0.1, 0.35]} />
                    <meshStandardMaterial color="#ca8a04" metalness={1} />
                  </mesh>
                  <mesh position={[-1.1, 1.2, 0.16]}>
                    <boxGeometry args={[0.35, 2.4, 0.05]} />
                    <meshStandardMaterial color="#ca8a04" metalness={1} />
                  </mesh>
                  <mesh position={[1.1, 1.2, 0.16]}>
                    <boxGeometry args={[0.35, 2.4, 0.05]} />
                    <meshStandardMaterial color="#ca8a04" metalness={1} />
                  </mesh>
                </group>
              )}
            </group>

            {/* Animated Bucket - Becomes Golden at high levels */}
            <group ref={cartRef} position={[0, 0.6, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.4, 0.3, 0.6, 6]} />
                <meshStandardMaterial color={level >= 7 ? "#ca8a04" : "#78716c"} metalness={level >= 7 ? 0.8 : 0.2} />
              </mesh>
              <mesh position={[0, 0.3, 0]}>
                <sphereGeometry args={[0.35, 6, 6]} />
                <meshStandardMaterial color="#fbbf24" metalness={0.5} />
              </mesh>
            </group>
          </group>
        );
        break;
      case BuildingType.ELIXIR_COLLECTOR:
        meshContent = (
          <group>
            {/* Octagonal/Square Base Plate */}
            <mesh position={[0, 0.1, 0]} receiveShadow>
              <cylinderGeometry args={[level >= 3 ? 1.4 : 1.1, level >= 3 ? 1.6 : 1.3, 0.2, 8]} />
              <meshStandardMaterial color={level >= 3 ? "#4b5563" : "#57534e"} />
            </mesh>

            {/* Sub-base / Support Ring */}
            <mesh position={[0, 0.25, 0]}>
              <cylinderGeometry args={[0.9, 1.0, 0.15, 8]} />
              <meshStandardMaterial color={level >= 5 ? "#ca8a04" : "#451a03"} />
            </mesh>

            {/* Main Glass Vessel */}
            <group position={[0, 1.2, 0]}>
              {/* The Glass Cylinder */}
              <mesh castShadow>
                <cylinderGeometry args={[0.7, 0.8, level >= 3 ? 1.8 : 1.4, 16]} />
                <meshPhysicalMaterial
                  color="#ffffff"
                  transmission={0.9}
                  opacity={1}
                  roughness={0.1}
                  ior={1.5}
                  thickness={0.2}
                />
              </mesh>

              {/* Liquid inside */}
              <mesh ref={liquidRef} position={[0, -0.6, 0]} scale={[0.92, fillPercentage * (level >= 3 ? 1.6 : 1.2), 0.92]}>
                <cylinderGeometry args={[0.7, 0.8, 1, 16]} />
                <meshStandardMaterial color="#d946ef" emissive="#d946ef" emissiveIntensity={0.5} />
              </mesh>

              {/* Support Rings (Top and Bottom of glass) */}
              <mesh position={[0, level >= 3 ? 0.9 : 0.7, 0]}>
                <cylinderGeometry args={[0.75, 0.75, 0.2, 16]} />
                <meshStandardMaterial color={level >= 4 ? "#ca8a04" : "#451a03"} metalness={level >= 4 ? 0.8 : 0} />
              </mesh>
              <mesh position={[0, level >= 3 ? -0.9 : -0.7, 0]}>
                <cylinderGeometry args={[0.85, 0.85, 0.2, 16]} />
                <meshStandardMaterial color={level >= 4 ? "#ca8a04" : "#451a03"} metalness={level >= 4 ? 0.8 : 0} />
              </mesh>
            </group>

            {/* Arched Pipes */}
            <group>
              {/* Main Pipe */}
              <mesh position={[0.8, 1.2, 0]} rotation={[0, 0, 0]}>
                <boxGeometry args={[0.2, 2.0, 0.2]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.8} />
              </mesh>
              {/* Connection at top */}
              <mesh position={[0.4, 2.1, 0]}>
                <boxGeometry args={[0.8, 0.2, 0.2]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.8} />
              </mesh>

              {/* Extra pipes for higher levels */}
              {level >= 4 && (
                <group position={[-0.8, 0, 0]}>
                  <mesh position={[0, 1.2, 0.3]}>
                    <cylinderGeometry args={[0.1, 0.1, 2, 8]} />
                    <meshStandardMaterial color="#94a3b8" metalness={0.8} />
                  </mesh>
                  <mesh position={[0, 1.2, -0.3]}>
                    <cylinderGeometry args={[0.1, 0.1, 2, 8]} />
                    <meshStandardMaterial color="#94a3b8" metalness={0.8} />
                  </mesh>
                </group>
              )}
            </group>

            {/* Valve Wheel */}
            {level >= 2 && (
              <group position={[1.1, 0.8, 0]} rotation={[0, 0, Math.PI / 2]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.3, 0.3, 0.1, 8]} />
                  <meshStandardMaterial color="#991b1b" />
                </mesh>
                <mesh>
                  <boxGeometry args={[0.05, 0.6, 0.05]} />
                  <meshStandardMaterial color="#451a03" />
                </mesh>
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <boxGeometry args={[0.05, 0.6, 0.05]} />
                  <meshStandardMaterial color="#451a03" />
                </mesh>
              </group>
            )}

            {/* Gold details for high level */}
            {level >= 6 && (
              <group>
                <mesh position={[0.4, 0.25, 1.1]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.2, 0.05, 8, 16]} />
                  <meshStandardMaterial color="#ca8a04" metalness={1} />
                </mesh>
                <mesh position={[-0.4, 0.25, 1.1]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.2, 0.05, 8, 16]} />
                  <meshStandardMaterial color="#ca8a04" metalness={1} />
                </mesh>
              </group>
            )}
          </group>
        );
        break;
      case BuildingType.BARRACKS:
        meshContent = (
          <group>
            {/* Wood Body */}
            <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.2, 1.2, 2.2]} />
              <meshStandardMaterial color="#451a03" roughness={1} />
            </mesh>
            {/* Oversized Red Thatched Roof */}
            <mesh position={[0, 2.0, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[1.8, 1.6, 4]} />
              <meshStandardMaterial color="#ef4444" roughness={1} />
            </mesh>
            {/* Crossed Swords Decoration */}
            <group position={[0, 1.5, 1.2]}>
              <mesh rotation={[0, 0, Math.PI / 4]} castShadow>
                <boxGeometry args={[0.1, 1.2, 0.1]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.5} />
              </mesh>
              <mesh rotation={[0, 0, -Math.PI / 4]} castShadow>
                <boxGeometry args={[0.1, 1.2, 0.1]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.5} />
              </mesh>
            </group>
          </group>
        );
        break;
      case BuildingType.ARMY_CAMP:
        meshContent = (
          <group>
            {/* Stone Circle Base */}
            <mesh position={[0, 0.1, 0]} receiveShadow>
              <cylinderGeometry args={[1.6, 1.8, 0.2, 16]} />
              <meshStandardMaterial color="#57534e" roughness={1} />
            </mesh>
            {/* Fire pit with hot coals */}
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.6, 0.7, 0.2, 8]} />
              <meshStandardMaterial color="#1c1917" />
            </mesh>
            {/* Stylized Cartoon Fire */}
            <group position={[0, 0.6, 0]}>
              <mesh castShadow>
                <coneGeometry args={[0.4, 0.8, 8]} />
                <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2} />
              </mesh>
              <mesh position={[0, -0.1, 0]} scale={[1.2, 0.8, 1.2]}>
                <coneGeometry args={[0.3, 0.6, 8]} />
                <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1} />
              </mesh>
            </group>
            {/* Soldiers Training around fire */}
            {[0, 1, 2].map((i) => {
              const angle = (i * Math.PI * 2) / 3;
              const radius = 1.1;
              return (
                <group key={i} position={[Math.cos(angle) * radius, 0.1, Math.sin(angle) * radius]} rotation={[0, -angle + Math.PI / 2, 0]}>
                  <mesh position={[0, 0.2, 0]} castShadow>
                    <boxGeometry args={[0.4, 0.4, 0.3]} />
                    <meshStandardMaterial color="#92400e" />
                  </mesh>
                  <mesh position={[0, 0.5, 0]} castShadow>
                    <boxGeometry args={[0.3, 0.3, 0.3]} />
                    <meshStandardMaterial color="#fecaca" />
                  </mesh>
                  <mesh position={[0.2, 0.4, 0.1]} rotation={[Math.PI / 4, 0, 0]} castShadow>
                    <boxGeometry args={[0.08, 0.6, 0.02]} />
                    <meshStandardMaterial color="#cbd5e1" metalness={0.5} />
                  </mesh>
                </group>
              );
            })}
          </group>
        );
        break;
      case BuildingType.CANNON:
        meshContent = (
          <group>
            {/* Chunky Stone/Iron Base */}
            <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.6, 0.8, 1.6]} />
              <meshStandardMaterial color="#475569" roughness={0.5} metalness={0.5} />
            </mesh>
            {/* Heavy Iron Barrel */}
            <group position={[0, 1.0, 0]} rotation={[Math.PI / 6, 0, 0]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.4, 0.6, 1.8, 12]} />
                <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.2} />
              </mesh>
              {/* Barrel Opening */}
              <mesh position={[0, 0.91, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.35, 12]} />
                <meshBasicMaterial color="#000000" />
              </mesh>
            </group>
          </group>
        );
        break;
      case BuildingType.ARCHER_TOWER: {
        const towerH = 2.4 + level * 0.2;
        const towerW = 1.6;
        const woodColor = level >= 4 ? "#451a03" : "#78350f";
        const stoneColor = level >= 3 ? "#475569" : "#94a3b8";

        meshContent = (
          <group>
            {/* Stone Base */}
            <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
              <boxGeometry args={[towerW, 0.6, towerW]} />
              <meshStandardMaterial color={stoneColor} roughness={0.8} />
            </mesh>
            {/* Main Tower Body */}
            <mesh position={[0, towerH / 2, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[towerW * 0.4, towerW * 0.45, towerH, 8]} />
              <meshStandardMaterial color={woodColor} roughness={0.9} />
            </mesh>
            {/* Top Platform */}
            <group position={[0, towerH, 0]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[towerW * 1.1, 0.2, towerW * 1.1]} />
                <meshStandardMaterial color={woodColor} />
              </mesh>
              {/* Crenellations */}
              {[-1, 1].map(x => [-1, 1].map(z => (
                <mesh key={`${x}-${z}`} position={[x * towerW * 0.45, 0.25, z * towerW * 0.45]} castShadow>
                  <boxGeometry args={[0.3, 0.3, 0.3]} />
                  <meshStandardMaterial color={woodColor} />
                </mesh>
              )))}
              {/* The Archer! */}
              <MiniArcher position={[0, 0.1, 0]} scale={1.2} />
              {/* Additional archer at level 4+ */}
              {level >= 4 && <MiniArcher position={[0.3, 0.1, 0.3]} scale={1.0} />}
            </group>
            {/* Ladder */}
            <group position={[0, towerH / 2, towerW * 0.42]}>
              {[...Array(Math.floor(towerH * 2))].map((_, i) => (
                <mesh key={i} position={[0, -towerH / 2 + i * 0.45, 0]}>
                  <boxGeometry args={[0.4, 0.05, 0.05]} />
                  <meshStandardMaterial color="#451a03" />
                </mesh>
              ))}
            </group>
          </group>
        );
        break;
      }
      case BuildingType.BUILDER_HUT:
        meshContent = (
          <group>
            {/* Simple Wooden Hut */}
            <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.6, 0.8, 1.6]} />
              <meshStandardMaterial color="#78350f" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.0, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[1.4, 0.8, 4]} />
              <meshStandardMaterial color="#451a03" roughness={1} />
            </mesh>
            <mesh position={[0, 0.3, 0.81]} castShadow>
              <boxGeometry args={[0.5, 0.6, 0.05]} />
              <meshStandardMaterial color="#292524" />
            </mesh>
          </group>
        );
        break;
      case BuildingType.GOLD_STORAGE: {
        const stepFill = Math.ceil(fillPercentage * 5) / 5; // 5-step quantization
        meshContent = (
          <group>
            {/* Heavy Stone/Metal Base */}
            <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.2, 0.4, 2.2]} />
              <meshStandardMaterial color="#475569" roughness={0.8} />
            </mesh>
            {/* Corner Posts (Metal) */}
            {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], i) => (
              <mesh key={i} position={[x * 0.9, 0.7, z * 0.9]} castShadow>
                <boxGeometry args={[0.3, 1.2, 0.3]} />
                <meshStandardMaterial color="#334155" metalness={0.7} />
              </mesh>
            ))}
            {/* Wooden Walls (Open Top) */}
            <group position={[0, 0.7, 0]}>
              <mesh position={[0, 0, 1.0]} castShadow>
                <boxGeometry args={[1.8, 1.0, 0.1]} />
                <meshStandardMaterial color="#78350f" roughness={0.9} />
              </mesh>
              <mesh position={[0, 0, -1.0]} castShadow>
                <boxGeometry args={[1.8, 1.0, 0.1]} />
                <meshStandardMaterial color="#78350f" roughness={0.9} />
              </mesh>
              <mesh position={[1.0, 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
                <boxGeometry args={[1.8, 1.0, 0.1]} />
                <meshStandardMaterial color="#78350f" roughness={0.9} />
              </mesh>
              <mesh position={[-1.0, 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
                <boxGeometry args={[1.8, 1.0, 0.1]} />
                <meshStandardMaterial color="#78350f" roughness={0.9} />
              </mesh>
            </group>
            {/* Gold Coins Inside - Growing Pile */}
            {stepFill > 0 && (
              <group position={[0, 0.4, 0]}>
                {/* Main Bulk */}
                <mesh position={[0, stepFill * 0.5, 0]}>
                  <boxGeometry args={[1.7, stepFill * 1.0, 1.7]} />
                  <meshStandardMaterial color="#fbbf24" metalness={0.6} roughness={0.4} />
                </mesh>
                {/* Top Bumpy Layer (Coins) */}
                <mesh position={[0, stepFill * 1.0, 0]}>
                  <cylinderGeometry args={[0.8, 0.85, 0.1, 8]} />
                  <meshStandardMaterial color="#fcd34d" metalness={0.8} />
                </mesh>
                {[...Array(5)].map((_, i) => (
                  <mesh key={i} position={[Math.cos(i) * 0.4, stepFill * 1.0 + 0.05, Math.sin(i) * 0.4]}>
                    <sphereGeometry args={[0.15, 6, 6]} />
                    <meshStandardMaterial color="#fbbf24" metalness={0.9} />
                  </mesh>
                ))}
              </group>
            )}
            {/* Metal Bands around wood */}
            <mesh position={[0, 0.9, 0]}>
              <boxGeometry args={[2.05, 0.1, 2.05]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} />
            </mesh>
          </group>
        );
        break;
      }
      case BuildingType.ELIXIR_STORAGE: {
        const stepFill = Math.ceil(fillPercentage * 5) / 5;
        const sphereRadius = level >= 5 ? 1.3 : level >= 3 ? 1.2 : 1.1;
        const baseRadius = level >= 5 ? 1.5 : level >= 3 ? 1.3 : 1.2;
        const capColor = level >= 4 ? "#ca8a04" : "#94a3b8";
        const sphereCenterY = 1.2;
        // Clip plane: only render liquid below this world-Y. At 0% fill → bottom of sphere. At 100% → top.
        const clipY = sphereCenterY - sphereRadius + stepFill * 2 * sphereRadius;
        const liquidClipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), clipY);
        meshContent = (
          <group>
            {/* Stone Base */}
            <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[baseRadius, baseRadius + 0.2, 0.6, 8]} />
              <meshStandardMaterial color={level >= 5 ? "#1e293b" : "#475569"} roughness={0.8} />
            </mesh>
            {/* Metal Band */}
            <mesh position={[0, 0.6, 0]}>
              <cylinderGeometry args={[baseRadius + 0.05, baseRadius + 0.05, 0.1, 8]} />
              <meshStandardMaterial color={capColor} metalness={0.8} />
            </mesh>
            {/* Elixir Liquid Inside — full sphere, clipped from bottom up */}
            {stepFill > 0 && (
              <mesh position={[0, sphereCenterY, 0]}>
                <sphereGeometry args={[sphereRadius * 0.95, 16, 16]} />
                <meshStandardMaterial
                  color="#d946ef"
                  emissive="#a500be"
                  emissiveIntensity={level >= 5 ? 0.8 : 0.5}
                  clippingPlanes={[liquidClipPlane]}
                  clipShadows
                />
              </mesh>
            )}
            {/* Glass Sphere — rendered after liquid so it draws on top */}
            <mesh position={[0, sphereCenterY, 0]} castShadow receiveShadow>
              <sphereGeometry args={[sphereRadius, 16, 16]} />
              <meshPhysicalMaterial color="#e8d0ff" transmission={0.6} opacity={0.45} roughness={0.15} ior={1.4} transparent />
            </mesh>
            {/* Equatorial ring at level 4+ */}
            {level >= 4 && (
              <mesh position={[0, sphereCenterY, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[sphereRadius + 0.06, 0.05, 8, 24]} />
                <meshStandardMaterial color="#ca8a04" metalness={1} />
              </mesh>
            )}
            {/* Diagonal rings at level 6+ */}
            {level >= 6 && (
              <group position={[0, sphereCenterY, 0]}>
                <mesh rotation={[0, 0, Math.PI / 3]}>
                  <torusGeometry args={[sphereRadius + 0.06, 0.04, 8, 24]} />
                  <meshStandardMaterial color="#ca8a04" metalness={1} />
                </mesh>
                <mesh rotation={[0, 0, -Math.PI / 3]}>
                  <torusGeometry args={[sphereRadius + 0.06, 0.04, 8, 24]} />
                  <meshStandardMaterial color="#ca8a04" metalness={1} />
                </mesh>
              </group>
            )}
            {/* Top Cap */}
            <mesh position={[0, sphereCenterY + sphereRadius + 0.1, 0]}>
              <cylinderGeometry args={[0.4, 0.5, 0.2, 8]} />
              <meshStandardMaterial color={capColor} metalness={0.8} />
            </mesh>
          </group>
        );
        break;
      }
      case BuildingType.WALL: {
        // Level-tiered colors: wood → stone → iron → gold-iron → magma
        const wallColors = ['#92400e', '#78716c', '#475569', '#ca8a04', '#dc2626'];
        const wallColor = wallColors[Math.min(level - 1, wallColors.length - 1)];
        const metalness = level >= 4 ? 0.8 : level >= 3 ? 0.3 : 0;
        const roughness = level >= 4 ? 0.2 : 0.9;
        const wallH = 0.5 + level * 0.1;
        const armLen = 0.4; // how far arm extends from center (tile is 1 unit)
        const armW = 0.22;
        const hasN = (wallNeighborMask & 1) !== 0;
        const hasE = (wallNeighborMask & 2) !== 0;
        const hasS = (wallNeighborMask & 4) !== 0;
        const hasW = (wallNeighborMask & 8) !== 0;
        const isolated = !hasN && !hasE && !hasS && !hasW;
        meshContent = (
          <group>
            {/* Emissive glow ring when selected */}
            {isSelectedWall && (
              <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[1.1, 1.1]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.35} />
              </mesh>
            )}
            {/* Core block — always present */}
            <mesh position={[0, wallH / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[isolated ? 0.7 : armW + 0.05, wallH, isolated ? 0.7 : armW + 0.05]} />
              <meshStandardMaterial color={wallColor} metalness={metalness} roughness={roughness} />
            </mesh>
            {/* Connection arms */}
            {hasN && (
              <mesh position={[0, wallH / 2, -(armLen / 2 + (armW + 0.05) / 2)]} castShadow>
                <boxGeometry args={[armW, wallH, armLen]} />
                <meshStandardMaterial color={wallColor} metalness={metalness} roughness={roughness} />
              </mesh>
            )}
            {hasS && (
              <mesh position={[0, wallH / 2, (armLen / 2 + (armW + 0.05) / 2)]} castShadow>
                <boxGeometry args={[armW, wallH, armLen]} />
                <meshStandardMaterial color={wallColor} metalness={metalness} roughness={roughness} />
              </mesh>
            )}
            {hasE && (
              <mesh position={[(armLen / 2 + (armW + 0.05) / 2), wallH / 2, 0]} castShadow>
                <boxGeometry args={[armLen, wallH, armW]} />
                <meshStandardMaterial color={wallColor} metalness={metalness} roughness={roughness} />
              </mesh>
            )}
            {hasW && (
              <mesh position={[-(armLen / 2 + (armW + 0.05) / 2), wallH / 2, 0]} castShadow>
                <boxGeometry args={[armLen, wallH, armW]} />
                <meshStandardMaterial color={wallColor} metalness={metalness} roughness={roughness} />
              </mesh>
            )}
            {/* Crenellations on top for level 3+ */}
            {level >= 3 && [[-0.2, 0], [0.2, 0], [0, -0.2], [0, 0.2]].map(([ex, ez], i) => (
              <mesh key={i} position={[ex, wallH + 0.1, ez]} castShadow>
                <boxGeometry args={[0.12, 0.2, 0.12]} />
                <meshStandardMaterial color={wallColor} metalness={metalness} roughness={roughness} />
              </mesh>
            ))}
            {/* Emissive glow trim for magma level 5 */}
            {level >= 5 && (
              <mesh position={[0, wallH * 0.6, 0]}>
                <boxGeometry args={[0.75, 0.08, 0.75]} />
                <meshStandardMaterial color="#ff4400" emissive="#ff4400" emissiveIntensity={2} />
              </mesh>
            )}
          </group>
        );
        break;
      }
      default:
        meshContent = (
          <mesh position={[0, 0.5, 0]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color="gray" />
          </mesh>
        );
    }
  }

  return (
    <group>
      {amountToCollect > 0 && fillPercentage >= 0.5 && !isUpgrading && (
        <Html position={[0, 2.5, 0]} center zIndexRange={[0, 0]} className="pointer-events-none">
          <div className="flex items-center justify-center animate-bounce">
            {type === BuildingType.GOLD_MINE ? (
              <div className="w-6 h-6 bg-yellow-400 border-2 border-white rounded-full shadow-[0_0_10px_rgba(250,204,21,0.8)]" />
            ) : (
              <div className="w-6 h-6 bg-fuchsia-400 border-2 border-white rounded-full shadow-[0_0_10px_rgba(232,121,249,0.8)]" />
            )}
          </div>
        </Html>
      )}
      {meshContent}
    </group>
  );
}

