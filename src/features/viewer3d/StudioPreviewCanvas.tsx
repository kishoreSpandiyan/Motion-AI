import { Component, memo, useMemo, useRef, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Grid, OrbitControls } from '@react-three/drei';
import { RotateCcw } from 'lucide-react';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { CharacterId, PoseFrame } from '@/types';
import { AnimatedSkeleton3D } from './AnimatedSkeleton3D';
import { ArticulatedCharacter3D } from './ArticulatedCharacter3D';
import { SkinnedCartoon3D } from './SkinnedCartoon3D';
import { computeSequenceBodyScale } from './skeletonMath';

interface StudioPreviewCanvasProps {
  frame: PoseFrame | null;
  sequenceFrames?: PoseFrame[];
  hasSequence: boolean;
  selectedCharacter: CharacterId;
  minVisibility: number;
  pixelRatioCap: number;
}

class ViewerErrorBoundary extends Component<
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

const DEFAULT_CAMERA_POS: [number, number, number] = [1.85, 1.55, 2.95];
const DEFAULT_TARGET: [number, number, number] = [0, 0.88, 0];

function characterLabel(characterId: CharacterId): string {
  if (characterId === 'robot') return 'Unit-M Robot';
  if (characterId === 'cartoon') return 'Shibu Cartoon';
  return 'Real 3D skeleton';
}

export const StudioPreviewCanvas = memo(function StudioPreviewCanvas({
  frame,
  sequenceFrames,
  hasSequence,
  selectedCharacter,
  minVisibility,
  pixelRatioCap,
}: StudioPreviewCanvasProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const bodyScale = useMemo(() => {
    if (!sequenceFrames || sequenceFrames.length === 0) return 1;
    return computeSequenceBodyScale(sequenceFrames, minVisibility);
  }, [sequenceFrames, minVisibility]);

  const hasValidFrame =
    frame !== null &&
    frame.detected &&
    frame.worldLandmarks.length === 33;

  const handleResetCamera = () => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.object.position.set(...DEFAULT_CAMERA_POS);
    controls.target.set(...DEFAULT_TARGET);
    controls.update();
  };

  return (
    <ViewerErrorBoundary
      fallback={
        <div className="flex h-full w-full items-center justify-center bg-surface/60 px-6 text-center text-xs text-muted-foreground">
          WebGL 3D preview is unavailable in this browser environment.
        </div>
      }
    >
      <div className="relative h-full w-full bg-[#FAF9FF]" data-testid="studio-3d-viewport">
        <Canvas
          shadows
          dpr={[1, Math.min(2, Math.max(1, pixelRatioCap))]}
          camera={{ position: DEFAULT_CAMERA_POS, fov: 38, near: 0.1, far: 40 }}
          gl={{ antialias: true, powerPreference: 'low-power' }}
        >
          <color attach="background" args={['#FAF9FF']} />
          <hemisphereLight args={['#FFFFFF', '#DDD6FE', 0.88]} />
          <directionalLight
            position={[3.2, 5.5, 3.8]}
            intensity={1.15}
            castShadow
            shadow-mapSize={[512, 512]}
            shadow-camera-near={0.5}
            shadow-camera-far={16}
            shadow-camera-left={-2.2}
            shadow-camera-right={2.2}
            shadow-camera-top={2.6}
            shadow-camera-bottom={-0.6}
            shadow-bias={-0.0005}
          />
          <directionalLight position={[-3.0, 2.5, -2.8]} intensity={0.5} color="#A78BFA" />

          {/* Grounded Shadow Catcher */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
            <planeGeometry args={[12, 12]} />
            <shadowMaterial transparent opacity={0.14} color="#4C1D95" />
          </mesh>

          <Grid
            args={[6, 6]}
            position={[0, 0, 0]}
            cellSize={0.5}
            cellThickness={0.6}
            cellColor="#DDD6FE"
            sectionSize={2}
            sectionThickness={1}
            sectionColor="#C4B5FD"
            fadeDistance={9}
            fadeStrength={1.25}
          />

          <ContactShadows
            position={[0, 0.002, 0]}
            opacity={0.22}
            scale={4}
            blur={2.2}
            far={2.6}
            resolution={256}
            frames={1}
            color="#4C1D95"
          />

          {selectedCharacter === 'skeleton' ? (
            <AnimatedSkeleton3D
              frame={hasValidFrame ? frame : null}
              scaleFactor={bodyScale}
              minVisibility={minVisibility}
            />
          ) : selectedCharacter === 'cartoon' ? (
            <SkinnedCartoon3D
              frame={hasValidFrame ? frame : null}
              minVisibility={minVisibility}
            />
          ) : (
            <ArticulatedCharacter3D
              style="robot"
              frame={hasValidFrame ? frame : null}
              minVisibility={minVisibility}
            />
          )}

          <OrbitControls
            ref={controlsRef}
            target={DEFAULT_TARGET}
            minDistance={1.1}
            maxDistance={7.5}
            maxPolarAngle={Math.PI / 2 - 0.03}
            enableDamping
            dampingFactor={0.08}
          />
        </Canvas>

        {/* Camera Reset Button */}
        <button
          type="button"
          onClick={handleResetCamera}
          aria-label="Reset 3D camera"
          title="Reset camera view"
          data-testid="reset-camera-btn"
          className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white/95 text-muted-foreground shadow-[var(--shadow-xs)] transition-colors hover:border-border-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        {/* Live Character / Tracking Status Chip */}
        {hasSequence && frame ? (
          <div
            className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-lg border border-border bg-white/95 px-2.5 py-1 text-[11px] font-medium text-foreground shadow-[var(--shadow-xs)]"
            data-testid="viewport-status-chip"
          >
            <span
              className={
                frame.interpolated
                  ? 'h-2 w-2 rounded-full bg-secondary'
                  : frame.detected
                    ? 'h-2 w-2 rounded-full bg-success'
                    : 'h-2 w-2 rounded-full bg-warning'
              }
              aria-hidden="true"
            />
            <span>
              {frame.interpolated
                ? `Interpolated · ${characterLabel(selectedCharacter)}`
                : frame.detected
                  ? characterLabel(selectedCharacter)
                  : 'Tracking lost'}
            </span>
          </div>
        ) : null}

        {/* Honest Empty Notice when no motion sequence exists */}
        {!hasSequence ? (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <div className="max-w-xs rounded-xl border border-border bg-white/95 px-4 py-3 shadow-[var(--shadow-sm)]">
              <p className="text-sm font-medium text-foreground">No motion generated yet</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Upload a video and click Generate Motion to animate real tracked characters.
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </ViewerErrorBoundary>
  );
});

export default StudioPreviewCanvas;
