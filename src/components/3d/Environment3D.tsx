import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

const GRASS_R = 108;
const SAND_R = 132;
const CLIFF_R = 148;

const TRAVEL_ROUTES = [
  { sx: -210, sz: -190, ex: 220, ez: 200, y: 20, speed: 6, scale: 34 },
  { sx: 190, sz: 180, ex: -200, ez: -185, y: 26, speed: 4.5, scale: 28 },
];

// Static clouds parked near the cliff ring
const STATIC_CLOUDS: { x: number; y: number; z: number; scale: number }[] = [
  { x: 155, y: 28, z: -40, scale: 30 },
  { x: -145, y: 24, z: 55, scale: 26 },
  { x: 30, y: 32, z: 160, scale: 36 },
  { x: -160, y: 22, z: -100, scale: 22 },
  { x: 100, y: 30, z: -150, scale: 28 },
];

function TravelingCloud({ route }: { route: typeof TRAVEL_ROUTES[0] }) {
  const groupRef = useRef<THREE.Group>(null);
  const tRef = useRef(Math.random()); // stagger start positions

  const dx = route.ex - route.sx;
  const dz = route.ez - route.sz;
  const totalDist = Math.sqrt(dx * dx + dz * dz);
  const dirX = dx / totalDist;
  const dirZ = dz / totalDist;

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    tRef.current += (delta * route.speed) / totalDist;
    if (tRef.current > 1) tRef.current -= 1;
    const t = tRef.current;
    groupRef.current.position.set(
      route.sx + dirX * t * totalDist,
      route.y,
      route.sz + dirZ * t * totalDist
    );
  });

  const s = route.scale;
  return (
    <group ref={groupRef} position={[route.sx, route.y, route.sz]}>
      <mesh scale={[s, s * 0.45, s * 0.65]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.88} />
      </mesh>
      <mesh position={[s * 0.48, s * 0.03, 0]} scale={[s * 0.62, s * 0.38, s * 0.52]}>
        <sphereGeometry args={[1, 7, 7]} />
        <meshBasicMaterial color="#f0f9ff" transparent opacity={0.82} />
      </mesh>
      <mesh position={[-s * 0.44, s * 0.02, 0]} scale={[s * 0.55, s * 0.34, s * 0.48]}>
        <sphereGeometry args={[1, 7, 7]} />
        <meshBasicMaterial color="#f0f9ff" transparent opacity={0.78} />
      </mesh>
      <mesh position={[0, -s * 0.16, 0]} scale={[s * 0.85, s * 0.25, s * 0.7]}>
        <sphereGeometry args={[1, 6, 6]} />
        <meshBasicMaterial color="#e8f5ff" transparent opacity={0.65} />
      </mesh>
    </group>
  );
}


export function Environment3D() {
  const totalTrees = 390;

  const treeData = useMemo(() => {
    const data = [];
    let i = 0;
    while (i < totalTrees) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 48 + Math.random() * (GRASS_R - 52);
      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance;
      const scale = 0.8 + Math.random() * 1.4;
      const rotY = Math.random() * Math.PI * 2;
      const rand = Math.random();
      let type = 0;
      if (rand > 0.35) type = 1;
      if (rand > 0.78) type = 2;
      data.push({ x, z, scale, rotY, type });
      i++;
    }
    return data;
  }, []);


  const cliffData = useMemo(() => {
    return [...Array(32)].map((_, i) => {
      const angle = (i / 32) * Math.PI * 2;
      const x = Math.cos(angle) * CLIFF_R;
      const z = Math.sin(angle) * CLIFF_R;
      const inGap = z < -60 && Math.abs(x) < 130;
      const height = 22 + ((i * 7 + 3) % 5) * 10;
      return { angle, x, z, height, inGap };
    });
  }, []);

  const oakTrunkRef = useRef<THREE.InstancedMesh>(null);
  const oakLeavesRef = useRef<THREE.InstancedMesh>(null);
  const pineTrunkRef = useRef<THREE.InstancedMesh>(null);
  const pineLeavesRef = useRef<THREE.InstancedMesh>(null);
  const bushRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (!oakTrunkRef.current || !oakLeavesRef.current || !pineTrunkRef.current || !pineLeavesRef.current || !bushRef.current) return;
    let oakIdx = 0, pineIdx = 0, bushIdx = 0;
    treeData.forEach((t) => {
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.rotation.set(0, t.rotY, 0);
      if (t.type === 0) {
        dummy.position.set(t.x, 0.9 * t.scale, t.z);
        dummy.updateMatrix();
        oakTrunkRef.current!.setMatrixAt(oakIdx, dummy.matrix);
        dummy.position.y = 2.6 * t.scale;
        dummy.updateMatrix();
        oakLeavesRef.current!.setMatrixAt(oakIdx, dummy.matrix);
        oakIdx++;
      } else if (t.type === 1) {
        dummy.position.set(t.x, 1.2 * t.scale, t.z);
        dummy.updateMatrix();
        pineTrunkRef.current!.setMatrixAt(pineIdx, dummy.matrix);
        dummy.position.y = 3.4 * t.scale;
        dummy.updateMatrix();
        pineLeavesRef.current!.setMatrixAt(pineIdx, dummy.matrix);
        pineIdx++;
      } else {
        dummy.position.set(t.x, 0.5 * t.scale, t.z);
        dummy.updateMatrix();
        bushRef.current!.setMatrixAt(bushIdx, dummy.matrix);
        bushIdx++;
      }
    });
    [oakTrunkRef, oakLeavesRef, pineTrunkRef, pineLeavesRef, bushRef].forEach(ref => {
      if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
    });
  }, [treeData, dummy]);

  const oakCount = treeData.filter(t => t.type === 0).length;
  const pineCount = treeData.filter(t => t.type === 1).length;
  const bushCount = treeData.filter(t => t.type === 2).length;

  const waveShader = (shader: THREE.WebGLProgramParametersWithUniforms) => {
    shader.uniforms.time = { value: 0 };
    shader.vertexShader = `uniform float time;\nvarying vec2 vWaterUv;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vWaterUv = uv;
      float wave = sin(position.x * 0.10 + time * 1.2) * cos(position.z * 0.10 + time * 0.9) * 0.6
                 + sin(position.x * 0.25 + time * 0.7) * cos(position.z * 0.20 + time * 1.0) * 0.28;
      transformed.y += wave;`
    );
    shader.fragmentShader = `varying vec2 vWaterUv;\n${shader.fragmentShader}`
      .replace('#include <common>', `#include <common>\nuniform float time;`)
      .replace(
        'vec4 diffuseColor = vec4( diffuse, opacity );',
        `float foamRaw = sin(vWaterUv.x * 55.0 + time * 2.5) * sin(vWaterUv.y * 55.0 + time * 1.8);
        float foamMask = smoothstep(0.78, 1.0, foamRaw);
        vec3 deepColor    = vec3(0.04, 0.22, 0.42);
        vec3 midColor     = vec3(0.07, 0.38, 0.60);
        vec3 shallowColor = vec3(0.10, 0.55, 0.72);
        float d = sin(vWaterUv.x * 8.0 + time * 0.3) * sin(vWaterUv.y * 8.0 + time * 0.2) * 0.5 + 0.5;
        vec3 waterColor = mix(deepColor, mix(midColor, shallowColor, d), d * 0.65);
        waterColor = mix(waterColor, vec3(0.85, 0.97, 1.0), foamMask * 0.55);
        vec4 diffuseColor = vec4(waterColor, opacity);`
      );
    const update = () => {
      shader.uniforms.time.value = performance.now() / 1000;
      requestAnimationFrame(update);
    };
    update();
  };

  return (
    <group>
      {/* Full animated ocean base */}
      <mesh position={[0, -0.8, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2000, 2000, 1, 1]} />
        <meshStandardMaterial color="#1e6b8c" roughness={0.12} metalness={0.1} />
      </mesh>

      {/* Glowing shallow water ring */}
      <mesh position={[0, -0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[SAND_R, SAND_R + 55, 80]} />
        <meshStandardMaterial color="#00e5cc" emissive="#00c9b1" emissiveIntensity={0.35} transparent opacity={0.65} roughness={0.1} />
      </mesh>
      <mesh position={[0, -0.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[SAND_R - 5, SAND_R + 18, 80]} />
        <meshStandardMaterial color="#80ffee" emissive="#40ffe0" emissiveIntensity={0.5} transparent opacity={0.5} roughness={0.05} />
      </mesh>
      <mesh position={[0, -0.38, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[SAND_R - 3, SAND_R + 8, 80]} />
        <meshBasicMaterial color="#e8fffc" transparent opacity={0.7} />
      </mesh>

      {/* Sandy beach ring */}
      <mesh position={[0, -0.3, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[GRASS_R - 2, SAND_R, 80]} />
        <meshStandardMaterial color="#d4aa6a" roughness={0.85} />
      </mesh>

      {/* Beach wedge at cliff gap */}
      {[...Array(8)].map((_, i) => {
        const spread = (i / 7) * 1.0 - 0.5;
        const bx = spread * 80;
        const bz = -(SAND_R + 10 + i * 5);
        return (
          <mesh key={`beach-${i}`} position={[bx, -0.32 - i * 0.01, bz]} rotation={[-Math.PI / 2, 0, spread * 0.18]} receiveShadow>
            <planeGeometry args={[38 - i * 2, 22]} />
            <meshStandardMaterial color="#302513" roughness={0.85} />
          </mesh>
        );
      })}

      {/* Grass edge + main grass */}
      <mesh position={[0, -0.22, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[GRASS_R, 80]} />
        <meshStandardMaterial color="#7ec850" roughness={1} />
      </mesh>
      <mesh position={[0, -0.18, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[GRASS_R - 8, 80]} />
        <meshStandardMaterial color="#3bbd4a" roughness={0.9} />
      </mesh>

      {/* Rocky cliffs */}
      <group>
        {cliffData.map((c, i) => {
          if (c.inGap) return null;
          return (
            <group key={i}>
              <mesh position={[c.x, c.height / 2 - 1, c.z]} rotation={[0, -c.angle, 0]}>
                <boxGeometry args={[38, c.height, 28]} />
                <meshStandardMaterial color="#9a9485" roughness={0.88} />
              </mesh>
              <mesh position={[c.x, c.height - 1.5, c.z]} rotation={[0, -c.angle, 0]}>
                <boxGeometry args={[38, 5, 28]} />
                <meshStandardMaterial color="#6b8c5a" emissive="#2a5c1a" emissiveIntensity={0.25} roughness={0.85} />
              </mesh>
              <mesh position={[c.x * 0.93, c.height / 2, c.z * 0.93]} rotation={[0, -c.angle, 0]}>
                <boxGeometry args={[30, c.height * 0.65, 5]} />
                <meshStandardMaterial color="#b8ae9e" roughness={0.75} />
              </mesh>
              <mesh position={[c.x * 0.97, c.height * 0.35, c.z * 0.97]} rotation={[0, -c.angle + 0.15, 0]}>
                <boxGeometry args={[4, c.height * 0.5, 3]} />
                <meshStandardMaterial color="#4a3e30" roughness={1} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Village Boundary Wall */}
      <group>
        {[-44, 44].map(x => (
          <mesh key={`vwx-${x}`} position={[x, 0.4, 0]} receiveShadow>
            <boxGeometry args={[0.4, 0.8, 88]} />
            <meshStandardMaterial color="#6b3a1f" />
          </mesh>
        ))}
        {[-44, 44].map(z => (
          <mesh key={`vwz-${z}`} position={[0, 0.4, z]} receiveShadow>
            <boxGeometry args={[88, 0.8, 0.4]} />
            <meshStandardMaterial color="#6b3a1f" />
          </mesh>
        ))}
      </group>


      {/* Traveling clouds — diagonal routes across island */}
      {TRAVEL_ROUTES.map((route, i) => (
        <TravelingCloud key={i} route={route} />
      ))}

      {/* Static clouds near cliff ring */}
      {STATIC_CLOUDS.map((c, i) => (
        <group key={`sc-${i}`} position={[c.x, c.y, c.z]}>
          <mesh scale={[c.scale, c.scale * 0.45, c.scale * 0.65]}>
            <sphereGeometry args={[1, 7, 7]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.85} />
          </mesh>
          <mesh position={[c.scale * 0.48, c.scale * 0.03, 0]} scale={[c.scale * 0.6, c.scale * 0.36, c.scale * 0.5]}>
            <sphereGeometry args={[1, 6, 6]} />
            <meshBasicMaterial color="#f0f9ff" transparent opacity={0.78} />
          </mesh>
          <mesh position={[-c.scale * 0.42, c.scale * 0.02, 0]} scale={[c.scale * 0.52, c.scale * 0.32, c.scale * 0.46]}>
            <sphereGeometry args={[1, 6, 6]} />
            <meshBasicMaterial color="#f0f9ff" transparent opacity={0.72} />
          </mesh>
        </group>
      ))}

      {/* Trees */}
      <instancedMesh ref={oakTrunkRef} args={[undefined, undefined, oakCount]} castShadow>
        <cylinderGeometry args={[0.4, 0.65, 2.2, 8]} />
        <meshStandardMaterial color="#6b3a1f" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={oakLeavesRef} args={[undefined, undefined, oakCount]} castShadow>
        <sphereGeometry args={[2.0, 8, 8]} />
        <meshStandardMaterial color="#2f8c1e" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={pineTrunkRef} args={[undefined, undefined, pineCount]} castShadow>
        <cylinderGeometry args={[0.28, 0.48, 2.8, 6]} />
        <meshStandardMaterial color="#5a3210" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={pineLeavesRef} args={[undefined, undefined, pineCount]} castShadow>
        <coneGeometry args={[1.9, 4.5, 6]} />
        <meshStandardMaterial color="#0f6b2a" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={bushRef} args={[undefined, undefined, bushCount]} castShadow>
        <sphereGeometry args={[1.1, 7, 7]} />
        <meshStandardMaterial color="#3a7d1e" roughness={1} />
      </instancedMesh>
    </group>
  );
}
