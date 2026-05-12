import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface Particles3DProps {
  particles: { id: string; x: number; y: number; type: string; startTime: number }[];
}

const dummy = new THREE.Object3D();

export function Particles3D({ particles }: Particles3DProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const colors = useMemo(() => {
    return {
      gold: new THREE.Color('#fbbf24'),
      elixir: new THREE.Color('#d946ef'),
      build: new THREE.Color('#ffffff'),
    };
  }, []);

  useFrame((state) => {
    if (!meshRef.current) return;

    const now = Date.now();

    particles.forEach((p, i) => {
      const age = (now - p.startTime) / 1000; // age in seconds
      
      if (age < 1) {
        // Animate upwards and scale
        const yOffset = age * 2;
        const scale = Math.max(0, 1 - age); // shrink as it ages
        
        dummy.position.set(p.x, yOffset + 1, p.y);
        dummy.scale.set(scale, scale, scale);
        
        // Rotate
        dummy.rotation.y = age * Math.PI * 2;
        dummy.rotation.x = age * Math.PI;
        
        dummy.updateMatrix();
        meshRef.current!.setMatrixAt(i, dummy.matrix);
        
        // Set color
        const color = colors[p.type as keyof typeof colors] || colors.build;
        meshRef.current!.setColorAt(i, color);
      } else {
        // Hide
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        meshRef.current!.setMatrixAt(i, dummy.matrix);
      }
    });

    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, 200]}>
      <boxGeometry args={[0.3, 0.3, 0.3]} />
      <meshStandardMaterial emissiveIntensity={0.5} />
    </instancedMesh>
  );
}
