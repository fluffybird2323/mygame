import React, { useRef, useMemo } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { BuildingType, TroopType } from '../../types';
import * as THREE from 'three';

function TeslaSparkArc({ yBottom, yTop, radius, angle = 0 }: { yBottom: number; yTop: number; radius: number; angle?: number }) {
  const matCore = useMemo(() => new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 }), []);
  const matGlow = useMemo(() => new THREE.LineBasicMaterial({ color: '#00ffff', transparent: true, opacity: 0.6 }), []);
  const geomCore = useMemo(() => new THREE.BufferGeometry(), []);
  const geomGlow1 = useMemo(() => new THREE.BufferGeometry(), []);
  const geomGlow2 = useMemo(() => new THREE.BufferGeometry(), []);
  const frameSkip = useRef(0);

  useFrame(() => {
    frameSkip.current = (frameSkip.current + 1) % 4;
    if (frameSkip.current !== 0) return;
    const segs = 12;
    const ptsCore: number[] = [];
    const ptsGlow1: number[] = [];
    const ptsGlow2: number[] = [];
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const outward = radius * 3.2; // bow arc outside tower body

    // Random base thickness for this frame to pulse
    const baseThickness = 0.08 + Math.random() * 0.15;

    for (let i = 0; i <= segs; i++) {
      const frac = i / segs;
      const y = yBottom + (yTop - yBottom) * frac;
      const bow = Math.sin(frac * Math.PI) * outward;
      const noiseX = (Math.random() - 0.5) * radius * 0.5;
      const noiseZ = (Math.random() - 0.5) * radius * 0.5;
      
      const cx = bow * cos + noiseX;
      const cz = bow * sin + noiseZ;
      
      ptsCore.push(cx, y, cz);

      // Varying thickness along the arc (thicker in the middle)
      const thickness = baseThickness * Math.sin(frac * Math.PI);
      
      ptsGlow1.push(cx + thickness, y, cz + thickness);
      ptsGlow2.push(cx - thickness, y, cz - thickness);
    }
    geomCore.setAttribute('position', new THREE.Float32BufferAttribute(ptsCore, 3));
    geomGlow1.setAttribute('position', new THREE.Float32BufferAttribute(ptsGlow1, 3));
    geomGlow2.setAttribute('position', new THREE.Float32BufferAttribute(ptsGlow2, 3));
    
    geomCore.attributes.position.needsUpdate = true;
    geomGlow1.attributes.position.needsUpdate = true;
    geomGlow2.attributes.position.needsUpdate = true;
    
    matCore.opacity = 0.8 + Math.random() * 0.2;
    matGlow.opacity = 0.4 + Math.random() * 0.5;
  });

  const lineCore = useMemo(() => new THREE.Line(geomCore, matCore), [geomCore, matCore]);
  const lineGlow1 = useMemo(() => new THREE.Line(geomGlow1, matGlow), [geomGlow1, matGlow]);
  const lineGlow2 = useMemo(() => new THREE.Line(geomGlow2, matGlow), [geomGlow2, matGlow]);
  
  return (
    <group>
      <primitive object={lineCore} />
      <primitive object={lineGlow1} />
      <primitive object={lineGlow2} />
    </group>
  );
}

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
      case BuildingType.CANNON: {
        const barrelColor = level >= 4 ? '#374151' : level >= 3 ? '#475569' : '#64748b';
        const glowColor = level >= 5 ? '#f97316' : level >= 4 ? '#a78bfa' : level >= 3 ? '#60a5fa' : '#6b7280';
        const glowIntensity = level >= 3 ? 1.5 : 0;
        const woodColor = level >= 3 ? '#451a03' : '#78350f';
        const ironTrim = level >= 4 ? '#1e293b' : '#334155';

        meshContent = (
          <group>
            {/* Wooden X-Base */}
            <mesh position={[0, 0.15, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.6, 0.25, 0.4]} />
              <meshStandardMaterial color={woodColor} roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.15, 0]} rotation={[0, -Math.PI / 4, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.6, 0.25, 0.4]} />
              <meshStandardMaterial color={woodColor} roughness={0.9} />
            </mesh>

            {/* Circular Turntable Platform */}
            <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.7, 0.75, 0.15, 16]} />
              <meshStandardMaterial color={woodColor} roughness={0.8} />
            </mesh>
            {/* Turntable Iron Rim */}
            <mesh position={[0, 0.32, 0]}>
              <cylinderGeometry args={[0.72, 0.72, 0.16, 16]} />
              <meshStandardMaterial color={ironTrim} metalness={0.6} roughness={0.4} />
            </mesh>

            {/* Turntable center pivot / stand */}
            <mesh position={[0, 0.45, 0]} castShadow>
              <cylinderGeometry args={[0.4, 0.5, 0.15, 12]} />
              <meshStandardMaterial color={woodColor} roughness={0.9} />
            </mesh>
            
            {/* Cannon mounts (cheeks) */}
            <mesh position={[-0.3, 0.65, 0]} castShadow>
              <boxGeometry args={[0.2, 0.5, 0.6]} />
              <meshStandardMaterial color={woodColor} roughness={0.9} />
            </mesh>
            <mesh position={[0.3, 0.65, 0]} castShadow>
              <boxGeometry args={[0.2, 0.5, 0.6]} />
              <meshStandardMaterial color={woodColor} roughness={0.9} />
            </mesh>

            {/* Cannon Barrel Assembly */}
            <group position={[0, 0.7, 0.1]} rotation={[-Math.PI / 8, 0, 0]}>
              {/* Main Barrel - Thick and tapered */}
              <mesh position={[0, 0, 0.2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.3, 0.45, 1.4, 16]} />
                <meshStandardMaterial color={barrelColor} metalness={0.7} roughness={0.3} />
              </mesh>
              
              {/* Breech (Back end) */}
              <mesh position={[0, 0, -0.5]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <sphereGeometry args={[0.45, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color={barrelColor} metalness={0.7} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0, -0.7]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.15, 0.15, 0.4, 8]} />
                <meshStandardMaterial color={barrelColor} metalness={0.7} roughness={0.3} />
              </mesh>
              
              {/* Muzzle Flare (Front end) */}
              <mesh position={[0, 0, 0.9]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.38, 0.3, 0.2, 16]} />
                <meshStandardMaterial color={barrelColor} metalness={0.7} roughness={0.3} />
              </mesh>
              {/* Muzzle Hole */}
              <mesh position={[0, 0, 1.01]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.22, 0.22, 0.05, 16]} />
                <meshBasicMaterial color="#050505" />
              </mesh>
              
              {/* Reinforcing Iron Bands */}
              <mesh position={[0, 0, -0.3]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.46, 0.46, 0.15, 16]} />
                <meshStandardMaterial color={ironTrim} metalness={0.8} roughness={0.4} />
              </mesh>
              <mesh position={[0, 0, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.38, 0.38, 0.15, 16]} />
                <meshStandardMaterial color={ironTrim} metalness={0.8} roughness={0.4} />
              </mesh>

              {/* Arcane rune glow for level 3+ */}
              {level >= 3 && (
                <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.42, 0.42, 0.1, 16]} />
                  <meshStandardMaterial color={glowColor} emissive={glowColor} emissiveIntensity={glowIntensity} transparent opacity={0.8} />
                </mesh>
              )}
            </group>
          </group>
        );
        break;
      }
      case BuildingType.ARCHER_TOWER: {
        const towerH = 0.9 + level * 0.25;
        const stoneColor = level >= 4 ? '#374151' : level >= 2 ? '#57534e' : '#78716c';
        const trimColor = level >= 5 ? '#fbbf24' : level >= 4 ? '#a3e635' : level >= 3 ? '#86efac' : '#d4d4d4';
        meshContent = (
          <group>
            {/* Cobblestone base */}
            <mesh position={[0, 0.15, 0]} receiveShadow castShadow>
              <cylinderGeometry args={[0.65, 0.8, 0.3, 8]} />
              <meshStandardMaterial color={level >= 3 ? '#374151' : '#57534e'} roughness={0.9} />
            </mesh>
            {/* Main tower shaft */}
            <mesh position={[0, towerH / 2 + 0.3, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.5, 0.58, towerH, 8]} />
              <meshStandardMaterial color={stoneColor} roughness={0.88} />
            </mesh>
            {/* Horizontal stone courses (detail lines) */}
            {Array.from({ length: Math.min(level + 1, 4) }).map((_, i) => (
              <mesh key={`course-${i}`} position={[0, 0.4 + (i + 1) * (towerH / (level + 2)), 0]}>
                <torusGeometry args={[0.52, 0.025, 5, 16]} />
                <meshStandardMaterial color={trimColor} roughness={0.7} />
              </mesh>
            ))}
            {/* Parapet / battlements ring */}
            <mesh position={[0, towerH + 0.3, 0]} castShadow>
              <cylinderGeometry args={[0.6, 0.55, 0.28, 8]} />
              <meshStandardMaterial color={stoneColor} roughness={0.85} />
            </mesh>
            {/* Merlons (crenellations) — 4 raised blocks */}
            {[0, Math.PI/2, Math.PI, Math.PI*1.5].map((angle, i) => (
              <mesh key={`merlon-${i}`} position={[Math.cos(angle)*0.5, towerH + 0.52, Math.sin(angle)*0.5]} castShadow>
                <boxGeometry args={[0.2, 0.22, 0.2]} />
                <meshStandardMaterial color={stoneColor} roughness={0.9} />
              </mesh>
            ))}
            {/* Wooden archer platform floor */}
            <mesh position={[0, towerH + 0.3, 0]}>
              <cylinderGeometry args={[0.48, 0.48, 0.06, 8]} />
              <meshStandardMaterial color="#92400e" roughness={0.85} />
            </mesh>
            {/* Conical pointed roof above battlements (L3+) */}
            {level >= 3 && (
              <mesh position={[0, towerH + 0.72, 0]} castShadow>
                <coneGeometry args={[0.52, 0.55 + level * 0.08, 8]} />
                <meshStandardMaterial color={trimColor} metalness={level >= 4 ? 0.4 : 0} roughness={0.5} />
              </mesh>
            )}
            {/* Flag pennant at tip (L3+) */}
            {level >= 3 && (
              <mesh position={[0.12, towerH + 1.12 + level * 0.08, 0]} rotation={[0, 0, Math.PI * 0.15]}>
                <planeGeometry args={[0.22, 0.14]} />
                <meshBasicMaterial color={trimColor} side={THREE.DoubleSide} />
              </mesh>
            )}
            {/* Glowing arrow tips stacked beside tower (L2+) */}
            {level >= 2 && [-0.4, 0.4].map((xo, i) => (
              <mesh key={`arrow-${i}`} position={[xo, 0.35, -0.15]} rotation={[Math.PI * 0.1, 0, 0]}>
                <coneGeometry args={[0.05, 0.28, 5]} />
                <meshStandardMaterial color={trimColor} metalness={0.7} roughness={0.3} />
              </mesh>
            ))}
            {/* Rune glow ring at base (L4+) */}
            {level >= 4 && (
              <mesh position={[0, 0.32, 0]} rotation={[Math.PI/2, 0, 0]}>
                <torusGeometry args={[0.7, 0.04, 6, 20]} />
                <meshBasicMaterial color={trimColor} transparent opacity={0.5} />
              </mesh>
            )}
            {/* Arrow slit window on front face (L3+ when roof hides archer) */}
            {level >= 3 && (
              <mesh position={[0, towerH * 0.55 + 0.3, 0.52]} castShadow>
                <boxGeometry args={[0.1, 0.35, 0.06]} />
                <meshBasicMaterial color="#111827" />
              </mesh>
            )}
            {/* Mini archer visible on open platform at L1-2 */}
            {level < 3 && <MiniArcher position={[0, towerH + 0.38, 0]} scale={0.65} />}
            {/* Floating crystal shard above roof (L5) */}
            {level >= 5 && (
              <mesh position={[0, towerH + 1.55 + level * 0.08, 0]} rotation={[Math.PI/4, 0, Math.PI/4]}>
                <octahedronGeometry args={[0.15, 0]} />
                <meshStandardMaterial color="#a3e635" emissive="#a3e635" emissiveIntensity={4} />
              </mesh>
            )}
          </group>
        );
        break;
      }
      case BuildingType.TESLA_TOWER: {
        const towerH = 1.2 + level * 0.35;
        const towerW = 0.7 + level * 0.08;
        const roofColor = level >= 5 ? '#fbbf24' : level >= 4 ? '#a78bfa' : level >= 3 ? '#06b6d4' : level >= 2 ? '#f43f5e' : '#dc2626';
        const stoneColor = level >= 4 ? '#1e293b' : level >= 3 ? '#374151' : '#57534e';
        const eyeColor = level >= 4 ? '#f97316' : '#60a5fa';
        const eyeIntensity = level >= 2 ? 2 : 1;
        meshContent = (
          <group>
            {/* Stone base */}
            <mesh position={[0, 0.2, 0]} receiveShadow castShadow>
              <cylinderGeometry args={[towerW + 0.4, towerW + 0.6, 0.4, 8]} />
              <meshStandardMaterial color={stoneColor} roughness={0.85} />
            </mesh>
            {/* Main tower body */}
            <mesh position={[0, towerH / 2 + 0.4, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[towerW, towerW + 0.1, towerH, 8]} />
              <meshStandardMaterial color={stoneColor} roughness={0.8} metalness={level >= 4 ? 0.4 : 0} />
            </mesh>
            {/* Coils wrapping around base */}
            {(() => {
              class SpiralCurve extends THREE.Curve<THREE.Vector3> {
                constructor(public offset: number) { super(); }
                getPoint(t: number, optionalTarget = new THREE.Vector3()) {
                  const radius = towerW + 0.25 - t * 0.15; // tapers slightly inwards going up
                  const angle = t * Math.PI * 6 + this.offset; // 3 turns
                  const y = t * (towerH * 0.7); // reaches up 70% of the tower
                  return optionalTarget.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
                }
              }
              return (
                <group position={[0, 0.4, 0]}>
                  <mesh castShadow>
                    <tubeGeometry args={[new SpiralCurve(0), 64, 0.08 + level * 0.015, 8, false]} />
                    <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.2} />
                  </mesh>
                  <mesh castShadow>
                    <tubeGeometry args={[new SpiralCurve(Math.PI), 64, 0.08 + level * 0.015, 8, false]} />
                    <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.2} />
                  </mesh>
                </group>
              );
            })()}
            {/* Pagoda tiers */}
            {[0.3, 0.55, 0.8].slice(0, Math.min(level, 3)).map((frac, i) => (
              <group key={i} position={[0, towerH * frac + 0.4, 0]}>
                <mesh>
                  <boxGeometry args={[towerW * 2.4 - i * 0.2, 0.12, towerW * 2.4 - i * 0.2]} />
                  <meshStandardMaterial color={roofColor} metalness={level >= 3 ? 0.4 : 0} roughness={0.5} />
                </mesh>
                {/* Upturned eave corners */}
                {[[-1,-1],[1,-1],[-1,1],[1,1]].map(([ex, ez], j) => (
                  <mesh key={j} position={[ex * (towerW * 1.1 - i * 0.1), 0.06, ez * (towerW * 1.1 - i * 0.1)]} rotation={[0, Math.atan2(ez, ex), 0]}>
                    <coneGeometry args={[0.08, 0.22, 4]} />
                    <meshStandardMaterial color={roofColor} />
                  </mesh>
                ))}
              </group>
            ))}
            {/* Top conical roof */}
            <mesh position={[0, towerH + 0.4, 0]} castShadow>
              <coneGeometry args={[towerW + 0.25, 0.6 + level * 0.1, 8]} />
              <meshStandardMaterial color={roofColor} metalness={level >= 4 ? 0.5 : 0} roughness={0.4} />
            </mesh>
            {/* Arcane eye orb at apex */}
            <mesh position={[0, towerH + 0.4 + 0.5 + level * 0.1, 0]} castShadow>
              <sphereGeometry args={[0.18 + level * 0.02, 10, 10]} />
              <meshStandardMaterial color={eyeColor} emissive={new THREE.Color(eyeColor)} emissiveIntensity={eyeIntensity + level * 0.3} />
            </mesh>
            {/* Eye pupil slit */}
            <mesh position={[0, towerH + 0.4 + 0.5 + level * 0.1, 0.17]} rotation={[0, 0, 0]}>
              <planeGeometry args={[0.06, 0.16]} />
              <meshBasicMaterial color="#000000" />
            </mesh>
            {/* Floating rune rings for level 4+ */}
            {level >= 4 && [0, 1].map(i => (
              <mesh key={i} position={[0, towerH * 0.5 + 0.4 + i * 0.4, 0]} rotation={[Math.PI / 2, 0, i * 0.8]}>
                <torusGeometry args={[towerW + 0.35, 0.04, 6, 20]} />
                <meshBasicMaterial color={eyeColor} transparent opacity={0.6} />
              </mesh>
            ))}
            {/* Lingering spark arcs between tiers — bow outward on each side */}
            {(() => {
              const tierFracs = [0.3, 0.55, 0.8].slice(0, Math.min(level, 3));
              const tierYs = tierFracs.map(f => towerH * f + 0.4);
              tierYs.push(towerH + 0.4);
              if (tierYs.length < 2) tierYs.unshift(0.4);
              const sparks = [];
              const sides = [0, Math.PI];
              for (let i = 0; i < tierYs.length - 1; i++) {
                sides.forEach((ang, si) => sparks.push(
                  <TeslaSparkArc key={`spark-${i}-${si}`} yBottom={tierYs[i]} yTop={tierYs[i + 1]} radius={towerW * 0.55} angle={ang} />
                ));
              }
              return sparks;
            })()}
          </group>
        );
        break;
      }
      case BuildingType.MORTAR: {
        const bowlColor = level >= 4 ? '#1e293b' : level >= 3 ? '#374151' : '#475569';
        const glowColor = level >= 5 ? '#f97316' : level >= 4 ? '#a78bfa' : level >= 3 ? '#06b6d4' : '#22d3ee';
        const glowInt = 1.5 + level * 0.4;
        meshContent = (
          <group>
            {/* Stone base with rune carvings */}
            <mesh position={[0, 0.15, 0]} receiveShadow castShadow>
              <cylinderGeometry args={[1.0, 1.2, 0.3, 10]} />
              <meshStandardMaterial color={level >= 4 ? '#1e293b' : '#374151'} roughness={0.8} />
            </mesh>
            {/* Mortar bowl body */}
            <mesh position={[0, 0.65, 0]} castShadow>
              <cylinderGeometry args={[0.7, 0.9, 0.7, 12]} />
              <meshStandardMaterial color={bowlColor} metalness={0.6} roughness={0.3} />
            </mesh>
            {/* Inner bowl hollow */}
            <mesh position={[0, 0.95, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.55, 12]} />
              <meshBasicMaterial color="#050505" />
            </mesh>
            {/* Glowing arcane liquid inside */}
            <mesh position={[0, 0.88, 0]}>
              <cylinderGeometry args={[0.52, 0.52, 0.12, 12]} />
              <meshStandardMaterial color={glowColor} emissive={new THREE.Color(glowColor)} emissiveIntensity={glowInt} transparent opacity={0.9} />
            </mesh>
            {/* Glow corona above bowl */}
            <mesh position={[0, 1.0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.5, 0.75, 12]} />
              <meshBasicMaterial color={glowColor} transparent opacity={0.3} side={THREE.DoubleSide} />
            </mesh>
            {/* Reinforcement bands */}
            {[0.4, 0.75].map((y, i) => (
              <mesh key={i} position={[0, y, 0]}>
                <torusGeometry args={[0.88 - i * 0.08, 0.045, 7, 12]} />
                <meshStandardMaterial color={glowColor} emissive={new THREE.Color(glowColor)} emissiveIntensity={glowInt * 0.6} metalness={0.8} />
              </mesh>
            ))}
            {/* Floating rune shards for level 3+ */}
            {level >= 3 && [0, 1, 2, 3].map(i => {
              const angle = (i / 4) * Math.PI * 2;
              const r = 0.85 + level * 0.08;
              return (
                <mesh key={i} position={[Math.cos(angle) * r, 1.1 + Math.sin(i) * 0.1, Math.sin(angle) * r]} rotation={[0.4, angle, 0.3]}>
                  <octahedronGeometry args={[0.1, 0]} />
                  <meshStandardMaterial color={glowColor} emissive={new THREE.Color(glowColor)} emissiveIntensity={glowInt} />
                </mesh>
              );
            })}
            {/* Upward beam for level 5 */}
            {level >= 5 && (
              <mesh position={[0, 1.8, 0]}>
                <cylinderGeometry args={[0.08, 0.25, 1.4, 8]} />
                <meshBasicMaterial color={glowColor} transparent opacity={0.35} />
              </mesh>
            )}
          </group>
        );
        break;
      }
      case BuildingType.AIR_DEFENSE: {
        const bodyColor = level >= 4 ? '#1e293b' : level >= 2 ? '#374151' : '#475569';
        const rocketColor = level >= 3 ? '#dc2626' : '#ef4444';
        meshContent = (
          <group>
            {/* Stone platform base */}
            <mesh position={[0, 0.2, 0]} receiveShadow castShadow>
              <cylinderGeometry args={[1.1, 1.3, 0.4, 8]} />
              <meshStandardMaterial color={bodyColor} roughness={0.8} />
            </mesh>
            {/* Central pillar */}
            <mesh position={[0, 0.7, 0]} castShadow>
              <cylinderGeometry args={[0.35, 0.45, 0.8, 8]} />
              <meshStandardMaterial color="#475569" metalness={0.6} />
            </mesh>
            {/* Rocket launcher tubes */}
            {[0, 1, 2, 3].map(i => {
              const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
              return (
                <group key={i} position={[Math.cos(angle) * 0.55, 1.2, Math.sin(angle) * 0.55]} rotation={[-0.3, 0, 0]}>
                  <mesh castShadow>
                    <cylinderGeometry args={[0.12, 0.14, 0.7, 6]} />
                    <meshStandardMaterial color={rocketColor} metalness={0.5} />
                  </mesh>
                  <mesh position={[0, 0.35, 0]}>
                    <cylinderGeometry args={[0.08, 0.12, 0.1, 6]} />
                    <meshStandardMaterial color="#1e293b" />
                  </mesh>
                </group>
              );
            })}
            {/* Warning stripes ring */}
            <mesh position={[0, 1.15, 0]}>
              <torusGeometry args={[0.65, 0.04, 6, 12]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.7} />
            </mesh>
            {/* Level indicator lights */}
            {level >= 2 && [0, 1, 2].map(i => {
              const angle = (i / 3) * Math.PI * 2;
              return (
                <mesh key={i} position={[Math.cos(angle) * 1.0, 0.45, Math.sin(angle) * 1.0]}>
                  <sphereGeometry args={[0.08, 6, 6]} />
                  <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={3} />
                </mesh>
              );
            })}
          </group>
        );
        break;
      }
      case BuildingType.WIZARD_TOWER: {
        // CoC style: rocky irregular stone mound, grows more purple crystal at higher levels
        // Lv1-2: dark stone lump, small purple wisps
        // Lv3-4: rock pyramid w/ embedded crystals, cannon post on top
        // Lv5+: full purple crystal explosion, stone barely visible, ornate column cap
        const stoneColor = level >= 5 ? '#2d2452' : level >= 3 ? '#3d3560' : '#4b4370';
        const stoneLight = level >= 5 ? '#3b3068' : '#574e80';
        const crystalColor = level >= 5 ? '#c026d3' : level >= 3 ? '#9333ea' : '#7c3aed';
        const crystalGlow = level >= 5 ? '#e879f9' : level >= 3 ? '#c084fc' : '#a78bfa';
        const glowInt = 1.5 + level * 0.6;
        const capColor = level >= 4 ? '#1e1b4b' : '#2e2b52';

        // Rock tiers: 3 stacked irregular stone slabs (octagonal, each smaller)
        const tier1R = 1.1 + level * 0.05;
        const tier2R = 0.82 + level * 0.04;
        const tier3R = 0.58 + level * 0.03;

        meshContent = (
          <group>
            {/* Outer dirt/rock base platform */}
            <mesh position={[0, 0.1, 0]} receiveShadow>
              <cylinderGeometry args={[tier1R + 0.35, tier1R + 0.55, 0.2, 8]} />
              <meshStandardMaterial color="#4b4366" roughness={1} />
            </mesh>

            {/* Tier 1 — wide stone slab */}
            <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[tier1R, tier1R + 0.1, 0.56, 8]} />
              <meshStandardMaterial color={stoneColor} roughness={0.92} metalness={0.05} />
            </mesh>
            {/* Tier 1 top face edge ring (dark accent) */}
            <mesh position={[0, 0.68, 0]}>
              <cylinderGeometry args={[tier1R + 0.04, tier1R + 0.04, 0.07, 8]} />
              <meshStandardMaterial color={stoneLight} roughness={0.85} />
            </mesh>

            {/* Tier 2 */}
            <mesh position={[0, 1.02, 0]} castShadow>
              <cylinderGeometry args={[tier2R, tier2R + 0.08, 0.6, 8]} />
              <meshStandardMaterial color={stoneColor} roughness={0.9} metalness={0.07} />
            </mesh>
            <mesh position={[0, 1.33, 0]}>
              <cylinderGeometry args={[tier2R + 0.04, tier2R + 0.04, 0.06, 8]} />
              <meshStandardMaterial color={stoneLight} roughness={0.85} />
            </mesh>

            {/* Tier 3 — topmost stone block */}
            <mesh position={[0, 1.62, 0]} castShadow>
              <cylinderGeometry args={[tier3R, tier3R + 0.06, 0.55, 8]} />
              <meshStandardMaterial color={capColor} roughness={0.8} metalness={0.15} />
            </mesh>

            {/* Stone cannon-post cap (CoC has a grey block on top) */}
            <mesh position={[0, 2.05, 0]} castShadow>
              <cylinderGeometry args={[0.32, 0.38, 0.38, 8]} />
              <meshStandardMaterial color="#1e1b3a" roughness={0.75} metalness={0.2} />
            </mesh>
            {/* Cap top disc */}
            <mesh position={[0, 2.25, 0]}>
              <cylinderGeometry args={[0.36, 0.3, 0.1, 8]} />
              <meshStandardMaterial color="#312d5a" roughness={0.7} />
            </mesh>

            {/* Purple crystal clusters embedded in rock — scale with level */}
            {[...Array(Math.min(level + 2, 7))].map((_, i) => {
              const angle = (i / Math.min(level + 2, 7)) * Math.PI * 2 + i * 0.4;
              const tier = i % 3; // distribute across tiers
              const baseY = tier === 0 ? 0.5 : tier === 1 ? 1.0 : 1.55;
              const r = tier === 0 ? tier1R * 0.7 : tier === 1 ? tier2R * 0.7 : tier3R * 0.65;
              const h = 0.25 + (level * 0.06) + (i % 2) * 0.18;
              const tilt = [0.3 + (i % 3) * 0.15, angle, 0.2 * (i % 2 === 0 ? 1 : -1)] as [number, number, number];
              return (
                <mesh key={i} position={[Math.cos(angle) * r, baseY, Math.sin(angle) * r]} rotation={tilt} castShadow>
                  <coneGeometry args={[0.09 + level * 0.01, h, 4]} />
                  <meshStandardMaterial color={crystalColor} emissive={new THREE.Color(crystalColor)} emissiveIntensity={glowInt} transparent opacity={0.92} />
                </mesh>
              );
            })}

            {/* Large feature crystals at level 4+ (flanking top) */}
            {level >= 4 && [0, 1, 2].map(i => {
              const angle = (i / 3) * Math.PI * 2 + 0.5;
              return (
                <mesh key={`big-${i}`} position={[Math.cos(angle) * tier2R * 0.6, 1.5, Math.sin(angle) * tier2R * 0.6]} rotation={[0.5, angle, 0.3]} castShadow>
                  <coneGeometry args={[0.11, 0.55 + level * 0.07, 4]} />
                  <meshStandardMaterial color={crystalGlow} emissive={new THREE.Color(crystalGlow)} emissiveIntensity={glowInt + 0.5} transparent opacity={0.88} />
                </mesh>
              );
            })}

            {/* Tiny Human Wizard standing on top */}
            <group position={[0, 2.3, 0]} scale={[0.55, 0.55, 0.55]} rotation={[0, -Math.PI / 4, 0]}>
              {/* Skirt / Robe base */}
              <mesh position={[0, 0.2, 0]} castShadow>
                <cylinderGeometry args={[0.22, 0.28, 0.4, 8]} />
                <meshStandardMaterial color="#3b82f6" roughness={0.7} />
              </mesh>

              {/* Torso */}
              <mesh position={[0, 0.45, 0]} castShadow>
                <boxGeometry args={[0.38, 0.4, 0.3]} />
                <meshStandardMaterial color="#2563eb" roughness={0.7} />
              </mesh>

              {/* Belt (gold buckle) */}
              <mesh position={[0, 0.28, 0]}>
                <boxGeometry args={[0.4, 0.07, 0.32]} />
                <meshStandardMaterial color="#fbbf24" roughness={0.5} />
              </mesh>

              {/* Crossed / Casting Arms */}
              <mesh position={[-0.22, 0.48, 0.12]} castShadow rotation={[0.6, 0, -0.4]}>
                <boxGeometry args={[0.12, 0.3, 0.12]} />
                <meshStandardMaterial color="#2563eb" roughness={0.7} />
              </mesh>
              <mesh position={[0.22, 0.48, 0.12]} castShadow rotation={[0.6, 0, 0.4]}>
                <boxGeometry args={[0.12, 0.3, 0.12]} />
                <meshStandardMaterial color="#2563eb" roughness={0.7} />
              </mesh>

              {/* Fire/Lightning charge in hands */}
              <mesh position={[0, 0.55, 0.22]} castShadow>
                <sphereGeometry args={[0.08, 8, 8]} />
                <meshStandardMaterial color="#fb923c" emissive="#ea580c" emissiveIntensity={2.5} />
              </mesh>

              {/* Head & Hood */}
              <group position={[0, 0.72, 0]}>
                {/* Face */}
                <mesh castShadow>
                  <sphereGeometry args={[0.2, 10, 10]} />
                  <meshStandardMaterial color="#fcd9a0" roughness={0.8} />
                </mesh>
                {/* Beard/goatee */}
                <mesh position={[0, -0.05, 0.16]} rotation={[0.3, 0, 0]}>
                  <coneGeometry args={[0.12, 0.2, 4]} />
                  <meshStandardMaterial color="#111827" roughness={0.9} />
                </mesh>
                {/* Hood */}
                <mesh position={[0, 0.08, -0.02]}>
                  <sphereGeometry args={[0.22, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
                  <meshStandardMaterial color="#3b82f6" side={THREE.DoubleSide} roughness={0.7} />
                </mesh>
                {/* Eyes */}
                <mesh position={[-0.07, 0.03, 0.17]}>
                  <sphereGeometry args={[0.04, 6, 6]} />
                  <meshBasicMaterial color="#1e293b" />
                </mesh>
                <mesh position={[0.07, 0.03, 0.17]}>
                  <sphereGeometry args={[0.04, 6, 6]} />
                  <meshBasicMaterial color="#1e293b" />
                </mesh>
              </group>
            </group>

            {/* Purple ambient glow pool on ground (level 3+) */}
            {level >= 3 && (
              <mesh position={[0, 0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[tier1R + 0.3, 24]} />
                <meshBasicMaterial color={crystalColor} transparent opacity={0.08 + level * 0.015} side={THREE.DoubleSide} />
              </mesh>
            )}

            {/* Rune orbit rings level 5 */}
            {level >= 5 && [0, 1].map(i => (
              <mesh key={`ring-${i}`} position={[0, 1.8 + i * 0.35, 0]} rotation={[Math.PI / 2, 0, i * 0.9]}>
                <torusGeometry args={[tier2R + 0.1, 0.04, 6, 24]} />
                <meshBasicMaterial color={crystalGlow} transparent opacity={0.5} />
              </mesh>
            ))}
          </group>
        );
        break;
      }
      case BuildingType.SPELL_FACTORY: {
        const cauldronColor = level >= 2 ? '#1e1b4b' : '#312e81';
        const liquidColor = level >= 2 ? '#c084fc' : '#a855f7';
        meshContent = (
          <group>
            {/* Stone building base */}
            <mesh position={[0, 0.4, 0]} receiveShadow castShadow>
              <boxGeometry args={[2.4, 0.8, 2.4]} />
              <meshStandardMaterial color="#475569" roughness={0.9} />
            </mesh>
            {/* Roof */}
            <mesh position={[0, 1.1, 0]} castShadow rotation={[0, Math.PI / 4, 0]}>
              <coneGeometry args={[1.9, 0.8, 4]} />
              <meshStandardMaterial color="#7c3aed" roughness={0.7} />
            </mesh>
            {/* Door */}
            <mesh position={[0, 0.35, 1.21]} castShadow>
              <boxGeometry args={[0.6, 0.7, 0.05]} />
              <meshStandardMaterial color="#292524" />
            </mesh>
            {/* Cauldron on top */}
            <mesh position={[0, 1.6, 0]}>
              <cylinderGeometry args={[0.45, 0.35, 0.4, 10]} />
              <meshStandardMaterial color={cauldronColor} metalness={0.5} />
            </mesh>
            {/* Bubbling liquid */}
            <mesh position={[0, 1.78, 0]}>
              <cylinderGeometry args={[0.42, 0.42, 0.1, 10]} />
              <meshStandardMaterial color={liquidColor} emissive={new THREE.Color(liquidColor)} emissiveIntensity={2} transparent opacity={0.9} />
            </mesh>
            {/* Smoke wisps */}
            {[0, 1, 2].map(i => (
              <mesh key={i} position={[Math.sin(i * 2.1) * 0.2, 2.0 + i * 0.2, Math.cos(i * 2.1) * 0.2]}>
                <sphereGeometry args={[0.12 + i * 0.04, 6, 6]} />
                <meshBasicMaterial color={liquidColor} transparent opacity={0.25 - i * 0.07} />
              </mesh>
            ))}
            {/* Star decorations */}
            {[0, 1, 2, 3].map(i => {
              const angle = (i / 4) * Math.PI * 2;
              return (
                <mesh key={i} position={[Math.cos(angle) * 1.0, 0.85, Math.sin(angle) * 1.0]}>
                  <octahedronGeometry args={[0.1, 0]} />
                  <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={2} />
                </mesh>
              );
            })}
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
        const wallColors = ['#78350f', '#78716c', '#475569', '#1e293b', '#0f172a'];
        const wallColor = wallColors[Math.min(level - 1, wallColors.length - 1)];
        const isWood = level === 1;
        const metalness = level >= 4 ? 0.4 : 0;
        const roughness = level >= 4 ? 0.4 : 0.9;
        const wallH = 0.6 + level * 0.15; // Taller walls
        const wallThickness = 0.55 + level * 0.05; // Thicker walls
        const halfT = wallThickness / 2;
        
        const hasN = (wallNeighborMask & 1) !== 0;
        const hasE = (wallNeighborMask & 2) !== 0;
        const hasS = (wallNeighborMask & 4) !== 0;
        const hasW = (wallNeighborMask & 8) !== 0;
        
        meshContent = (
          <group>
            {isSelectedWall && (
              <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[1.1, 1.1]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.35} />
              </mesh>
            )}
            
            {/* Center Pillar */}
            <mesh position={[0, wallH / 2, 0]} castShadow receiveShadow>
              {isWood ? <cylinderGeometry args={[halfT, halfT, wallH, 8]} /> : <boxGeometry args={[wallThickness, wallH, wallThickness]} />}
              <meshStandardMaterial color={wallColor} metalness={metalness} roughness={roughness} />
            </mesh>

            {/* Connections to neighbors (extending from center to 0.5 tile edge) */}
            {hasN && (
              <mesh position={[0, wallH / 2, -0.25]} castShadow>
                <boxGeometry args={[wallThickness * 0.8, wallH * 0.9, 0.5]} />
                <meshStandardMaterial color={wallColor} metalness={metalness} roughness={roughness} />
              </mesh>
            )}
            {hasS && (
              <mesh position={[0, wallH / 2, 0.25]} castShadow>
                <boxGeometry args={[wallThickness * 0.8, wallH * 0.9, 0.5]} />
                <meshStandardMaterial color={wallColor} metalness={metalness} roughness={roughness} />
              </mesh>
            )}
            {hasE && (
              <mesh position={[0.25, wallH / 2, 0]} castShadow>
                <boxGeometry args={[0.5, wallH * 0.9, wallThickness * 0.8]} />
                <meshStandardMaterial color={wallColor} metalness={metalness} roughness={roughness} />
              </mesh>
            )}
            {hasW && (
              <mesh position={[-0.25, wallH / 2, 0]} castShadow>
                <boxGeometry args={[0.5, wallH * 0.9, wallThickness * 0.8]} />
                <meshStandardMaterial color={wallColor} metalness={metalness} roughness={roughness} />
              </mesh>
            )}
            
            {/* Spikes / Details on top */}
            {level >= 2 && (
              <mesh position={[0, wallH + 0.1, 0]} castShadow>
                <boxGeometry args={[wallThickness * 1.1, 0.2, wallThickness * 1.1]} />
                <meshStandardMaterial color={level >= 3 ? '#334155' : '#57534e'} metalness={metalness} roughness={roughness} />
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

