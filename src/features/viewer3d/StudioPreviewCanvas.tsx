import {
  Component,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Grid, Lightformer, OrbitControls } from '@react-three/drei';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { TOUCH, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { CharacterId, PoseFrame } from '@/types';
import { cn } from '@/lib/utils';
import { AnimatedSkeleton3D } from './AnimatedSkeleton3D';
import { ArticulatedCharacter3D } from './ArticulatedCharacter3D';
import { SkinnedAthlete3D } from './SkinnedAthlete3D';
import { SkinnedCartoon3D } from './SkinnedCartoon3D';
import { computeSequenceBodyScale } from './skeletonMath';
import {
  easeOutCubic,
  getCameraPoseForPreset,
  MAX_CAMERA_DISTANCE,
  MAX_POLAR_ANGLE,
  MIN_CAMERA_DISTANCE,
  MIN_POLAR_ANGLE,
  type CameraPresetId,
} from './cameraPresets';

export interface CameraSnapshot {
  position: [number, number, number];
  target: [number, number, number];
}

interface StudioPreviewCanvasProps {
  frame: PoseFrame | null;
  sequenceFrames?: PoseFrame[];
  hasSequence: boolean;
  selectedCharacter: CharacterId;
  minVisibility: number;
  pixelRatioCap: number;
  view360Active?: boolean;
  activePreset?: CameraPresetId | null;
  presetTrigger?: number;
  onSelectPreset?: (preset: CameraPresetId) => void;
  onUserOrbit?: () => void;
  /** Exposes a read-only getter for the live 3D camera pose (used by MP4 export). */
  onCameraSnapshotGetter?: (getter: () => CameraSnapshot) => void;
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

const VIEW_PRESETS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'front', label: 'Front' },
  { id: 'right', label: 'Right' },
  { id: 'back', label: 'Back' },
  { id: 'left', label: 'Left' },
];

function characterLabel(characterId: CharacterId): string {
  if (characterId === 'robot') return 'Unit-M Robot';
  if (characterId === 'cartoon') return 'Shibu Cartoon';
  if (characterId === 'realistic') return 'Realistic Human';
  return 'Real 3D skeleton';
}

interface CameraRigControllerProps {
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  targetPose: { position: [number, number, number]; target: [number, number, number] } | null;
  trigger: number;
  autoRotate: boolean;
  onUserStart: () => void;
}

/**
 * Smoothly transitions camera position & orbit target toward selected presets
 * without ever modifying skeleton or character transforms. Cancels immediately
 * when the user begins dragging, pinching, or scrolling.
 */
function CameraRigController({
  controlsRef,
  targetPose,
  trigger,
  autoRotate,
  onUserStart,
}: CameraRigControllerProps) {
  const animRef = useRef<{
    active: boolean;
    elapsed: number;
    duration: number;
    fromPos: Vector3;
    toPos: Vector3;
    fromTarget: Vector3;
    toTarget: Vector3;
  }>({
    active: false,
    elapsed: 0,
    duration: 0.42,
    fromPos: new Vector3(),
    toPos: new Vector3(),
    fromTarget: new Vector3(),
    toTarget: new Vector3(),
  });

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || !targetPose || trigger === 0) return;

    animRef.current.active = true;
    animRef.current.elapsed = 0;
    animRef.current.fromPos.copy(controls.object.position);
    animRef.current.toPos.set(...targetPose.position);
    animRef.current.fromTarget.copy(controls.target);
    animRef.current.toTarget.set(...targetPose.target);
  }, [controlsRef, targetPose, trigger]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const handleStart = () => {
      animRef.current.active = false;
      onUserStart();
    };
    controls.addEventListener('start', handleStart);
    return () => {
      controls.removeEventListener('start', handleStart);
    };
  }, [controlsRef, onUserStart]);

  useFrame((_, delta) => {
    const anim = animRef.current;
    const controls = controlsRef.current;
    if (!controls) return;

    if (anim.active) {
      anim.elapsed += Math.min(delta, 0.05);
      const t = Math.min(1, anim.elapsed / anim.duration);
      const eased = easeOutCubic(t);

      controls.object.position.lerpVectors(anim.fromPos, anim.toPos, eased);
      controls.target.lerpVectors(anim.fromTarget, anim.toTarget, eased);
      controls.update();

      if (t >= 1) {
        anim.active = false;
      }
      return;
    }

    if (autoRotate) {
      controls.update();
    }
  });

  return null;
}

export const StudioPreviewCanvas = memo(function StudioPreviewCanvas({
  frame,
  sequenceFrames,
  hasSequence,
  selectedCharacter,
  minVisibility,
  pixelRatioCap,
  view360Active = false,
  activePreset = null,
  presetTrigger = 0,
  onSelectPreset,
  onUserOrbit,
  onCameraSnapshotGetter,
}: StudioPreviewCanvasProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);

  useEffect(() => {
    if (!onCameraSnapshotGetter) return;
    onCameraSnapshotGetter(() => {
      const controls = controlsRef.current;
      if (controls) {
        const p = controls.object.position;
        const t = controls.target;
        return {
          position: [p.x, p.y, p.z],
          target: [t.x, t.y, t.z],
        };
      }
      return getCameraPoseForPreset(activePreset ?? 'default', selectedCharacter);
    });
  }, [onCameraSnapshotGetter, activePreset, selectedCharacter]);

  // Stop auto-rotation cleanly whenever 360° View is turned off or reset to default
  useEffect(() => {
    if (!view360Active && autoRotate) {
      setAutoRotate(false);
    }
  }, [view360Active, autoRotate]);

  useEffect(() => {
    if (activePreset === 'default' && presetTrigger > 0) {
      setAutoRotate(false);
    }
  }, [activePreset, presetTrigger]);

  const initialPose = useMemo(
    () => getCameraPoseForPreset('default', selectedCharacter),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const requestedPose = useMemo(() => {
    if (!activePreset) return null;
    return getCameraPoseForPreset(activePreset, selectedCharacter);
  }, [activePreset, selectedCharacter]);

  const bodyScale = useMemo(() => {
    if (!sequenceFrames || sequenceFrames.length === 0) return 1;
    return computeSequenceBodyScale(sequenceFrames, minVisibility);
  }, [sequenceFrames, minVisibility]);

  const hasValidFrame =
    frame !== null &&
    frame.detected &&
    frame.worldLandmarks.length === 33;

  const handleInternalReset = useCallback(() => {
    setAutoRotate(false);
    if (onSelectPreset) {
      onSelectPreset('default');
      return;
    }
    const controls = controlsRef.current;
    if (!controls) return;
    const pose = getCameraPoseForPreset('default', selectedCharacter);
    controls.object.position.set(...pose.position);
    controls.target.set(...pose.target);
    controls.update();
  }, [onSelectPreset, selectedCharacter]);

  const handleUserStart = useCallback(() => {
    onUserOrbit?.();
  }, [onUserOrbit]);

  const isAutoRotating = view360Active && autoRotate;

  return (
    <ViewerErrorBoundary
      fallback={
        <div className="flex h-full w-full items-center justify-center bg-surface/60 px-6 text-center text-xs text-muted-foreground">
          WebGL 3D preview is unavailable in this browser environment.
        </div>
      }
    >
      <div
        className="relative h-full w-full touch-none bg-[#FAF9FF]"
        data-testid="studio-3d-viewport"
      >
        <Canvas
          shadows
          dpr={[1, Math.min(2, Math.max(1, pixelRatioCap))]}
          camera={{ position: initialPose.position, fov: 38, near: 0.1, far: 40 }}
          gl={{ antialias: true, powerPreference: 'low-power' }}
        >
          <color attach="background" args={['#FAF9FF']} />
          <Environment resolution={128} frames={1}>
            <Lightformer intensity={1.6} position={[0, 6, 3]} scale={[8, 6, 1]} color="#FFFFFF" />
            <Lightformer intensity={1.0} position={[-5, 2.5, 4]} scale={[6, 5, 1]} color="#FFF8F2" />
            <Lightformer intensity={0.85} position={[5, 3, -3]} scale={[6, 5, 1]} color="#EDE9FE" />
            <Lightformer intensity={0.45} position={[0, -3, 0]} scale={[12, 12, 1]} rotation={[-Math.PI / 2, 0, 0]} color="#F5F3FF" />
          </Environment>
          <hemisphereLight args={['#FFFFFF', '#E5E0FF', 0.88]} />
          <directionalLight
            position={[3.0, 5.2, 4.0]}
            intensity={1.25}
            color="#FFFBF5"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-camera-near={0.5}
            shadow-camera-far={16}
            shadow-camera-left={-2.2}
            shadow-camera-right={2.2}
            shadow-camera-top={2.6}
            shadow-camera-bottom={-0.6}
            shadow-bias={-0.0004}
          />
          <directionalLight position={[-3.2, 2.6, 2.6]} intensity={0.42} color="#F8FAFC" />
          <directionalLight position={[-2.6, 2.8, -3.2]} intensity={0.56} color="#C4B5FD" />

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
          ) : selectedCharacter === 'realistic' ? (
            <SkinnedAthlete3D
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
            target={initialPose.target}
            minDistance={MIN_CAMERA_DISTANCE}
            maxDistance={MAX_CAMERA_DISTANCE}
            minPolarAngle={MIN_POLAR_ANGLE}
            maxPolarAngle={MAX_POLAR_ANGLE}
            enableRotate
            enableZoom
            enablePan={false}
            enableDamping
            dampingFactor={0.08}
            autoRotate={isAutoRotating}
            autoRotateSpeed={1.8}
            touches={{
              ONE: TOUCH.ROTATE,
              TWO: TOUCH.DOLLY_ROTATE,
            }}
          />

          <CameraRigController
            controlsRef={controlsRef}
            targetPose={requestedPose}
            trigger={presetTrigger}
            autoRotate={isAutoRotating}
            onUserStart={handleUserStart}
          />
        </Canvas>

        {/* Camera Reset Button (always accessible inside viewport) */}
        <button
          type="button"
          onClick={handleInternalReset}
          aria-label="Reset 3D camera"
          title="Reset camera view"
          data-testid="reset-camera-btn"
          className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white/95 text-muted-foreground shadow-[var(--shadow-xs)] transition-colors hover:border-border-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        {/* Interactive 360° Controls Overlay Bar */}
        {view360Active ? (
          <div
            className="absolute bottom-3 right-3 left-3 flex flex-wrap items-center justify-end gap-1.5 sm:left-auto"
            data-testid="view-360-bar"
          >
            <div
              role="group"
              aria-label="360 degree camera presets"
              className="inline-flex items-center rounded-lg border border-border bg-white/95 p-0.5 shadow-[var(--shadow-xs)] backdrop-blur-xs"
            >
              {VIEW_PRESETS.map((preset) => {
                const isSelected = activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setAutoRotate(false);
                      onSelectPreset?.(preset.id);
                    }}
                    aria-pressed={isSelected}
                    data-testid={`camera-preset-${preset.id}`}
                    className={cn(
                      'rounded-md px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isSelected
                        ? 'bg-primary text-white shadow-[var(--shadow-xs)]'
                        : 'text-muted-foreground hover:bg-surface hover:text-primary',
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setAutoRotate((prev) => !prev)}
              aria-pressed={autoRotate}
              aria-label={autoRotate ? 'Pause automatic 360 rotation' : 'Start automatic 360 rotation'}
              data-testid="auto-rotate-btn"
              className={cn(
                'inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium shadow-[var(--shadow-xs)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                autoRotate
                  ? 'border-primary bg-primary text-white'
                  : 'border-border bg-white/95 text-foreground hover:border-border-accent hover:text-primary',
              )}
            >
              {autoRotate ? (
                <>
                  <Pause className="h-3 w-3" aria-hidden="true" />
                  Auto
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" aria-hidden="true" />
                  Auto
                </>
              )}
            </button>
          </div>
        ) : null}

        {/* Live Character / Tracking Status Chip */}
        {hasSequence && frame ? (
          <div
            className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-lg border border-border bg-white/95 px-2.5 py-1 text-[11px] font-medium text-foreground shadow-[var(--shadow-xs)]"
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
