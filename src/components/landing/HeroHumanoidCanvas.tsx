import { Component, useMemo, useRef, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import type { Group } from 'three';

function usePrefersReducedMotion(): boolean {
  return useMemo(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);
}

/**
 * Original sculpted procedural humanoid robot rig built strictly from Three.js primitives.
 * Purely geometric & lightweight for smooth playback on integrated Intel i5 GPUs.
 */
function SculptedHumanoid({ reducedMotion }: { reducedMotion: boolean }) {
  const rootRef = useRef<Group>(null);
  const headRef = useRef<Group>(null);
  const torsoRef = useRef<Group>(null);
  const leftArmRef = useRef<Group>(null);
  const rightArmRef = useRef<Group>(null);
  const leftForearmRef = useRef<Group>(null);
  const rightForearmRef = useRef<Group>(null);

  const shellMat = useMemo(
    () => ({ color: '#FFFFFF', roughness: 0.28, metalness: 0.08 }),
    [],
  );
  const accentMat = useMemo(
    () => ({ color: '#7C3AED', roughness: 0.32, metalness: 0.22 }),
    [],
  );
  const jointMat = useMemo(
    () => ({ color: '#27272A', roughness: 0.45, metalness: 0.45 }),
    [],
  );
  const softVioletMat = useMemo(
    () => ({ color: '#A78BFA', roughness: 0.35, metalness: 0.15 }),
    [],
  );

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.getElapsedTime();

    if (rootRef.current) {
      rootRef.current.rotation.y = Math.sin(t * 0.45) * 0.18;
      rootRef.current.position.y = -0.96 + Math.sin(t * 1.4) * 0.02;
    }
    if (torsoRef.current) {
      torsoRef.current.rotation.x = Math.sin(t * 1.4) * 0.025;
      torsoRef.current.scale.set(
        1 + Math.sin(t * 1.4) * 0.012,
        1 + Math.sin(t * 1.4) * 0.014,
        1 + Math.sin(t * 1.4) * 0.012,
      );
    }
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.7) * 0.14;
      headRef.current.rotation.x = Math.sin(t * 1.1) * 0.045;
    }
    if (leftArmRef.current && rightArmRef.current) {
      // Negative Z swings left (-X) arm outward; positive Z swings right (+X) arm outward
      leftArmRef.current.rotation.z = -0.22 - Math.sin(t * 1.4) * 0.04;
      leftArmRef.current.rotation.x = Math.sin(t * 0.9) * 0.12;
      rightArmRef.current.rotation.z = 0.22 + Math.sin(t * 1.4) * 0.04;
      rightArmRef.current.rotation.x = -0.26 + Math.sin(t * 0.9 + Math.PI) * 0.1;
    }
    if (leftForearmRef.current && rightForearmRef.current) {
      leftForearmRef.current.rotation.x = -0.24 + Math.sin(t * 0.9) * 0.06;
      rightForearmRef.current.rotation.x = -0.62 + Math.sin(t * 1.1) * 0.08;
    }
  });

  return (
    <group ref={rootRef} position={[0, -0.96, 0]} scale={0.94}>
      {/* Pelvis / Hip core */}
      <mesh position={[0, 0.92, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.17, 0.14, 12, 24]} />
        <meshStandardMaterial {...shellMat} />
      </mesh>
      <mesh position={[0, 0.99, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.165, 0.018, 12, 32]} />
        <meshStandardMaterial {...accentMat} />
      </mesh>

      {/* Waist spine joint */}
      <mesh position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.095, 0.11, 0.16, 20]} />
        <meshStandardMaterial {...jointMat} />
      </mesh>

      {/* Upper Torso */}
      <group ref={torsoRef} position={[0, 1.38, 0]}>
        <mesh castShadow receiveShadow>
          <capsuleGeometry args={[0.23, 0.22, 16, 28]} />
          <meshStandardMaterial {...shellMat} />
        </mesh>

        {/* Chest emblem ring */}
        <mesh position={[0, 0.07, 0.225]}>
          <torusGeometry args={[0.065, 0.014, 12, 28]} />
          <meshStandardMaterial
            color="#7C3AED"
            emissive="#7C3AED"
            emissiveIntensity={0.4}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0, 0.07, 0.222]}>
          <circleGeometry args={[0.048, 24]} />
          <meshStandardMaterial
            color="#A78BFA"
            emissive="#A78BFA"
            emissiveIntensity={0.55}
          />
        </mesh>

        {/* Neck */}
        <mesh position={[0, 0.36, 0]}>
          <cylinderGeometry args={[0.058, 0.075, 0.14, 20]} />
          <meshStandardMaterial {...jointMat} />
        </mesh>

        {/* Head */}
        <group ref={headRef} position={[0, 0.56, 0]}>
          <mesh castShadow receiveShadow>
            <sphereGeometry args={[0.205, 32, 32]} />
            <meshStandardMaterial {...shellMat} />
          </mesh>
          {/* Face visor */}
          <mesh position={[0, 0.01, 0.135]} scale={[1.18, 0.62, 0.72]}>
            <sphereGeometry args={[0.135, 24, 24]} />
            <meshStandardMaterial color="#18181B" roughness={0.12} metalness={0.8} />
          </mesh>
          {/* Expressive violet eye indicators */}
          <mesh position={[-0.055, 0.015, 0.224]}>
            <sphereGeometry args={[0.022, 16, 16]} />
            <meshStandardMaterial
              color="#C4B5FD"
              emissive="#7C3AED"
              emissiveIntensity={1.1}
            />
          </mesh>
          <mesh position={[0.055, 0.015, 0.224]}>
            <sphereGeometry args={[0.022, 16, 16]} />
            <meshStandardMaterial
              color="#C4B5FD"
              emissive="#7C3AED"
              emissiveIntensity={1.1}
            />
          </mesh>
          {/* Ear accent pods */}
          <mesh position={[-0.21, 0.01, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.055, 0.055, 0.05, 20]} />
            <meshStandardMaterial {...accentMat} />
          </mesh>
          <mesh position={[0.21, 0.01, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.055, 0.055, 0.05, 20]} />
            <meshStandardMaterial {...accentMat} />
          </mesh>
        </group>

        {/* Left Shoulder & Arm */}
        <group ref={leftArmRef} position={[-0.32, 0.18, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.088, 20, 20]} />
            <meshStandardMaterial {...accentMat} />
          </mesh>
          <mesh position={[0, -0.2, 0]} castShadow>
            <capsuleGeometry args={[0.062, 0.24, 10, 20]} />
            <meshStandardMaterial {...shellMat} />
          </mesh>
          <group ref={leftForearmRef} position={[0, -0.39, 0]}>
            <mesh>
              <sphereGeometry args={[0.056, 18, 18]} />
              <meshStandardMaterial {...jointMat} />
            </mesh>
            <mesh position={[0, -0.18, 0]} castShadow>
              <capsuleGeometry args={[0.05, 0.22, 10, 20]} />
              <meshStandardMaterial {...shellMat} />
            </mesh>
            <mesh position={[0, -0.35, 0]} castShadow>
              <sphereGeometry args={[0.055, 16, 16]} />
              <meshStandardMaterial {...softVioletMat} />
            </mesh>
          </group>
        </group>

        {/* Right Shoulder & Arm */}
        <group ref={rightArmRef} position={[0.32, 0.18, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.088, 20, 20]} />
            <meshStandardMaterial {...accentMat} />
          </mesh>
          <mesh position={[0, -0.2, 0]} castShadow>
            <capsuleGeometry args={[0.062, 0.24, 10, 20]} />
            <meshStandardMaterial {...shellMat} />
          </mesh>
          <group ref={rightForearmRef} position={[0, -0.39, 0]}>
            <mesh>
              <sphereGeometry args={[0.056, 18, 18]} />
              <meshStandardMaterial {...jointMat} />
            </mesh>
            <mesh position={[0, -0.18, 0]} castShadow>
              <capsuleGeometry args={[0.05, 0.22, 10, 20]} />
              <meshStandardMaterial {...shellMat} />
            </mesh>
            <mesh position={[0, -0.35, 0]} castShadow>
              <sphereGeometry args={[0.055, 16, 16]} />
              <meshStandardMaterial {...softVioletMat} />
            </mesh>
          </group>
        </group>
      </group>

      {/* Left Leg */}
      <group position={[-0.125, 0.82, 0]}>
        <mesh>
          <sphereGeometry args={[0.075, 18, 18]} />
          <meshStandardMaterial {...jointMat} />
        </mesh>
        <mesh position={[-0.01, -0.22, 0]} castShadow>
          <capsuleGeometry args={[0.074, 0.28, 12, 20]} />
          <meshStandardMaterial {...shellMat} />
        </mesh>
        <mesh position={[-0.015, -0.43, 0]}>
          <sphereGeometry args={[0.066, 18, 18]} />
          <meshStandardMaterial {...accentMat} />
        </mesh>
        <mesh position={[-0.015, -0.63, 0]} castShadow>
          <capsuleGeometry args={[0.058, 0.26, 12, 20]} />
          <meshStandardMaterial {...shellMat} />
        </mesh>
        <mesh position={[-0.015, -0.81, 0.055]} castShadow>
          <boxGeometry args={[0.12, 0.065, 0.22]} />
          <meshStandardMaterial {...jointMat} />
        </mesh>
      </group>

      {/* Right Leg */}
      <group position={[0.125, 0.82, 0]}>
        <mesh>
          <sphereGeometry args={[0.075, 18, 18]} />
          <meshStandardMaterial {...jointMat} />
        </mesh>
        <mesh position={[0.01, -0.22, 0]} castShadow>
          <capsuleGeometry args={[0.074, 0.28, 12, 20]} />
          <meshStandardMaterial {...shellMat} />
        </mesh>
        <mesh position={[0.015, -0.43, 0]}>
          <sphereGeometry args={[0.066, 18, 18]} />
          <meshStandardMaterial {...accentMat} />
        </mesh>
        <mesh position={[0.015, -0.63, 0]} castShadow>
          <capsuleGeometry args={[0.058, 0.26, 12, 20]} />
          <meshStandardMaterial {...shellMat} />
        </mesh>
        <mesh position={[0.015, -0.81, 0.055]} castShadow>
          <boxGeometry args={[0.12, 0.065, 0.22]} />
          <meshStandardMaterial {...jointMat} />
        </mesh>
      </group>
    </group>
  );
}

/** Graceful fallback SVG humanoid if WebGL is unavailable or crashes */
function FallbackHumanoidGraphic() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-surface/60">
      <svg
        viewBox="0 0 240 280"
        className="h-64 w-64 text-primary"
        fill="none"
        aria-label="Procedural humanoid silhouette"
      >
        <circle cx="120" cy="54" r="24" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="3" />
        <rect x="103" y="47" width="34" height="14" rx="7" fill="#18181B" />
        <circle cx="113" cy="54" r="3" fill="#A78BFA" />
        <circle cx="127" cy="54" r="3" fill="#A78BFA" />
        <rect x="92" y="88" width="56" height="72" rx="26" fill="#FFFFFF" stroke="#DDD6FE" strokeWidth="3" />
        <circle cx="120" cy="116" r="8" fill="#A78BFA" stroke="#7C3AED" strokeWidth="3" />
        <circle cx="82" cy="100" r="10" fill="#7C3AED" />
        <circle cx="158" cy="100" r="10" fill="#7C3AED" />
        <path d="M82 106L68 158M158 106L172 158" stroke="#FFFFFF" strokeWidth="14" strokeLinecap="round" />
        <path d="M104 164L98 242M136 164L142 242" stroke="#FFFFFF" strokeWidth="16" strokeLinecap="round" />
        <circle cx="98" cy="204" r="8" fill="#7C3AED" />
        <circle cx="142" cy="204" r="8" fill="#7C3AED" />
        <ellipse cx="120" cy="256" rx="68" ry="10" fill="#EDE9FE" />
      </svg>
    </div>
  );
}

class CanvasErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function HeroHumanoidCanvas() {
  const reducedMotion = usePrefersReducedMotion();

  return (
    <CanvasErrorBoundary fallback={<FallbackHumanoidGraphic />}>
      <div
        className="relative h-full w-full select-none"
        role="img"
        aria-label="Interactive 3D procedural humanoid robot character preview"
      >
        <Canvas
          shadows
          dpr={[1, 1.5]}
          camera={{ position: [0.65, 0.52, 4.15], fov: 35 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        >
          <ambientLight intensity={0.68} />
          <directionalLight
            position={[3.5, 5, 4]}
            intensity={1.15}
            castShadow
            shadow-mapSize={[512, 512]}
          />
          <directionalLight position={[-3.5, 2.5, -2.5]} intensity={0.65} color="#A78BFA" />
          <pointLight position={[0, 1.2, 2.2]} intensity={0.35} color="#EDE9FE" />

          <Environment resolution={128} frames={1}>
            <Lightformer
              form="ring"
              intensity={1.4}
              position={[0, 5, 2]}
              scale={6}
              color="#FFFFFF"
            />
            <Lightformer
              form="circle"
              intensity={1.1}
              position={[-4, 2, 1]}
              scale={3}
              color="#DDD6FE"
            />
          </Environment>

          <SculptedHumanoid reducedMotion={reducedMotion} />

          {/* Clean grounded studio pedestal ring */}
          <mesh position={[0, -0.99, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.62, 0.011, 10, 72]} />
            <meshStandardMaterial color="#A78BFA" roughness={0.35} metalness={0.25} />
          </mesh>
          <mesh position={[0, -0.995, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.62, 0.85, 64]} />
            <meshStandardMaterial color="#EDE9FE" transparent opacity={0.5} />
          </mesh>

          <ContactShadows
            position={[0, -1.0, 0]}
            opacity={0.24}
            scale={3.6}
            blur={2.4}
            far={2.6}
            color="#4C1D95"
          />

          <OrbitControls
            target={[0, 0.05, 0]}
            enableZoom={false}
            enablePan={false}
            minPolarAngle={Math.PI / 2.6}
            maxPolarAngle={Math.PI / 1.85}
            rotateSpeed={0.55}
            dampingFactor={0.08}
            enableDamping
          />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
export default HeroHumanoidCanvas;
