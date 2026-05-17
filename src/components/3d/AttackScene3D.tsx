import React, { useRef, useState, useCallback, useMemo, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrthographicCamera, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Building3D } from './Building3D';
import { Environment3D } from './Environment3D';
import { BUILDING_STATS } from '../../constants';
import { BuildingType, TroopType, BattleState, BattleTroop, BattleBuilding, SpellType } from '../../types';

const DEFENSE_TYPES = new Set([BuildingType.CANNON, BuildingType.ARCHER_TOWER, BuildingType.TESLA_TOWER, BuildingType.MORTAR, BuildingType.AIR_DEFENSE, BuildingType.WIZARD_TOWER]);
const GRID = 88;
const T = (v: number) => v - GRID / 2;
const HP_SHOW_MS = 5000;

// ── Sound ──────────────────────────────────────────────────────────────────────
let audioCtx: AudioContext | null = null;
function getAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  return audioCtx;
}
function playTone(freq: number, type: OscillatorType, duration: number, gain = 0.18, attack = 0.01) {
  try {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.5, ctx.currentTime + duration);
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(gain, ctx.currentTime + attack);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + duration);
  } catch (_) {}
}
function playNoise(duration: number, gain = 0.12, lowpass = 400) {
  try {
    const ctx = getAudio();
    const buf = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = lowpass;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    src.connect(filt); filt.connect(g); g.connect(ctx.destination);
    src.start(); src.stop(ctx.currentTime + duration);
  } catch (_) {}
}
const SFX = {
  sword: () => playTone(220, 'sawtooth', 0.12, 0.22),
  arrow: () => playTone(900, 'sine', 0.08, 0.1),
  lightning: () => { playNoise(0.2, 0.08, 4000); playTone(1800, 'sawtooth', 0.18, 0.08); },
  cannonball: () => { playNoise(0.35, 0.25, 300); playTone(60, 'sine', 0.3, 0.3); },
  bomb: () => { playNoise(0.5, 0.35, 500); playTone(80, 'sine', 0.4, 0.4); },
  fireball: () => playTone(440, 'sawtooth', 0.15, 0.15),
  deploy: () => playTone(520, 'sine', 0.1, 0.1),
};

// ── Projectile types ───────────────────────────────────────────────────────────
type ProjKind = 'cannonball' | 'arrow' | 'bomb' | 'fireball' | 'lightning' | 'mortar_shell' | 'rocket' | 'wiz_fireball';
interface Projectile {
  id: string; kind: ProjKind;
  from: THREE.Vector3; to: THREE.Vector3;
  t: number; speed: number;
}

// ── Individual projectile meshes ───────────────────────────────────────────────
function ArrowProj({ proj, onDone }: { proj: Projectile; onDone: (id: string) => void }) {
  const ref = useRef<THREE.Group>(null);
  const tRef = useRef(0);
  const dir = useMemo(() => proj.to.clone().sub(proj.from).normalize(), []);
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), [dir]);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const dist = proj.from.distanceTo(proj.to);
    tRef.current = Math.min(1, tRef.current + (dt * proj.speed) / dist);
    const p = proj.from.clone().lerp(proj.to, tRef.current);
    p.y += Math.sin(tRef.current * Math.PI) * 0.8;
    ref.current.position.copy(p);
    ref.current.quaternion.copy(q);
    if (tRef.current >= 1) onDone(proj.id);
  });
  return (
    <group ref={ref}>
      <mesh><cylinderGeometry args={[0.025, 0.025, 0.55, 5]} /><meshStandardMaterial color="#92400e" /></mesh>
      <mesh position={[0, 0.33, 0]}><coneGeometry args={[0.055, 0.13, 5]} /><meshStandardMaterial color="#9ca3af" metalness={0.9} /></mesh>
      <mesh position={[0, -0.28, 0]} rotation={[0, 0, Math.PI / 4]}><planeGeometry args={[0.1, 0.14]} /><meshBasicMaterial color="#fde68a" side={THREE.DoubleSide} /></mesh>
    </group>
  );
}
function CannonballProj({ proj, onDone }: { proj: Projectile; onDone: (id: string) => void }) {
  const ref = useRef<THREE.Mesh>(null);
  const tRef = useRef(0);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const dist = proj.from.distanceTo(proj.to);
    tRef.current = Math.min(1, tRef.current + (dt * proj.speed) / dist);
    ref.current.position.copy(proj.from.clone().lerp(proj.to, tRef.current));
    if (tRef.current >= 1) onDone(proj.id);
  });
  return <mesh ref={ref} position={proj.from}><sphereGeometry args={[0.22, 8, 8]} /><meshStandardMaterial color="#374151" metalness={0.7} roughness={0.3} /></mesh>;
}
function BombProj({ proj, onDone }: { proj: Projectile; onDone: (id: string) => void }) {
  const ref = useRef<THREE.Group>(null);
  const tRef = useRef(0);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const dist = proj.from.distanceTo(proj.to);
    tRef.current = Math.min(1, tRef.current + (dt * proj.speed) / dist);
    const p = proj.from.clone().lerp(proj.to, tRef.current);
    p.y += Math.sin(tRef.current * Math.PI) * 4;
    ref.current.position.copy(p);
    ref.current.rotation.y += dt * 3;
    if (tRef.current >= 1) onDone(proj.id);
  });
  return (
    <group ref={ref} position={proj.from}>
      <mesh><sphereGeometry args={[0.28, 10, 10]} /><meshStandardMaterial color="#111827" metalness={0.5} /></mesh>
      <mesh position={[0, 0.32, 0]}><sphereGeometry args={[0.07, 6, 6]} /><meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={4} /></mesh>
      {/* fuse rope */}
      <mesh position={[0, 0.18, 0]} rotation={[0.3, 0, 0.2]}><cylinderGeometry args={[0.018, 0.018, 0.18, 4]} /><meshStandardMaterial color="#92400e" /></mesh>
    </group>
  );
}
function FireballProj({ proj, onDone }: { proj: Projectile; onDone: (id: string) => void }) {
  const ref = useRef<THREE.Group>(null);
  const tRef = useRef(0);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const dist = proj.from.distanceTo(proj.to);
    tRef.current = Math.min(1, tRef.current + (dt * proj.speed) / dist);
    const p = proj.from.clone().lerp(proj.to, tRef.current);
    p.y += Math.sin(tRef.current * Math.PI) * 0.5;
    ref.current.position.copy(p);
    ref.current.rotation.y += dt * 8;
    if (tRef.current >= 1) onDone(proj.id);
  });
  return (
    <group ref={ref} position={proj.from}>
      <mesh><sphereGeometry args={[0.22, 10, 10]} /><meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={3} /></mesh>
      <mesh scale={[1.3, 1.5, 1.3]}><sphereGeometry args={[0.2, 8, 8]} /><meshBasicMaterial color="#fbbf24" transparent opacity={0.4} /></mesh>
    </group>
  );
}
function LightningProj({ proj, onDone }: { proj: Projectile; onDone: (id: string) => void }) {
  const tRef = useRef(0);
  const coreMat = useMemo(() => new THREE.LineBasicMaterial({ color: '#00ffff', transparent: true, opacity: 1 }), []);
  const glowMat = useMemo(() => new THREE.LineBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.5 }), []);
  const flashMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#00ffff', transparent: true, opacity: 0.7 }), []);
  const { coreLine, glowLine } = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const frac = i / 8;
      const p = proj.from.clone().lerp(proj.to, frac);
      if (i > 0 && i < 8) {
        p.x += (Math.random() - 0.5) * 0.6;
        p.y += (Math.random() - 0.5) * 0.4;
        p.z += (Math.random() - 0.5) * 0.6;
      }
      pts.push(p);
    }
    const geom = new THREE.BufferGeometry().setFromPoints(pts);
    return { coreLine: new THREE.Line(geom, coreMat), glowLine: new THREE.Line(geom, glowMat) };
  }, []);
  const flashGeom = useMemo(() => new THREE.SphereGeometry(0.35, 8, 8), []);
  useFrame((_, dt) => {
    tRef.current += dt * 5;
    const alpha = Math.max(0, 1 - tRef.current);
    coreMat.opacity = alpha;
    glowMat.opacity = alpha * 0.5;
    flashMat.opacity = alpha * 0.7;
    if (tRef.current >= 1) onDone(proj.id);
  });
  return (
    <group>
      <primitive object={coreLine} />
      <primitive object={glowLine} />
      <mesh position={proj.to} geometry={flashGeom} material={flashMat} />
    </group>
  );
}
function ProjMesh({ proj, onDone }: { proj: Projectile; onDone: (id: string) => void }) {
  if (proj.kind === 'arrow') return <ArrowProj proj={proj} onDone={onDone} />;
  if (proj.kind === 'lightning') return <LightningProj proj={proj} onDone={onDone} />;
  if (proj.kind === 'cannonball') return <CannonballProj proj={proj} onDone={onDone} />;
  if (proj.kind === 'bomb') return <BombProj proj={proj} onDone={onDone} />;
  if (proj.kind === 'mortar_shell') return <MortarShellProj proj={proj} onDone={onDone} />;
  if (proj.kind === 'rocket') return <RocketProj proj={proj} onDone={onDone} />;
  if (proj.kind === 'wiz_fireball') return <WizFireballProj proj={proj} onDone={onDone} />;
  return <FireballProj proj={proj} onDone={onDone} />;
}

// ── Mortar shell (high arc) ────────────────────────────────────────────────────
function MortarShellProj({ proj, onDone }: { proj: Projectile; onDone: (id: string) => void }) {
  const ref = useRef<THREE.Group>(null);
  const tRef = useRef(0);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const d = proj.from.distanceTo(proj.to);
    tRef.current = Math.min(1, tRef.current + (dt * proj.speed) / d);
    const p = proj.from.clone().lerp(proj.to, tRef.current);
    p.y += Math.sin(tRef.current * Math.PI) * 8; // Very high arc
    ref.current.position.copy(p);
    ref.current.rotation.z += dt * 5;
    if (tRef.current >= 1) onDone(proj.id);
  });
  return (
    <group ref={ref} position={proj.from}>
      <mesh><sphereGeometry args={[0.35, 8, 8]} /><meshStandardMaterial color="#374151" metalness={0.6} /></mesh>
      {/* Fuse trail */}
      <mesh position={[0, 0.35, 0]}><sphereGeometry args={[0.08, 6, 6]} /><meshStandardMaterial color="#f97316" emissive="#f97316" emissiveIntensity={3} /></mesh>
    </group>
  );
}

// ── Rocket (fast, straight) ────────────────────────────────────────────────────
function RocketProj({ proj, onDone }: { proj: Projectile; onDone: (id: string) => void }) {
  const ref = useRef<THREE.Group>(null);
  const tRef = useRef(0);
  const dir = useMemo(() => proj.to.clone().sub(proj.from).normalize(), []);
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), [dir]);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const d = proj.from.distanceTo(proj.to);
    tRef.current = Math.min(1, tRef.current + (dt * proj.speed) / d);
    ref.current.position.copy(proj.from.clone().lerp(proj.to, tRef.current));
    ref.current.quaternion.copy(q);
    if (tRef.current >= 1) onDone(proj.id);
  });
  return (
    <group ref={ref}>
      <mesh><cylinderGeometry args={[0.06, 0.12, 0.6, 6]} /><meshStandardMaterial color="#dc2626" /></mesh>
      <mesh position={[0, -0.35, 0]}><coneGeometry args={[0.14, 0.2, 6]} /><meshStandardMaterial color="#f97316" emissive="#f97316" emissiveIntensity={4} /></mesh>
    </group>
  );
}

// ── Wizard Tower fireball ──────────────────────────────────────────────────────
function WizFireballProj({ proj, onDone }: { proj: Projectile; onDone: (id: string) => void }) {
  const ref = useRef<THREE.Group>(null);
  const tRef = useRef(0);
  // Direction for orienting the bolt along travel path
  const dir = useMemo(() => proj.to.clone().sub(proj.from).normalize(), []);
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir), [dir]);

  useFrame((_, dt) => {
    if (!ref.current) return;
    const d = proj.from.distanceTo(proj.to);
    tRef.current = Math.min(1, tRef.current + (dt * proj.speed) / d);
    const p = proj.from.clone().lerp(proj.to, tRef.current);
    // Shallow arc — direct magic bolt like CoC
    p.y += Math.sin(tRef.current * Math.PI) * 0.7;
    ref.current.position.copy(p);
    ref.current.quaternion.copy(q);
    if (tRef.current >= 1) onDone(proj.id);
  });

  return (
    <group ref={ref}>
      {/* Bolt head — bright core */}
      <mesh position={[0, 0, 0.18]}>
        <sphereGeometry args={[0.2, 10, 10]} />
        <meshStandardMaterial color="#c084fc" emissive="#c084fc" emissiveIntensity={5} />
      </mesh>
      {/* Outer glow head */}
      <mesh position={[0, 0, 0.18]}>
        <sphereGeometry args={[0.32, 8, 8]} />
        <meshBasicMaterial color="#7c3aed" transparent opacity={0.3} />
      </mesh>
      {/* Elongated comet tail */}
      <mesh position={[0, 0, -0.18]}>
        <cylinderGeometry args={[0.08, 0.01, 0.55, 6]} />
        <meshBasicMaterial color="#a855f7" transparent opacity={0.5} />
      </mesh>
      {/* Spiral energy wisps around the tail */}
      {[0, 1, 2].map(i => {
        const a = (i / 3) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.12, Math.sin(a) * 0.12, -0.1]}>
            <sphereGeometry args={[0.06, 5, 5]} />
            <meshBasicMaterial color="#e879f9" transparent opacity={0.6} />
          </mesh>
        );
      })}
    </group>
  );
}

// ── Troop meshes ───────────────────────────────────────────────────────────────
function BarbHead({ bs }: { bs: number }) {
  return (
    <group position={[0, 0.72 * bs, 0]}>
      <mesh castShadow><sphereGeometry args={[0.2 * bs, 10, 10]} /><meshStandardMaterial color="#fcd9a0" /></mesh>
      {/* helmet */}
      <mesh position={[0, 0.12 * bs, 0]}><cylinderGeometry args={[0.17 * bs, 0.22 * bs, 0.12 * bs, 8]} /><meshStandardMaterial color="#78350f" roughness={0.8} /></mesh>
      <mesh position={[0, 0.22 * bs, 0]}><coneGeometry args={[0.15 * bs, 0.18 * bs, 8]} /><meshStandardMaterial color="#92400e" /></mesh>
      {/* eyes */}
      <mesh position={[-0.07 * bs, 0.02 * bs, 0.17 * bs]}><sphereGeometry args={[0.04 * bs, 6, 6]} /><meshBasicMaterial color="#1e293b" /></mesh>
      <mesh position={[0.07 * bs, 0.02 * bs, 0.17 * bs]}><sphereGeometry args={[0.04 * bs, 6, 6]} /><meshBasicMaterial color="#1e293b" /></mesh>
    </group>
  );
}
function ArcherHead({ bs }: { bs: number }) {
  return (
    <group position={[0, 0.7 * bs, 0]}>
      <mesh castShadow><sphereGeometry args={[0.19 * bs, 10, 10]} /><meshStandardMaterial color="#fcd9a0" /></mesh>
      {/* hood */}
      <mesh position={[0, 0.1 * bs, -0.04 * bs]}><sphereGeometry args={[0.21 * bs, 8, 8]} /><meshStandardMaterial color="#166534" transparent opacity={0.9} /></mesh>
      <mesh position={[-0.06 * bs, 0, 0.15 * bs]}><sphereGeometry args={[0.035 * bs, 6, 6]} /><meshBasicMaterial color="#1e293b" /></mesh>
      <mesh position={[0.06 * bs, 0, 0.15 * bs]}><sphereGeometry args={[0.035 * bs, 6, 6]} /><meshBasicMaterial color="#1e293b" /></mesh>
    </group>
  );
}
function WizardHead({ bs }: { bs: number }) {
  return (
    <group position={[0, 0.72 * bs, 0]}>
      <mesh castShadow><sphereGeometry args={[0.2 * bs, 10, 10]} /><meshStandardMaterial color="#fcd9a0" /></mesh>
      {/* Cool beard/goatee */}
      <mesh position={[0, -0.05 * bs, 0.16 * bs]} rotation={[0.3, 0, 0]}><coneGeometry args={[0.12 * bs, 0.2 * bs, 4]} /><meshStandardMaterial color="#111827" /></mesh>
      {/* hood */}
      <mesh position={[0, 0.08 * bs, -0.02 * bs]}><sphereGeometry args={[0.22 * bs, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.6]} /><meshStandardMaterial color="#3b82f6" side={THREE.DoubleSide} /></mesh>
      {/* eyes */}
      <mesh position={[-0.07 * bs, 0.03 * bs, 0.17 * bs]}><sphereGeometry args={[0.04 * bs, 6, 6]} /><meshBasicMaterial color="#1e293b" /></mesh>
      <mesh position={[0.07 * bs, 0.03 * bs, 0.17 * bs]}><sphereGeometry args={[0.04 * bs, 6, 6]} /><meshBasicMaterial color="#1e293b" /></mesh>
    </group>
  );
}
function GiantHead({ bs }: { bs: number }) {
  return (
    <group position={[0, 0.68 * bs, 0.1 * bs]}>
      <mesh castShadow><sphereGeometry args={[0.26 * bs, 10, 10]} /><meshStandardMaterial color="#fcd9a0" /></mesh>
      {/* Ginger Sideburns/Beard */}
      <mesh position={[0, -0.1 * bs, 0.15 * bs]}><boxGeometry args={[0.35 * bs, 0.18 * bs, 0.25 * bs]} /><meshStandardMaterial color="#b45309" /></mesh>
      {/* Big nose */}
      <mesh position={[0, 0, 0.26 * bs]}><sphereGeometry args={[0.06 * bs, 6, 6]} /><meshStandardMaterial color="#f8b47a" /></mesh>
      {/* eyes */}
      <mesh position={[-0.1 * bs, 0.08 * bs, 0.23 * bs]}><sphereGeometry args={[0.03 * bs, 6, 6]} /><meshBasicMaterial color="#1e293b" /></mesh>
      <mesh position={[0.1 * bs, 0.08 * bs, 0.23 * bs]}><sphereGeometry args={[0.03 * bs, 6, 6]} /><meshBasicMaterial color="#1e293b" /></mesh>
    </group>
  );
}

interface TroopMeshProps { troop: BattleTroop; flash: boolean; showHp: boolean; battleRef: React.RefObject<BattleState>; }
function TroopMesh({ troop, flash, showHp, battleRef }: TroopMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const weaponRef = useRef<THREE.Group>(null);
  const bodyMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const swingRef = useRef(0);
  const prevAtkRef = useRef(troop.lastAttackTime);
  const facingRef = useRef(0); // current Y rotation

  const isBalloon = troop.type === TroopType.BALLOON;
  const isGiant = troop.type === TroopType.GIANT;
  const isMelee = [TroopType.BARBARIAN, TroopType.GIANT, TroopType.WALL_BREAKER].includes(troop.type as TroopType);
  const bs = isGiant ? 1.65 : 1.0;
  const yBase = isBalloon ? 3.0 : 0;

  useFrame((_, dt) => {
    if (!groupRef.current) return;
    groupRef.current.position.set(T(troop.x), yBase, T(troop.z));

    // Face target building
    if (troop.targetBuildingId && battleRef.current) {
      const tgt = battleRef.current.buildings.find(b => b.id === troop.targetBuildingId);
      if (tgt) {
        const s = BUILDING_STATS[tgt.type as BuildingType];
        const tx = T(tgt.position.x) + (s?.width ?? 1) / 2;
        const tz = T(tgt.position.z) + (s?.height ?? 1) / 2;
        const targetAngle = Math.atan2(tx - T(troop.x), tz - T(troop.z));
        // Smooth lerp toward target angle
        let diff = targetAngle - facingRef.current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        facingRef.current += diff * Math.min(1, dt * 10);
        groupRef.current.rotation.y = facingRef.current;
      }
    }

    if (isMelee && troop.lastAttackTime !== prevAtkRef.current) {
      prevAtkRef.current = troop.lastAttackTime;
      swingRef.current = 1.0;
    }
    if (weaponRef.current) {
      if (swingRef.current > 0) {
        swingRef.current = Math.max(0, swingRef.current - dt * 8);
        weaponRef.current.rotation.x = -Math.sin((1 - swingRef.current) * Math.PI) * 1.6;
      } else {
        weaponRef.current.rotation.x = 0;
      }
    }
    const ei = flash ? 2.5 : 0;
    for (const m of bodyMatsRef.current) {
      m.emissiveIntensity = ei;
    }
  });

  const bodyColor = {
    [TroopType.BARBARIAN]: '#f59e0b', [TroopType.ARCHER]: '#166534',
    [TroopType.GIANT]: '#d97706', [TroopType.WALL_BREAKER]: '#ef4444',
    [TroopType.BALLOON]: '#dc2626', [TroopType.WIZARD]: '#3b82f6',
  }[troop.type] ?? '#888';

  const emissiveColor = new THREE.Color(bodyColor);
  const bodyMatProps = { color: bodyColor, emissive: emissiveColor, emissiveIntensity: 0 };

  const hpPct = troop.hp / troop.maxHp;
  const hpColor = hpPct > 0.5 ? '#22c55e' : hpPct > 0.25 ? '#f59e0b' : '#ef4444';

  const registerMat = (mat: THREE.MeshStandardMaterial | null) => {
    if (mat && !bodyMatsRef.current.includes(mat)) bodyMatsRef.current.push(mat);
  };

  if (isBalloon) {
    return (
      <group ref={groupRef} position={[T(troop.x), yBase, T(troop.z)]}>
        {/* Big red balloon */}
        <mesh position={[0, 1.1, 0]} castShadow>
          <sphereGeometry args={[1.1, 14, 14]} />
          <meshStandardMaterial ref={registerMat} color="#dc2626" emissive={emissiveColor} emissiveIntensity={0} roughness={0.5} />
        </mesh>
        {/* Patch lines on balloon */}
        {[0, 1, 2, 3].map(i => (
          <mesh key={i} position={[Math.cos(i * Math.PI / 2) * 0.7, 1.1 + Math.sin(i * 0.5) * 0.4, Math.sin(i * Math.PI / 2) * 0.7]}>
            <boxGeometry args={[0.06, 0.55, 0.04]} />
            <meshStandardMaterial color="#7f1d1d" />
          </mesh>
        ))}
        {/* Brown basket */}
        <mesh position={[0, -0.3, 0]} castShadow>
          <cylinderGeometry args={[0.35, 0.3, 0.45, 8]} />
          <meshStandardMaterial color="#92400e" roughness={0.9} />
        </mesh>
        {/* Basket rim */}
        <mesh position={[0, -0.07, 0]}>
          <cylinderGeometry args={[0.38, 0.38, 0.06, 8]} />
          <meshStandardMaterial color="#78350f" />
        </mesh>
        {/* Ropes */}
        {[0, 1, 2, 3].map(i => {
          const angle = (i / 4) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(angle) * 0.3, 0.4, Math.sin(angle) * 0.3]} rotation={[0.4, angle, 0]}>
              <cylinderGeometry args={[0.018, 0.018, 1.3, 4]} />
              <meshStandardMaterial color="#92400e" />
            </mesh>
          );
        })}
        {/* Skeleton head inside basket */}
        <mesh position={[0, -0.1, 0]} castShadow>
          <sphereGeometry args={[0.2, 8, 8]} />
          <meshStandardMaterial color="#e5e7eb" />
        </mesh>
        {/* eye sockets */}
        <mesh position={[-0.07, -0.07, 0.17]}><sphereGeometry args={[0.05, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
        <mesh position={[0.07, -0.07, 0.17]}><sphereGeometry args={[0.05, 6, 6]} /><meshBasicMaterial color="#111827" /></mesh>
        {/* HP bar */}
        {showHp && hpPct < 1 && (
          <>
            <mesh position={[0, 2.5, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.9, 0.1]} /><meshBasicMaterial color="#1e293b" /></mesh>
            <mesh position={[-0.45 * (1 - hpPct), 2.51, 0.001]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.9 * hpPct, 0.08]} /><meshBasicMaterial color={hpColor} /></mesh>
          </>
        )}
      </group>
    );
  }

  return (
    <group ref={groupRef} position={[T(troop.x), yBase, T(troop.z)]}>
      {/* Legs */}
      {troop.type === TroopType.WIZARD ? (
        // Wizard Robe Skirt
        <mesh position={[0, 0.2 * bs, 0]} castShadow>
          <cylinderGeometry args={[0.22 * bs, 0.28 * bs, 0.4 * bs, 8]} />
          <meshStandardMaterial ref={registerMat} {...bodyMatProps} />
        </mesh>
      ) : (
        <>
          <mesh position={[-0.12 * bs, 0.12 * bs, 0]} castShadow>
            <boxGeometry args={[0.14 * bs, 0.25 * bs, 0.14 * bs]} />
            <meshStandardMaterial color={troop.type === TroopType.GIANT ? '#78350f' : (bodyColor === '#f59e0b' ? '#78350f' : bodyColor)} />
          </mesh>
          <mesh position={[0.12 * bs, 0.12 * bs, 0]} castShadow>
            <boxGeometry args={[0.14 * bs, 0.25 * bs, 0.14 * bs]} />
            <meshStandardMaterial color={troop.type === TroopType.GIANT ? '#78350f' : (bodyColor === '#f59e0b' ? '#78350f' : bodyColor)} />
          </mesh>
        </>
      )}

      {/* Torso */}
      {troop.type === TroopType.GIANT ? (
        <mesh position={[0, 0.45 * bs, 0]} castShadow>
          <boxGeometry args={[0.55 * bs, 0.45 * bs, 0.4 * bs]} />
          <meshStandardMaterial ref={registerMat} {...bodyMatProps} />
        </mesh>
      ) : (
        <mesh position={[0, 0.45 * bs, 0]} castShadow>
          <boxGeometry args={[0.38 * bs, 0.4 * bs, 0.3 * bs]} />
          <meshStandardMaterial ref={registerMat} {...bodyMatProps} />
        </mesh>
      )}

      {/* Belt */}
      <mesh position={[0, 0.28 * bs, 0]}>
        <boxGeometry args={troop.type === TroopType.GIANT ? [0.57 * bs, 0.08 * bs, 0.42 * bs] : [0.4 * bs, 0.07 * bs, 0.32 * bs]} />
        <meshStandardMaterial color={troop.type === TroopType.WIZARD ? "#fbbf24" : "#451a03"} />
      </mesh>

      {/* Arms */}
      {troop.type === TroopType.GIANT ? (
        <>
          <group ref={weaponRef}>
            <mesh position={[-0.38 * bs, 0.35 * bs, 0.1 * bs]} castShadow rotation={[0.4, 0, -0.2]}>
              <boxGeometry args={[0.18 * bs, 0.45 * bs, 0.18 * bs]} />
              <meshStandardMaterial ref={registerMat} {...bodyMatProps} />
            </mesh>
            {/* Big Fists */}
            <mesh position={[-0.38 * bs, 0.1 * bs, 0.25 * bs]} castShadow><sphereGeometry args={[0.15 * bs, 8, 8]} /><meshStandardMaterial color="#fcd9a0" /></mesh>
            <mesh position={[0.38 * bs, 0.1 * bs, 0.25 * bs]} castShadow><sphereGeometry args={[0.15 * bs, 8, 8]} /><meshStandardMaterial color="#fcd9a0" /></mesh>
          </group>
          <mesh position={[0.38 * bs, 0.35 * bs, 0.1 * bs]} castShadow rotation={[0.4, 0, 0.2]}>
            <boxGeometry args={[0.18 * bs, 0.45 * bs, 0.18 * bs]} />
            <meshStandardMaterial ref={registerMat} {...bodyMatProps} />
          </mesh>
        </>
      ) : troop.type === TroopType.WIZARD ? (
        <group ref={weaponRef}>
          {/* Raised arms for casting */}
          <mesh position={[-0.28 * bs, 0.45 * bs, 0.15 * bs]} castShadow rotation={[0.8, 0, -0.2]}>
            <boxGeometry args={[0.14 * bs, 0.35 * bs, 0.14 * bs]} />
            <meshStandardMaterial ref={registerMat} {...bodyMatProps} />
          </mesh>
          <mesh position={[0.28 * bs, 0.45 * bs, 0.15 * bs]} castShadow rotation={[0.8, 0, 0.2]}>
            <boxGeometry args={[0.14 * bs, 0.35 * bs, 0.14 * bs]} />
            <meshStandardMaterial ref={registerMat} {...bodyMatProps} />
          </mesh>
          {/* Glowing hands */}
          <mesh position={[-0.28 * bs, 0.65 * bs, 0.35 * bs]} castShadow><sphereGeometry args={[0.08 * bs, 8, 8]} /><meshStandardMaterial color="#fb923c" emissive="#ea580c" emissiveIntensity={2} /></mesh>
          <mesh position={[0.28 * bs, 0.65 * bs, 0.35 * bs]} castShadow><sphereGeometry args={[0.08 * bs, 8, 8]} /><meshStandardMaterial color="#fb923c" emissive="#ea580c" emissiveIntensity={2} /></mesh>
        </group>
      ) : (
        <>
          <mesh position={[-0.27 * bs, 0.4 * bs, 0]} castShadow>
            <boxGeometry args={[0.12 * bs, 0.35 * bs, 0.12 * bs]} />
            <meshStandardMaterial ref={registerMat} {...bodyMatProps} />
          </mesh>
          <mesh position={[0.27 * bs, 0.4 * bs, 0]} castShadow>
            <boxGeometry args={[0.12 * bs, 0.35 * bs, 0.12 * bs]} />
            <meshStandardMaterial ref={registerMat} {...bodyMatProps} />
          </mesh>
        </>
      )}

      {/* Head per type */}
      {troop.type === TroopType.BARBARIAN && <BarbHead bs={bs} />}
      {troop.type === TroopType.ARCHER && <ArcherHead bs={bs} />}
      {troop.type === TroopType.WIZARD && <WizardHead bs={bs} />}
      {troop.type === TroopType.GIANT && <GiantHead bs={bs} />}
      {(troop.type === TroopType.WALL_BREAKER) && (
        <group position={[0, 0.72 * bs, 0]}>
          <mesh castShadow><sphereGeometry args={[0.2 * bs, 10, 10]} /><meshStandardMaterial color="#f87171" /></mesh>
          <mesh position={[0, 0.12 * bs, 0]}><cylinderGeometry args={[0.08 * bs, 0.2 * bs, 0.16 * bs, 8]} /><meshStandardMaterial color="#991b1b" /></mesh>
        </group>
      )}

      {/* Weapons */}
      {troop.type === TroopType.BARBARIAN && (
        <group ref={weaponRef} position={[0.3 * bs, 0.4 * bs, 0.08 * bs]}>
          <mesh rotation={[0, 0, Math.PI / 7]} castShadow>
            <boxGeometry args={[0.065, 0.75 * bs, 0.045]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} />
          </mesh>
          <mesh position={[0, -0.2 * bs, 0]}><boxGeometry args={[0.22 * bs, 0.055, 0.06]} /><meshStandardMaterial color="#92400e" /></mesh>
        </group>
      )}
      {troop.type === TroopType.ARCHER && (
        <group ref={weaponRef} position={[0.28 * bs, 0.45 * bs, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.22 * bs, 0.025, 5, 14, Math.PI]} />
            <meshStandardMaterial color="#92400e" roughness={0.9} />
          </mesh>
          <mesh><cylinderGeometry args={[0.01, 0.01, 0.44 * bs, 4]} /><meshBasicMaterial color="#d4d4d4" /></mesh>
        </group>
      )}
      {troop.type === TroopType.WALL_BREAKER && (
        <group ref={weaponRef} position={[0.3 * bs, 0.32 * bs, 0.1 * bs]}>
          <mesh><sphereGeometry args={[0.2 * bs, 8, 8]} /><meshStandardMaterial color="#111827" metalness={0.4} /></mesh>
          <mesh position={[0, 0.24 * bs, 0]}><sphereGeometry args={[0.06 * bs, 6, 6]} /><meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={3} /></mesh>
        </group>
      )}

      {/* HP bar */}
      {showHp && hpPct < 1 && (
        <>
          <mesh position={[0, 1.15 * bs, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.55, 0.09]} /><meshBasicMaterial color="#1e293b" /></mesh>
          <mesh position={[-0.275 * (1 - hpPct), 1.16 * bs, 0.001]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.55 * hpPct, 0.07]} /><meshBasicMaterial color={hpColor} /></mesh>
        </>
      )}
    </group>
  );
}

// ── Terrain ────────────────────────────────────────────────────────────────────
function BattleTerrain({ onPointerDown }: { onPointerDown: (e: any) => void }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]} receiveShadow onPointerDown={onPointerDown}>
      <planeGeometry args={[GRID, GRID, 1, 1]} />
      <meshStandardMaterial color="#22c55e" roughness={1} />
    </mesh>
  );
}

// ── Red flash zone for blocked deployment ──────────────────────────────────────
function BlockedFlash({ tiles }: { tiles: { x: number; z: number }[] }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 500);
    return () => clearTimeout(t);
  }, [tiles]);
  if (!visible || tiles.length === 0) return null;
  return (
    <>
      {tiles.map((tile, i) => (
        <mesh key={i} position={[T(tile.x) + 0.5, 0.05, T(tile.z) + 0.5]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial color="#ef4444" transparent opacity={0.55} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </>
  );
}

// ── BattleContent ──────────────────────────────────────────────────────────────
interface BattleContentProps {
  battleRef: React.RefObject<BattleState>;
  onTileClick: (tx: number, tz: number) => void;
  blockedFlashTiles: { x: number; z: number }[];
}

function BattleContent({ battleRef, onTileClick, blockedFlashTiles }: BattleContentProps) {
  const prevDefAtkRef = useRef<Map<string, number>>(new Map());
  const prevTroopAtkRef = useRef<Map<string, number>>(new Map());
  const prevHpRef = useRef<Map<string, number>>(new Map());
  const lastDamagedRef = useRef<Map<string, number>>(new Map());
  const buildingDamagedRef = useRef<Map<string, number>>(new Map());
  const [projectiles, setProjectiles] = useState<Projectile[]>([]);
  const [flashTroops, setFlashTroops] = useState<Set<string>>(new Set());
  const [, tick] = useState(0);

  // 500ms tick to re-render for HP bar fade
  useEffect(() => { const id = setInterval(() => tick(n => n + 1), 500); return () => clearInterval(id); }, []);

  useFrame(() => {
    const bs = battleRef.current;
    if (!bs) return;
    const now = Date.now();
    const newFlash = new Set<string>();

    for (const t of bs.troops) {
      const prev = prevHpRef.current.get(t.id) ?? t.maxHp;
      if (t.hp < prev && t.state !== 'DEAD') { newFlash.add(t.id); lastDamagedRef.current.set(t.id, now); }
      prevHpRef.current.set(t.id, t.hp);
    }
    for (const b of bs.buildings) {
      const prev = prevHpRef.current.get(b.id) ?? b.maxHp;
      if (b.hp < prev && !b.isDestroyed) buildingDamagedRef.current.set(b.id, now);
      prevHpRef.current.set(b.id, b.hp);
    }

    // Defense fires
    for (const def of bs.buildings) {
      if (!DEFENSE_TYPES.has(def.type) || def.isDestroyed || !def.currentTargetId) continue;
      const prevAt = prevDefAtkRef.current.get(def.id) ?? 0;
      if (def.lastAttackTime !== prevAt && def.lastAttackTime > 0) {
        prevDefAtkRef.current.set(def.id, def.lastAttackTime);
        const target = bs.troops.find(t => t.id === def.currentTargetId);
        if (target && target.state !== 'DEAD') {
          const s = BUILDING_STATS[def.type as BuildingType];
          const fx = T(def.position.x) + (s?.width ?? 1) / 2;
          const fz = T(def.position.z) + (s?.height ?? 1) / 2;
          const kind: ProjKind =
            def.type === BuildingType.CANNON ? 'cannonball' :
            def.type === BuildingType.TESLA_TOWER ? 'lightning' :
            def.type === BuildingType.ARCHER_TOWER ? 'arrow' :
            def.type === BuildingType.MORTAR ? 'mortar_shell' :
            def.type === BuildingType.AIR_DEFENSE ? 'rocket' :
            def.type === BuildingType.WIZARD_TOWER ? 'wiz_fireball' :
            'bomb';
          const fromY = def.type === BuildingType.TESLA_TOWER ? 2.4 : def.type === BuildingType.MORTAR ? 2.0 : def.type === BuildingType.WIZARD_TOWER ? 2.7 : 1.6;
          const projSpeed = kind === 'cannonball' ? 12 : kind === 'lightning' ? 60 : kind === 'mortar_shell' ? 6 : kind === 'rocket' ? 40 : kind === 'wiz_fireball' ? 22 : 24;
          const toY = target.canFly ? 3.2 : 0.5;
          setProjectiles(p => [...p, { id: `d-${def.id}-${now}-${Math.random()}`, kind, from: new THREE.Vector3(fx, fromY, fz), to: new THREE.Vector3(T(target.x), toY, T(target.z)), t: 0, speed: projSpeed }]);
          if (kind === 'cannonball') SFX.cannonball(); else if (kind === 'lightning') SFX.lightning(); else if (kind === 'mortar_shell') SFX.bomb(); else if (kind === 'rocket') SFX.arrow(); else if (kind === 'wiz_fireball') SFX.fireball(); else SFX.arrow();
        }
      }
    }

    // Troop ranged attacks
    for (const t of bs.troops) {
      if (t.state !== 'ATTACKING' || !t.targetBuildingId) continue;
      const isRanged = [TroopType.ARCHER, TroopType.BALLOON, TroopType.WIZARD].includes(t.type as TroopType);
      if (!isRanged) continue;
      const prevAt = prevTroopAtkRef.current.get(t.id) ?? 0;
      if (t.lastAttackTime !== prevAt && t.lastAttackTime > 0) {
        prevTroopAtkRef.current.set(t.id, t.lastAttackTime);
        const target = bs.buildings.find(b => b.id === t.targetBuildingId);
        if (target && !target.isDestroyed) {
          const s = BUILDING_STATS[target.type as BuildingType];
          const tx = T(target.position.x) + (s?.width ?? 1) / 2;
          const tz = T(target.position.z) + (s?.height ?? 1) / 2;
          const kind: ProjKind = t.type === TroopType.ARCHER ? 'arrow' : t.type === TroopType.BALLOON ? 'bomb' : 'fireball';
          const fromY = t.type === TroopType.BALLOON ? 3.2 : 0.65;
          setProjectiles(p => [...p, { id: `t-${t.id}-${now}-${Math.random()}`, kind, from: new THREE.Vector3(T(t.x), fromY, T(t.z)), to: new THREE.Vector3(tx, 0.5, tz), t: 0, speed: kind === 'arrow' ? 24 : kind === 'bomb' ? 8 : 20 }]);
          if (kind === 'bomb') SFX.bomb(); else if (kind === 'fireball') SFX.fireball(); else SFX.arrow();
        }
      }
    }

    // Melee swing sound
    for (const t of bs.troops) {
      if (!([TroopType.BARBARIAN, TroopType.GIANT, TroopType.WALL_BREAKER] as string[]).includes(t.type)) continue;
      const prevAt = prevTroopAtkRef.current.get(t.id + '_sfx') ?? 0;
      if (t.lastAttackTime !== prevAt && t.lastAttackTime > 0 && t.state === 'ATTACKING') {
        prevTroopAtkRef.current.set(t.id + '_sfx', t.lastAttackTime);
        SFX.sword();
      }
    }

    if (newFlash.size > 0) { setFlashTroops(new Set(newFlash)); setTimeout(() => setFlashTroops(new Set()), 120); }
  });

  const handlePointerDown = useCallback((e: any) => {
    e.stopPropagation();
    onTileClick((e.point as THREE.Vector3).x + GRID / 2, (e.point as THREE.Vector3).z + GRID / 2);
  }, [onTileClick]);

  const bs = battleRef.current;
  if (!bs) return null;
  const now = Date.now();
  const activeTroops = bs.troops.filter(t => t.state !== 'DEAD');

  return (
    <>
      <BattleTerrain onPointerDown={handlePointerDown} />

      {/* Buildings */}
      {bs.buildings.map(b => {
        if (b.isDestroyed) return null;
        const bStats = BUILDING_STATS[b.type as BuildingType];
        if (!bStats) return null;
        const cx = T(b.position.x) + bStats.width / 2;
        const cz = T(b.position.z) + bStats.height / 2;
        const isDefense = DEFENSE_TYPES.has(b.type);
        let rotY = 0;
        if (isDefense && b.currentTargetId) {
          const tgt = bs.troops.find(t => t.id === b.currentTargetId);
          if (tgt) rotY = Math.atan2(T(tgt.x) - cx, T(tgt.z) - cz);
        }
        const hpPct = b.hp / b.maxHp;
        const lastDmg = buildingDamagedRef.current.get(b.id) ?? 0;
        const showHp = hpPct < 1 && (now - lastDmg) < HP_SHOW_MS;
        return (
          <group key={b.id} position={[cx, 0, cz]} rotation={[0, rotY, 0]}>
            <Building3D type={b.type} level={b.level} isUpgrading={false} fillPercentage={0} />
            {showHp && (
              <>
                <mesh position={[0, 2.8, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[bStats.width * 0.9, 0.12]} /><meshBasicMaterial color="#1e293b" /></mesh>
                <mesh position={[-(bStats.width * 0.45) * (1 - hpPct), 2.81, 0.001]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[bStats.width * 0.9 * hpPct, 0.1]} /><meshBasicMaterial color={hpPct > 0.5 ? '#22c55e' : hpPct > 0.25 ? '#f59e0b' : '#ef4444'} /></mesh>
              </>
            )}
          </group>
        );
      })}

      {/* Troops */}
      {activeTroops.map(t => (
        <TroopMesh key={t.id} troop={t} flash={flashTroops.has(t.id)} showHp={(now - (lastDamagedRef.current.get(t.id) ?? 0)) < HP_SHOW_MS} battleRef={battleRef} />
      ))}

      {/* Projectiles */}
      {projectiles.map(p => <ProjMesh key={p.id} proj={p} onDone={(id) => setProjectiles(prev => prev.filter(x => x.id !== id))} />)}

      {/* Triggered traps */}
      {bs.traps.filter(t => t.isTriggered).map(t => (
        <mesh key={t.id} position={[T(t.position.x) + 0.5, 0.5, T(t.position.z) + 0.5]}>
          <sphereGeometry args={[0.8, 8, 8]} /><meshBasicMaterial color="#f97316" transparent opacity={0.7} />
        </mesh>
      ))}

      {/* Pending mortar shells - ground impact markers */}
      {bs.pendingShells.map((shell, i) => {
        const elapsed = now - (shell.landTime - 1000);
        const progress = Math.min(1, elapsed / 1000);
        if (progress < 0.8) return null; // Only show near impact
        return (
          <mesh key={`shell-${i}`} position={[T(shell.targetX), 0.05, T(shell.targetZ)]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[shell.splashRadius * 0.3, shell.splashRadius, 24]} />
            <meshBasicMaterial color="#ef4444" transparent opacity={0.4 * progress} side={THREE.DoubleSide} />
          </mesh>
        );
      })}

      {/* Active rage spells - purple disc */}
      {bs.activeSpells.filter(s => s.type === SpellType.RAGE).map(spell => {
        const age = (now - spell.startTime) / spell.duration;
        const fadeOut = age > 0.8 ? 1 - (age - 0.8) / 0.2 : 1;
        return (
          <group key={spell.id} position={[T(spell.x), 0.1, T(spell.z)]}>
            {/* Main disc */}
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[5, 48]} />
              <meshBasicMaterial color="#7c3aed" transparent opacity={0.15 * fadeOut} side={THREE.DoubleSide} />
            </mesh>
            {/* Edge ring - pulsing */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[5, 0.15, 8, 48]} />
              <meshStandardMaterial color="#a855f7" emissive="#a855f7" emissiveIntensity={2} transparent opacity={0.7 * fadeOut} />
            </mesh>
            {/* Inner glow ring */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[3.5, 0.08, 8, 48]} />
              <meshStandardMaterial color="#c084fc" emissive="#c084fc" emissiveIntensity={1.5} transparent opacity={0.4 * fadeOut} />
            </mesh>
          </group>
        );
      })}

      {/* Pending lightning strikes - dark cloud + bolt */}
      {bs.pendingLightning.map((strike, i) => {
        const timeUntil = strike.strikeTime - now;
        if (timeUntil > 200) {
          // Fluffy storm cloud - overlapping offset spheres flattened on y-axis
          const chargePulse = Math.sin(now * 0.015 + i * 2) * 0.5 + 0.5; // slow charge pulse per cloud
          return (
            <group key={`lt-${i}`} position={[T(strike.x), 6.5, T(strike.z)]}>
              {/* Cloud base / center */}
              <mesh scale={[1.8, 0.8, 1.4]}>
                <sphereGeometry args={[1, 16, 16]} />
                <meshStandardMaterial color="#2d2b55" roughness={0.9} transparent opacity={0.8} />
              </mesh>
              {/* Left puff */}
              <mesh position={[-1, -0.1, 0.2]} scale={[1.1, 0.8, 1.0]}>
                <sphereGeometry args={[1, 12, 12]} />
                <meshStandardMaterial color="#1f1d36" roughness={0.9} transparent opacity={0.85} />
              </mesh>
              {/* Right puff */}
              <mesh position={[1, -0.1, -0.2]} scale={[1.2, 0.8, 1.1]}>
                <sphereGeometry args={[1, 12, 12]} />
                <meshStandardMaterial color="#1f1d36" roughness={0.9} transparent opacity={0.85} />
              </mesh>
              {/* Front puff */}
              <mesh position={[0.2, -0.2, 0.8]} scale={[0.9, 0.7, 0.9]}>
                <sphereGeometry args={[1, 10, 10]} />
                <meshStandardMaterial color="#312d5a" roughness={0.9} transparent opacity={0.8} />
              </mesh>
              {/* Top center puff */}
              <mesh position={[0, 0.4, -0.1]} scale={[1.1, 0.7, 1.0]}>
                <sphereGeometry args={[1, 12, 12]} />
                <meshStandardMaterial color="#443e7a" roughness={0.8} transparent opacity={0.85} />
              </mesh>
              {/* Electric charge glow inside the cloud */}
              <mesh position={[0, 0, 0]} scale={[1.5, 0.7, 1.2]}>
                <sphereGeometry args={[0.9, 8, 8]} />
                <meshStandardMaterial color="#fef08a" emissive="#eab308" emissiveIntensity={chargePulse * 3} transparent opacity={0.25 + chargePulse * 0.15} />
              </mesh>
            </group>
          );
        } else if (timeUntil > -100) {
          // Show lightning bolt
          return (
            <group key={`lt-${i}`}>
              <mesh position={[T(strike.x), 3, T(strike.z)]}>
                <boxGeometry args={[0.15, 6, 0.15]} />
                <meshStandardMaterial color="#fbbf24" emissive="#fbbf24" emissiveIntensity={5} />
              </mesh>
              {/* Scorch mark */}
              <mesh position={[T(strike.x), 0.06, T(strike.z)]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[strike.radius, 24]} />
                <meshBasicMaterial color="#fbbf24" transparent opacity={0.5} side={THREE.DoubleSide} />
              </mesh>
            </group>
          );
        }
        return null;
      })}

      {/* Raged troop indicators */}
      {activeTroops.filter(t => (t.rageMultiplier ?? 1) > 1).map(t => (
        <mesh key={`rage-${t.id}`} position={[T(t.x), 0.05, T(t.z)]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.3, 0.5, 12]} />
          <meshBasicMaterial color="#a855f7" transparent opacity={0.6} side={THREE.DoubleSide} />
        </mesh>
      ))}

      {/* Blocked deployment flash */}
      <BlockedFlash tiles={blockedFlashTiles} />
    </>
  );
}

// ── Scene root ─────────────────────────────────────────────────────────────────
interface AttackScene3DProps {
  battleRef: React.RefObject<BattleState>;
  onDeploy: (tx: number, tz: number) => void;
  isSpellMode?: boolean;
}

// Exclusion radius: TH level × 10 tiles (all in grid coords 0..GRID)
function getTHExclusionInfo(buildings: BattleBuilding[]): { gx: number; gz: number; r: number } {
  const th = buildings.find(b => b.type === BuildingType.TOWN_HALL);
  if (!th) return { gx: GRID / 2, gz: GRID / 2, r: 15 };
  const s = BUILDING_STATS[BuildingType.TOWN_HALL];
  const gx = th.position.x + (s?.width ?? 4) / 2;
  const gz = th.position.z + (s?.height ?? 4) / 2;
  const r = 10 + th.level * 1.5;
  return { gx, gz, r };
}

// Visual deployment zone ring (positioned in world coords via T())
function DeployZoneRing({ buildings }: { buildings: BattleBuilding[] }) {
  const { gx, gz, r } = getTHExclusionInfo(buildings);
  const wx = T(gx);
  const wz = T(gz);
  return (
    <group position={[wx, 0.08, wz]}>
      {/* Subtle inner tint */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[r, 128]} />
        <meshBasicMaterial color="#ef4444" transparent opacity={0.06} side={THREE.DoubleSide} />
      </mesh>
      {/* Smooth 3D border ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r, 0.18, 8, 256]} />
        <meshBasicMaterial color="#ef4444" transparent opacity={0.6} />
      </mesh>
      {/* Outer green glow ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[r + 1, 0.8, 8, 256]} />
        <meshBasicMaterial color="#22c55e" transparent opacity={0.12} />
      </mesh>
    </group>
  );
}

export function AttackScene3D({ battleRef, onDeploy, isSpellMode }: AttackScene3DProps) {
  // handleTileClick receives grid coords (0..GRID) from BattleContent's handlePointerDown
  const handleTileClick = useCallback((gridX: number, gridZ: number) => {
    const bs = battleRef.current;
    if (!bs) return;

    // Compute TH exclusion zone in grid coords
    const { gx, gz, r } = getTHExclusionInfo(bs.buildings);
    const dx = gridX - gx;
    const dz = gridZ - gz;
    const distToTH = Math.sqrt(dx * dx + dz * dz);

    // Block if inside exclusion radius (unless casting a spell)
    if (!isSpellMode && distToTH < r) return;

    // Clamp to grid bounds and deploy at the exact clicked tile
    const ftx = Math.max(0, Math.min(GRID - 1, Math.floor(gridX)));
    const ftz = Math.max(0, Math.min(GRID - 1, Math.floor(gridZ)));
    SFX.deploy();
    onDeploy(ftx, ftz);
  }, [onDeploy, battleRef, isSpellMode]);

  return (
    <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, #4ab8e8 0%, #1a6fa8 45%, #0a1a3a 75%, #030510 100%)' }}>
      <Canvas shadows={{ type: THREE.PCFShadowMap }} dpr={[1, 1.5]} performance={{ min: 0.5 }} gl={{ localClippingEnabled: true }}>
        <OrthographicCamera makeDefault position={[-30, 30, -30]} zoom={25} near={-1000} far={2000} />
        <OrbitControls enableRotate enablePan enableZoom maxPolarAngle={Math.PI / 2.5} minPolarAngle={Math.PI / 6} minZoom={5} maxZoom={80} />
        <ambientLight intensity={1.4} color="#d4f0c0" />
        <directionalLight position={[20, 40, 10]} intensity={1.6} color="#fffbe8" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-30} shadow-camera-right={30} shadow-camera-top={30} shadow-camera-bottom={-30} shadow-bias={-0.0001} />
        <directionalLight position={[-15, 20, -20]} intensity={0.5} color="#a8e6cf" />
        <Environment3D />
        <fog attach="fog" args={['#7de8c8', 190, 550]} />
        <BattleContent battleRef={battleRef} onTileClick={handleTileClick} blockedFlashTiles={[]} />
        {/* Deployment zone visual */}
        {battleRef.current && !isSpellMode && <DeployZoneRing buildings={battleRef.current.buildings} />}
      </Canvas>
    </div>
  );
}
