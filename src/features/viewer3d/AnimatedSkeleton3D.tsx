import { useEffect, useMemo, useRef } from 'react';
import {
  Color,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three';
import type { PoseFrame } from '@/types';
import {
  LANDMARK_COUNT,
  SKELETON_BONES,
  prepareSkeletonFrame,
} from './skeletonMath';

const MAX_JOINTS = LANDMARK_COUNT;
// Curated bones + derived spine + neck bones
const MAX_BONES = SKELETON_BONES.length + 2;

const COLOR_HIGH = new Color('#7C3AED');
const COLOR_MEDIUM = new Color('#A78BFA');
const COLOR_LOW = new Color('#D4D4D8');
const COLOR_TORSO = new Color('#5B21B6');
const COLOR_HEAD_CORE = new Color('#FFFFFF');

interface AnimatedSkeleton3DProps {
  frame: PoseFrame | null;
  scaleFactor: number;
  minVisibility: number;
}

/**
 * High-performance animated 3D human skeleton using ONLY 2 instanced WebGL draw calls
 * (1 InstancedMesh for joints + 1 InstancedMesh for volumetric skeletal bones)
 * plus an optional subtle head indicator sphere derived from the real detected nose/ear center.
 * Zero per-frame geometry allocations; safe against missing or invalid landmarks.
 */
export function AnimatedSkeleton3D({
  frame,
  scaleFactor,
  minVisibility,
}: AnimatedSkeleton3DProps) {
  const jointsMeshRef = useRef<InstancedMesh>(null);
  const bonesMeshRef = useRef<InstancedMesh>(null);
  const headMeshRef = useRef<InstancedMesh>(null);

  // Reusable scratch objects (zero GC pressure during playback)
  const scratch = useMemo(
    () => ({
      matrix: new Matrix4(),
      position: new Vector3(),
      quaternion: new Quaternion(),
      scale: new Vector3(),
      zeroScale: new Vector3(0, 0, 0),
    }),
    [],
  );

  useEffect(() => {
    const jointsMesh = jointsMeshRef.current;
    const bonesMesh = bonesMeshRef.current;
    const headMesh = headMeshRef.current;
    if (!jointsMesh || !bonesMesh || !headMesh) return;

    const prepared = prepareSkeletonFrame(frame, scaleFactor, minVisibility);

    if (!prepared) {
      jointsMesh.count = 0;
      bonesMesh.count = 0;
      headMesh.count = 0;
      jointsMesh.instanceMatrix.needsUpdate = true;
      bonesMesh.instanceMatrix.needsUpdate = true;
      headMesh.instanceMatrix.needsUpdate = true;
      return;
    }

    // Update joints InstancedMesh
    let jCount = 0;
    for (let i = 0; i < prepared.joints.length && jCount < MAX_JOINTS; i += 1) {
      const joint = prepared.joints[i]!;
      scratch.position.set(joint.position.x, joint.position.y, joint.position.z);
      scratch.quaternion.identity();
      scratch.scale.set(joint.radius, joint.radius, joint.radius);
      scratch.matrix.compose(scratch.position, scratch.quaternion, scratch.scale);
      jointsMesh.setMatrixAt(jCount, scratch.matrix);

      const color =
        joint.confidence >= minVisibility
          ? joint.isHead
            ? COLOR_TORSO
            : COLOR_HIGH
          : joint.confidence >= minVisibility * 0.65
            ? COLOR_MEDIUM
            : COLOR_LOW;
      jointsMesh.setColorAt(jCount, color);
      jCount += 1;
    }
    jointsMesh.count = jCount;
    jointsMesh.instanceMatrix.needsUpdate = true;
    if (jointsMesh.instanceColor) jointsMesh.instanceColor.needsUpdate = true;

    // Update bones InstancedMesh (unit cylinder along +Y scaled by [radius, length, radius])
    let bCount = 0;
    for (let i = 0; i < prepared.bones.length && bCount < MAX_BONES; i += 1) {
      const bone = prepared.bones[i]!;
      scratch.position.set(bone.midpoint.x, bone.midpoint.y, bone.midpoint.z);
      scratch.quaternion.set(
        bone.quaternion.x,
        bone.quaternion.y,
        bone.quaternion.z,
        bone.quaternion.w,
      );
      scratch.scale.set(bone.radius, bone.length, bone.radius);
      scratch.matrix.compose(scratch.position, scratch.quaternion, scratch.scale);
      bonesMesh.setMatrixAt(bCount, scratch.matrix);

      const color =
        bone.confidence >= minVisibility
          ? bone.region === 'torso'
            ? COLOR_TORSO
            : COLOR_HIGH
          : COLOR_MEDIUM;
      bonesMesh.setColorAt(bCount, color);
      bCount += 1;
    }
    bonesMesh.count = bCount;
    bonesMesh.instanceMatrix.needsUpdate = true;
    if (bonesMesh.instanceColor) bonesMesh.instanceColor.needsUpdate = true;

    // Optional clean cranium sphere positioned between real ears (fallback nose)
    const leftEar = prepared.joints.find((j) => j.index === 7);
    const rightEar = prepared.joints.find((j) => j.index === 8);
    const nose = prepared.joints.find((j) => j.index === 0);
    if (leftEar && rightEar) {
      scratch.position.set(
        (leftEar.position.x + rightEar.position.x) * 0.5,
        (leftEar.position.y + rightEar.position.y) * 0.5 + 0.03,
        (leftEar.position.z + rightEar.position.z) * 0.5,
      );
      scratch.quaternion.identity();
      scratch.scale.set(0.095, 0.11, 0.105);
      scratch.matrix.compose(scratch.position, scratch.quaternion, scratch.scale);
      headMesh.setMatrixAt(0, scratch.matrix);
      headMesh.setColorAt(0, COLOR_HEAD_CORE);
      headMesh.count = 1;
    } else if (nose) {
      scratch.position.set(nose.position.x, nose.position.y + 0.03, nose.position.z - 0.05);
      scratch.quaternion.identity();
      scratch.scale.set(0.09, 0.105, 0.1);
      scratch.matrix.compose(scratch.position, scratch.quaternion, scratch.scale);
      headMesh.setMatrixAt(0, scratch.matrix);
      headMesh.setColorAt(0, COLOR_HEAD_CORE);
      headMesh.count = 1;
    } else {
      headMesh.count = 0;
    }
    headMesh.instanceMatrix.needsUpdate = true;
    if (headMesh.instanceColor) headMesh.instanceColor.needsUpdate = true;
  }, [frame, scaleFactor, minVisibility, scratch]);

  return (
    <group name="animated-3d-human-skeleton">
      {/* Joints */}
      <instancedMesh
        ref={jointsMeshRef}
        args={[undefined, undefined, MAX_JOINTS]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 16, 16]} />
        <meshStandardMaterial roughness={0.28} metalness={0.18} />
      </instancedMesh>

      {/* Volumetric Skeletal Limbs & Torso Bones */}
      <instancedMesh
        ref={bonesMeshRef}
        args={[undefined, undefined, MAX_BONES]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <cylinderGeometry args={[1, 1, 1, 12]} />
        <meshStandardMaterial roughness={0.34} metalness={0.14} />
      </instancedMesh>

      {/* Subtle Cranium Volume anchored to real detected ear/nose landmarks */}
      <instancedMesh
        ref={headMeshRef}
        args={[undefined, undefined, 1]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 20, 20]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.32} metalness={0.08} />
      </instancedMesh>
    </group>
  );
}
