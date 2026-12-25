import { useLayoutEffect, useMemo, useRef } from 'react';
import { Box3, type Group } from 'three';
import type { PoseFrame } from '@/types';
import {
  retargetPoseFrame,
  type HumanoidBoneName,
  type RetargetedPose,
} from '@/features/retargeting';

export type ArticulatedCharacterStyle = 'robot' | 'cartoon';

interface ArticulatedCharacter3DProps {
  style: ArticulatedCharacterStyle;
  frame: PoseFrame | null;
  minVisibility: number;
}

interface RigProportions {
  pelvisY: number;
  hipSpread: number;
  spineLen: number;
  shoulderSpread: number;
  shoulderY: number;
  upperArmLen: number;
  foreArmLen: number;
  upperLegLen: number;
  lowerLegLen: number;
  headOffsetY: number;
}

const PROPORTIONS: Record<ArticulatedCharacterStyle, RigProportions> = {
  robot: {
    pelvisY: 0.9,
    hipSpread: 0.125,
    spineLen: 0.48,
    shoulderSpread: 0.255,
    shoulderY: 0.42,
    upperArmLen: 0.3,
    foreArmLen: 0.28,
    upperLegLen: 0.42,
    lowerLegLen: 0.42,
    headOffsetY: 0.56,
  },
  cartoon: {
    pelvisY: 0.78,
    hipSpread: 0.115,
    spineLen: 0.42,
    shoulderSpread: 0.23,
    shoulderY: 0.35,
    upperArmLen: 0.26,
    foreArmLen: 0.24,
    upperLegLen: 0.35,
    lowerLegLen: 0.36,
    headOffsetY: 0.52,
  },
};

function applyPoseToBones(
  bones: Partial<Record<HumanoidBoneName, Group | null>>,
  pose: RetargetedPose,
): void {
  (Object.keys(pose.localRotations) as HumanoidBoneName[]).forEach((name) => {
    const node = bones[name];
    if (!node) return;
    const q = pose.localRotations[name];
    node.quaternion.set(q.x, q.y, q.z, q.w);
  });
}

/**
 * Original articulated humanoid character rig supporting both Unit-M Robot and Pipo Cartoon.
 * Both share the exact standardized bone hierarchy:
 *   Hips -> Spine -> Head
 *        -> Spine -> LeftUpperArm -> LeftForeArm
 *        -> Spine -> RightUpperArm -> RightForeArm
 *        -> LeftUpperLeg -> LeftLowerLeg -> LeftFoot
 *        -> RightUpperLeg -> RightLowerLeg -> RightFoot
 * Driven 100% by real quaternion-retargeted MediaPipe 3D world landmarks.
 */
export function ArticulatedCharacter3D({
  style,
  frame,
  minVisibility,
}: ArticulatedCharacter3DProps) {
  const rootRef = useRef<Group>(null);
  const hipsRef = useRef<Group>(null);
  const spineRef = useRef<Group>(null);
  const headRef = useRef<Group>(null);
  const leftUpperArmRef = useRef<Group>(null);
  const leftForeArmRef = useRef<Group>(null);
  const rightUpperArmRef = useRef<Group>(null);
  const rightForeArmRef = useRef<Group>(null);
  const leftUpperLegRef = useRef<Group>(null);
  const leftLowerLegRef = useRef<Group>(null);
  const leftFootRef = useRef<Group>(null);
  const rightUpperLegRef = useRef<Group>(null);
  const rightLowerLegRef = useRef<Group>(null);
  const rightFootRef = useRef<Group>(null);

  const dims = PROPORTIONS[style];
  const scratchBox = useMemo(() => new Box3(), []);

  const pose = useMemo(() => retargetPoseFrame(frame, minVisibility), [frame, minVisibility]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const hips = hipsRef.current;
    if (!root || !hips) return;

    if (!pose) {
      root.visible = false;
      return;
    }

    root.visible = true;
    root.position.set(0, 0, 0);
    hips.position.set(0, dims.pelvisY, 0);

    applyPoseToBones(
      {
        hips: hipsRef.current,
        spine: spineRef.current,
        head: headRef.current,
        leftUpperArm: leftUpperArmRef.current,
        leftForeArm: leftForeArmRef.current,
        rightUpperArm: rightUpperArmRef.current,
        rightForeArm: rightForeArmRef.current,
        leftUpperLeg: leftUpperLegRef.current,
        leftLowerLeg: leftLowerLegRef.current,
        leftFoot: leftFootRef.current,
        rightUpperLeg: rightUpperLegRef.current,
        rightLowerLeg: rightLowerLegRef.current,
        rightFoot: rightFootRef.current,
      },
      pose,
    );

    // Update world matrices and seat the lowest posed vertex squarely on ground plane y = 0
    root.updateMatrixWorld(true);
    scratchBox.setFromObject(root);
    if (Number.isFinite(scratchBox.min.y)) {
      root.position.y = -scratchBox.min.y;
    }
  }, [pose, dims.pelvisY, scratchBox, style]);

  const isRobot = style === 'robot';

  return (
    <group ref={rootRef} name={`articulated-${style}-character`}>
      {/* Hips (Root bone) */}
      <group ref={hipsRef} position={[0, dims.pelvisY, 0]} name="bone_hips">
        {isRobot ? (
          <>
            <mesh castShadow receiveShadow>
              <capsuleGeometry args={[0.145, 0.12, 10, 20]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.28} metalness={0.08} />
            </mesh>
            <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.145, 0.016, 10, 28]} />
              <meshStandardMaterial color="#7C3AED" roughness={0.32} metalness={0.22} />
            </mesh>
          </>
        ) : (
          <mesh castShadow receiveShadow>
            <sphereGeometry args={[0.165, 22, 22]} />
            <meshStandardMaterial color="#7C3AED" roughness={0.5} metalness={0.04} />
          </mesh>
        )}

        {/* Spine -> Head & Arms */}
        <group ref={spineRef} position={[0, 0.08, 0]} name="bone_spine">
          {isRobot ? (
            <group position={[0, dims.spineLen * 0.52, 0]}>
              <mesh castShadow receiveShadow>
                <capsuleGeometry args={[0.195, 0.2, 12, 24]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.26} metalness={0.1} />
              </mesh>
              <mesh position={[0, 0.05, 0.192]}>
                <torusGeometry args={[0.055, 0.012, 10, 24]} />
                <meshStandardMaterial
                  color="#7C3AED"
                  emissive="#7C3AED"
                  emissiveIntensity={0.35}
                  roughness={0.25}
                />
              </mesh>
              <mesh position={[0, 0.05, 0.19]}>
                <circleGeometry args={[0.04, 20]} />
                <meshStandardMaterial
                  color="#A78BFA"
                  emissive="#A78BFA"
                  emissiveIntensity={0.5}
                />
              </mesh>
            </group>
          ) : (
            <group position={[0, dims.spineLen * 0.45, 0]}>
              <mesh castShadow receiveShadow scale={[1.05, 1.12, 0.92]}>
                <sphereGeometry args={[0.205, 24, 24]} />
                <meshStandardMaterial color="#7C3AED" roughness={0.52} metalness={0.04} />
              </mesh>
              <mesh position={[0, -0.02, 0.145]} scale={[0.72, 0.82, 0.5]}>
                <sphereGeometry args={[0.15, 20, 20]} />
                <meshStandardMaterial color="#F5F3FF" roughness={0.6} />
              </mesh>
            </group>
          )}

          {/* Head */}
          <group ref={headRef} position={[0, dims.headOffsetY, 0]} name="bone_head">
            {isRobot ? (
              <group position={[0, 0.11, 0]}>
                <mesh position={[0, -0.1, 0]}>
                  <cylinderGeometry args={[0.052, 0.068, 0.12, 16]} />
                  <meshStandardMaterial color="#27272A" roughness={0.45} metalness={0.45} />
                </mesh>
                <mesh castShadow receiveShadow>
                  <sphereGeometry args={[0.165, 26, 26]} />
                  <meshStandardMaterial color="#FFFFFF" roughness={0.26} metalness={0.08} />
                </mesh>
                <mesh position={[0, 0.01, 0.11]} scale={[1.15, 0.6, 0.7]}>
                  <sphereGeometry args={[0.11, 20, 20]} />
                  <meshStandardMaterial color="#18181B" roughness={0.14} metalness={0.78} />
                </mesh>
                <mesh position={[-0.045, 0.012, 0.18]}>
                  <sphereGeometry args={[0.018, 12, 12]} />
                  <meshStandardMaterial color="#C4B5FD" emissive="#7C3AED" emissiveIntensity={1.1} />
                </mesh>
                <mesh position={[0.045, 0.012, 0.18]}>
                  <sphereGeometry args={[0.018, 12, 12]} />
                  <meshStandardMaterial color="#C4B5FD" emissive="#7C3AED" emissiveIntensity={1.1} />
                </mesh>
                <mesh position={[-0.17, 0.01, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.046, 0.046, 0.042, 16]} />
                  <meshStandardMaterial color="#7C3AED" roughness={0.32} metalness={0.22} />
                </mesh>
                <mesh position={[0.17, 0.01, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.046, 0.046, 0.042, 16]} />
                  <meshStandardMaterial color="#7C3AED" roughness={0.32} metalness={0.22} />
                </mesh>
              </group>
            ) : (
              <group position={[0, 0.14, 0]}>
                <mesh castShadow receiveShadow>
                  <sphereGeometry args={[0.215, 28, 28]} />
                  <meshStandardMaterial color="#FFFFFF" roughness={0.48} />
                </mesh>
                {/* Cute ears */}
                <mesh position={[-0.16, 0.14, 0]} castShadow>
                  <sphereGeometry args={[0.072, 16, 16]} />
                  <meshStandardMaterial color="#A78BFA" roughness={0.55} />
                </mesh>
                <mesh position={[0.16, 0.14, 0]} castShadow>
                  <sphereGeometry args={[0.072, 16, 16]} />
                  <meshStandardMaterial color="#A78BFA" roughness={0.55} />
                </mesh>
                {/* Eyes */}
                <mesh position={[-0.068, 0.02, 0.19]}>
                  <sphereGeometry args={[0.026, 14, 14]} />
                  <meshStandardMaterial color="#18181B" roughness={0.2} />
                </mesh>
                <mesh position={[0.068, 0.02, 0.19]}>
                  <sphereGeometry args={[0.026, 14, 14]} />
                  <meshStandardMaterial color="#18181B" roughness={0.2} />
                </mesh>
                {/* Nose accent */}
                <mesh position={[0, -0.025, 0.205]}>
                  <sphereGeometry args={[0.024, 12, 12]} />
                  <meshStandardMaterial color="#7C3AED" roughness={0.4} />
                </mesh>
                {/* Subtle rosy cheeks */}
                <mesh position={[-0.115, -0.03, 0.165]}>
                  <sphereGeometry args={[0.026, 12, 12]} />
                  <meshStandardMaterial color="#DDD6FE" roughness={0.65} />
                </mesh>
                <mesh position={[0.115, -0.03, 0.165]}>
                  <sphereGeometry args={[0.026, 12, 12]} />
                  <meshStandardMaterial color="#DDD6FE" roughness={0.65} />
                </mesh>
              </group>
            )}
          </group>

          {/* Left Arm */}
          <group
            ref={leftUpperArmRef}
            position={[dims.shoulderSpread, dims.shoulderY, 0]}
            name="bone_leftUpperArm"
          >
            <mesh castShadow>
              <sphereGeometry args={[isRobot ? 0.074 : 0.078, 16, 16]} />
              <meshStandardMaterial
                color={isRobot ? '#7C3AED' : '#A78BFA'}
                roughness={isRobot ? 0.32 : 0.55}
                metalness={isRobot ? 0.22 : 0.04}
              />
            </mesh>
            <mesh position={[0, -dims.upperArmLen * 0.5, 0]} castShadow>
              <capsuleGeometry args={[isRobot ? 0.05 : 0.062, dims.upperArmLen * 0.65, 8, 16]} />
              <meshStandardMaterial
                color={isRobot ? '#FFFFFF' : '#A78BFA'}
                roughness={isRobot ? 0.28 : 0.55}
                metalness={isRobot ? 0.08 : 0.04}
              />
            </mesh>
            <group ref={leftForeArmRef} position={[0, -dims.upperArmLen, 0]} name="bone_leftForeArm">
              <mesh>
                <sphereGeometry args={[isRobot ? 0.048 : 0.054, 14, 14]} />
                <meshStandardMaterial color={isRobot ? '#27272A' : '#7C3AED'} roughness={0.45} />
              </mesh>
              <mesh position={[0, -dims.foreArmLen * 0.5, 0]} castShadow>
                <capsuleGeometry args={[isRobot ? 0.042 : 0.052, dims.foreArmLen * 0.65, 8, 16]} />
                <meshStandardMaterial
                  color={isRobot ? '#FFFFFF' : '#A78BFA'}
                  roughness={isRobot ? 0.28 : 0.55}
                />
              </mesh>
              <mesh position={[0, -dims.foreArmLen, 0]} castShadow>
                <sphereGeometry args={[isRobot ? 0.05 : 0.06, 14, 14]} />
                <meshStandardMaterial color={isRobot ? '#A78BFA' : '#FFFFFF'} roughness={0.4} />
              </mesh>
            </group>
          </group>

          {/* Right Arm */}
          <group
            ref={rightUpperArmRef}
            position={[-dims.shoulderSpread, dims.shoulderY, 0]}
            name="bone_rightUpperArm"
          >
            <mesh castShadow>
              <sphereGeometry args={[isRobot ? 0.074 : 0.078, 16, 16]} />
              <meshStandardMaterial
                color={isRobot ? '#7C3AED' : '#A78BFA'}
                roughness={isRobot ? 0.32 : 0.55}
                metalness={isRobot ? 0.22 : 0.04}
              />
            </mesh>
            <mesh position={[0, -dims.upperArmLen * 0.5, 0]} castShadow>
              <capsuleGeometry args={[isRobot ? 0.05 : 0.062, dims.upperArmLen * 0.65, 8, 16]} />
              <meshStandardMaterial
                color={isRobot ? '#FFFFFF' : '#A78BFA'}
                roughness={isRobot ? 0.28 : 0.55}
                metalness={isRobot ? 0.08 : 0.04}
              />
            </mesh>
            <group ref={rightForeArmRef} position={[0, -dims.upperArmLen, 0]} name="bone_rightForeArm">
              <mesh>
                <sphereGeometry args={[isRobot ? 0.048 : 0.054, 14, 14]} />
                <meshStandardMaterial color={isRobot ? '#27272A' : '#7C3AED'} roughness={0.45} />
              </mesh>
              <mesh position={[0, -dims.foreArmLen * 0.5, 0]} castShadow>
                <capsuleGeometry args={[isRobot ? 0.042 : 0.052, dims.foreArmLen * 0.65, 8, 16]} />
                <meshStandardMaterial
                  color={isRobot ? '#FFFFFF' : '#A78BFA'}
                  roughness={isRobot ? 0.28 : 0.55}
                />
              </mesh>
              <mesh position={[0, -dims.foreArmLen, 0]} castShadow>
                <sphereGeometry args={[isRobot ? 0.05 : 0.06, 14, 14]} />
                <meshStandardMaterial color={isRobot ? '#A78BFA' : '#FFFFFF'} roughness={0.4} />
              </mesh>
            </group>
          </group>
        </group>

        {/* Left Leg */}
        <group
          ref={leftUpperLegRef}
          position={[dims.hipSpread, -0.06, 0]}
          name="bone_leftUpperLeg"
        >
          <mesh>
            <sphereGeometry args={[isRobot ? 0.068 : 0.078, 14, 14]} />
            <meshStandardMaterial color={isRobot ? '#27272A' : '#7C3AED'} roughness={0.45} />
          </mesh>
          <mesh position={[0, -dims.upperLegLen * 0.5, 0]} castShadow>
            <capsuleGeometry args={[isRobot ? 0.062 : 0.075, dims.upperLegLen * 0.65, 10, 18]} />
            <meshStandardMaterial
              color={isRobot ? '#FFFFFF' : '#A78BFA'}
              roughness={isRobot ? 0.28 : 0.55}
            />
          </mesh>
          <group ref={leftLowerLegRef} position={[0, -dims.upperLegLen, 0]} name="bone_leftLowerLeg">
            <mesh>
              <sphereGeometry args={[isRobot ? 0.058 : 0.064, 14, 14]} />
              <meshStandardMaterial color={isRobot ? '#7C3AED' : '#7C3AED'} roughness={0.38} />
            </mesh>
            <mesh position={[0, -dims.lowerLegLen * 0.5, 0]} castShadow>
              <capsuleGeometry args={[isRobot ? 0.05 : 0.064, dims.lowerLegLen * 0.65, 10, 18]} />
              <meshStandardMaterial
                color={isRobot ? '#FFFFFF' : '#A78BFA'}
                roughness={isRobot ? 0.28 : 0.55}
              />
            </mesh>
            <group ref={leftFootRef} position={[0, -dims.lowerLegLen, 0]} name="bone_leftFoot">
              {isRobot ? (
                <mesh position={[0, -0.025, 0.05]} castShadow receiveShadow>
                  <boxGeometry args={[0.11, 0.058, 0.2]} />
                  <meshStandardMaterial color="#18181B" roughness={0.45} metalness={0.3} />
                </mesh>
              ) : (
                <mesh position={[0, -0.02, 0.055]} scale={[0.85, 0.55, 1.25]} castShadow receiveShadow>
                  <sphereGeometry args={[0.088, 16, 16]} />
                  <meshStandardMaterial color="#18181B" roughness={0.48} />
                </mesh>
              )}
            </group>
          </group>
        </group>

        {/* Right Leg */}
        <group
          ref={rightUpperLegRef}
          position={[-dims.hipSpread, -0.06, 0]}
          name="bone_rightUpperLeg"
        >
          <mesh>
            <sphereGeometry args={[isRobot ? 0.068 : 0.078, 14, 14]} />
            <meshStandardMaterial color={isRobot ? '#27272A' : '#7C3AED'} roughness={0.45} />
          </mesh>
          <mesh position={[0, -dims.upperLegLen * 0.5, 0]} castShadow>
            <capsuleGeometry args={[isRobot ? 0.062 : 0.075, dims.upperLegLen * 0.65, 10, 18]} />
            <meshStandardMaterial
              color={isRobot ? '#FFFFFF' : '#A78BFA'}
              roughness={isRobot ? 0.28 : 0.55}
            />
          </mesh>
          <group ref={rightLowerLegRef} position={[0, -dims.upperLegLen, 0]} name="bone_rightLowerLeg">
            <mesh>
              <sphereGeometry args={[isRobot ? 0.058 : 0.064, 14, 14]} />
              <meshStandardMaterial color={isRobot ? '#7C3AED' : '#7C3AED'} roughness={0.38} />
            </mesh>
            <mesh position={[0, -dims.lowerLegLen * 0.5, 0]} castShadow>
              <capsuleGeometry args={[isRobot ? 0.05 : 0.064, dims.lowerLegLen * 0.65, 10, 18]} />
              <meshStandardMaterial
                color={isRobot ? '#FFFFFF' : '#A78BFA'}
                roughness={isRobot ? 0.28 : 0.55}
              />
            </mesh>
            <group ref={rightFootRef} position={[0, -dims.lowerLegLen, 0]} name="bone_rightFoot">
              {isRobot ? (
                <mesh position={[0, -0.025, 0.05]} castShadow receiveShadow>
                  <boxGeometry args={[0.11, 0.058, 0.2]} />
                  <meshStandardMaterial color="#18181B" roughness={0.45} metalness={0.3} />
                </mesh>
              ) : (
                <mesh position={[0, -0.02, 0.055]} scale={[0.85, 0.55, 1.25]} castShadow receiveShadow>
                  <sphereGeometry args={[0.088, 16, 16]} />
                  <meshStandardMaterial color="#18181B" roughness={0.48} />
                </mesh>
              )}
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
