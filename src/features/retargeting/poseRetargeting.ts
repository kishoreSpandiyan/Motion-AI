import type { PoseFrame, PoseLandmark } from '../../types/motion.ts';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

export type HumanoidBoneName =
  | 'hips'
  | 'spine'
  | 'head'
  | 'leftUpperArm'
  | 'leftForeArm'
  | 'rightUpperArm'
  | 'rightForeArm'
  | 'leftUpperLeg'
  | 'leftLowerLeg'
  | 'leftFoot'
  | 'rightUpperLeg'
  | 'rightLowerLeg'
  | 'rightFoot';

export interface BoneMappingSpec {
  bone: HumanoidBoneName;
  parent: HumanoidBoneName | null;
  startIndex: number | 'hipMid' | 'shoulderMid';
  endIndex: number | 'shoulderMid' | 'earMid';
  restDirection: Vec3;
  maxAngleRad: number;
}

/**
 * Explicit landmark-to-bone mapping table for the standardized humanoid rig.
 * All limbs hang straight down (-Y) in rest pose; spine and head point up (+Y);
 * feet point forward (+Z).
 */
export const HUMANOID_BONE_MAPPINGS: readonly BoneMappingSpec[] = [
  {
    bone: 'spine',
    parent: 'hips',
    startIndex: 'hipMid',
    endIndex: 'shoulderMid',
    restDirection: { x: 0, y: 1, z: 0 },
    maxAngleRad: (85 * Math.PI) / 180,
  },
  {
    bone: 'head',
    parent: 'spine',
    startIndex: 'shoulderMid',
    endIndex: 'earMid',
    restDirection: { x: 0, y: 1, z: 0 },
    maxAngleRad: (75 * Math.PI) / 180,
  },
  {
    bone: 'leftUpperArm',
    parent: 'spine',
    startIndex: 11,
    endIndex: 13,
    restDirection: { x: 0, y: -1, z: 0 },
    maxAngleRad: (170 * Math.PI) / 180,
  },
  {
    bone: 'leftForeArm',
    parent: 'leftUpperArm',
    startIndex: 13,
    endIndex: 15,
    restDirection: { x: 0, y: -1, z: 0 },
    maxAngleRad: (160 * Math.PI) / 180,
  },
  {
    bone: 'rightUpperArm',
    parent: 'spine',
    startIndex: 12,
    endIndex: 14,
    restDirection: { x: 0, y: -1, z: 0 },
    maxAngleRad: (170 * Math.PI) / 180,
  },
  {
    bone: 'rightForeArm',
    parent: 'rightUpperArm',
    startIndex: 14,
    endIndex: 16,
    restDirection: { x: 0, y: -1, z: 0 },
    maxAngleRad: (160 * Math.PI) / 180,
  },
  {
    bone: 'leftUpperLeg',
    parent: 'hips',
    startIndex: 23,
    endIndex: 25,
    restDirection: { x: 0, y: -1, z: 0 },
    maxAngleRad: (145 * Math.PI) / 180,
  },
  {
    bone: 'leftLowerLeg',
    parent: 'leftUpperLeg',
    startIndex: 25,
    endIndex: 27,
    restDirection: { x: 0, y: -1, z: 0 },
    maxAngleRad: (155 * Math.PI) / 180,
  },
  {
    bone: 'leftFoot',
    parent: 'leftLowerLeg',
    startIndex: 27,
    endIndex: 31,
    restDirection: { x: 0, y: 0, z: 1 },
    maxAngleRad: (75 * Math.PI) / 180,
  },
  {
    bone: 'rightUpperLeg',
    parent: 'hips',
    startIndex: 24,
    endIndex: 26,
    restDirection: { x: 0, y: -1, z: 0 },
    maxAngleRad: (145 * Math.PI) / 180,
  },
  {
    bone: 'rightLowerLeg',
    parent: 'rightUpperLeg',
    startIndex: 26,
    endIndex: 28,
    restDirection: { x: 0, y: -1, z: 0 },
    maxAngleRad: (155 * Math.PI) / 180,
  },
  {
    bone: 'rightFoot',
    parent: 'rightLowerLeg',
    startIndex: 28,
    endIndex: 32,
    restDirection: { x: 0, y: 0, z: 1 },
    maxAngleRad: (75 * Math.PI) / 180,
  },
];

export interface RetargetedPose {
  /** Local rotation quaternions for every bone in the standardized rig hierarchy. */
  localRotations: Record<HumanoidBoneName, Quat>;
  /** World-space root offset relative to the captured hip midpoint (meters, Y-up). */
  hipsTranslation: Vec3;
  /** Number of bones successfully driven from valid landmark vectors this frame. */
  drivenBoneCount: number;
  /** Any bone names that fell back to rest pose due to missing/low-confidence landmarks. */
  fallbackBones: HumanoidBoneName[];
}

const IDENTITY_QUAT: Quat = { x: 0, y: 0, z: 0, w: 1 };

function isFiniteVec(v: Vec3 | null | undefined): v is Vec3 {
  return (
    v !== null &&
    v !== undefined &&
    Number.isFinite(v.x) &&
    Number.isFinite(v.y) &&
    Number.isFinite(v.z)
  );
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function normalizeVec(v: Vec3): Vec3 | null {
  const len = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
  if (!Number.isFinite(len) || len < 1e-4) return null;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

export function normalizeQuat(q: Quat): Quat {
  const len = Math.sqrt(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w);
  if (!Number.isFinite(len) || len < 1e-6) return { ...IDENTITY_QUAT };
  return { x: q.x / len, y: q.y / len, z: q.z / len, w: q.w / len };
}

function invertUnitQuat(q: Quat): Quat {
  return { x: -q.x, y: -q.y, z: -q.z, w: q.w };
}

function mulQuat(a: Quat, b: Quat): Quat {
  return normalizeQuat({
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  });
}

function rotateVecByQuat(v: Vec3, q: Quat): Vec3 {
  const qv: Vec3 = { x: q.x, y: q.y, z: q.z };
  const t = cross(qv, v);
  const tx = t.x * 2;
  const ty = t.y * 2;
  const tz = t.z * 2;
  const ct = cross(qv, { x: tx, y: ty, z: tz });
  return {
    x: v.x + q.w * tx + ct.x,
    y: v.y + q.w * ty + ct.y,
    z: v.z + q.w * tz + ct.z,
  };
}

/**
 * Returns the shortest-arc quaternion rotating unit vector `from` to unit vector `to`.
 * Clamps maximum rotation angle to prevent unnatural joint inversion/twisting.
 */
export function quatFromUnitVectors(from: Vec3, to: Vec3, maxAngleRad = Math.PI): Quat {
  const f = normalizeVec(from);
  const t = normalizeVec(to);
  if (!f || !t) return { ...IDENTITY_QUAT };

  const d = Math.max(-1, Math.min(1, dot(f, t)));
  let q: Quat;

  if (d < -0.9999) {
    // 180-degree opposite vector: pick orthogonal axis
    let axis = cross({ x: 1, y: 0, z: 0 }, f);
    if (dot(axis, axis) < 1e-4) {
      axis = cross({ x: 0, y: 0, z: 1 }, f);
    }
    const nAxis = normalizeVec(axis);
    q = nAxis ? { x: nAxis.x, y: nAxis.y, z: nAxis.z, w: 0 } : { ...IDENTITY_QUAT };
  } else {
    const c = cross(f, t);
    q = normalizeQuat({ x: c.x, y: c.y, z: c.z, w: 1 + d });
  }

  return clampQuatAngle(q, maxAngleRad);
}

export function clampQuatAngle(q: Quat, maxAngleRad: number): Quat {
  const unit = normalizeQuat(q);
  // Ensure shortest hemisphere (w >= 0)
  const w = unit.w < 0 ? -unit.w : unit.w;
  const sign = unit.w < 0 ? -1 : 1;
  const clampedW = Math.max(-1, Math.min(1, w));
  const angle = 2 * Math.acos(clampedW);

  if (!Number.isFinite(angle) || angle <= maxAngleRad || angle < 1e-6) {
    return unit;
  }

  const sinHalf = Math.sqrt(Math.max(0, 1 - clampedW * clampedW));
  if (sinHalf < 1e-6) return { ...IDENTITY_QUAT };

  const ax = (unit.x * sign) / sinHalf;
  const ay = (unit.y * sign) / sinHalf;
  const az = (unit.z * sign) / sinHalf;
  const halfClamped = maxAngleRad * 0.5;
  const s = Math.sin(halfClamped);

  return normalizeQuat({
    x: ax * s,
    y: ay * s,
    z: az * s,
    w: Math.cos(halfClamped),
  });
}

/**
 * Builds an orthonormal basis quaternion from right (+X), up (+Y), and forward (+Z) unit axes.
 */
function quatFromBasis(right: Vec3, up: Vec3, forward: Vec3): Quat {
  const m00 = right.x;
  const m01 = up.x;
  const m02 = forward.x;
  const m10 = right.y;
  const m11 = up.y;
  const m12 = forward.y;
  const m20 = right.z;
  const m21 = up.z;
  const m22 = forward.z;

  const trace = m00 + m11 + m22;
  let x = 0;
  let y = 0;
  let z = 0;
  let w = 1;

  if (trace > 0) {
    const s = Math.sqrt(trace + 1.0) * 2;
    w = 0.25 * s;
    x = (m21 - m12) / s;
    y = (m02 - m20) / s;
    z = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1.0 + m00 - m11 - m22) * 2;
    w = (m21 - m12) / s;
    x = 0.25 * s;
    y = (m01 + m10) / s;
    z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = Math.sqrt(1.0 + m11 - m00 - m22) * 2;
    w = (m02 - m20) / s;
    x = (m01 + m10) / s;
    y = 0.25 * s;
    z = (m12 + m21) / s;
  } else {
    const s = Math.sqrt(1.0 + m22 - m00 - m11) * 2;
    w = (m10 - m01) / s;
    x = (m02 + m20) / s;
    y = (m12 + m21) / s;
    z = 0.25 * s;
  }

  return normalizeQuat({ x, y, z, w });
}

function toScenePoint(lm: PoseLandmark | undefined, minVis: number): Vec3 | null {
  if (
    !lm ||
    !Number.isFinite(lm.x) ||
    !Number.isFinite(lm.y) ||
    !Number.isFinite(lm.z)
  ) {
    return null;
  }
  const vis = typeof lm.visibility === 'number' && Number.isFinite(lm.visibility) ? lm.visibility : 0.5;
  if (vis < minVis) return null;
  // MediaPipe worldLandmarks: X right, Y down, Z away -> Three.js Y-up, Z toward camera
  return { x: lm.x, y: -lm.y, z: -lm.z };
}

function midpoint(a: Vec3 | null, b: Vec3 | null): Vec3 | null {
  if (!isFiniteVec(a) || !isFiniteVec(b)) return null;
  return {
    x: (a.x + b.x) * 0.5,
    y: (a.y + b.y) * 0.5,
    z: (a.z + b.z) * 0.5,
  };
}

export function createIdentityRetargetedPose(): RetargetedPose {
  return {
    localRotations: {
      hips: { ...IDENTITY_QUAT },
      spine: { ...IDENTITY_QUAT },
      head: { ...IDENTITY_QUAT },
      leftUpperArm: { ...IDENTITY_QUAT },
      leftForeArm: { ...IDENTITY_QUAT },
      rightUpperArm: { ...IDENTITY_QUAT },
      rightForeArm: { ...IDENTITY_QUAT },
      leftUpperLeg: { ...IDENTITY_QUAT },
      leftLowerLeg: { ...IDENTITY_QUAT },
      leftFoot: { ...IDENTITY_QUAT },
      rightUpperLeg: { ...IDENTITY_QUAT },
      rightLowerLeg: { ...IDENTITY_QUAT },
      rightFoot: { ...IDENTITY_QUAT },
    },
    hipsTranslation: { x: 0, y: 0, z: 0 },
    drivenBoneCount: 0,
    fallbackBones: HUMANOID_BONE_MAPPINGS.map((m) => m.bone),
  };
}

/**
 * Computes real hierarchical local bone rotations from MediaPipe 3D world landmarks.
 * Respects parent coordinate spaces, prevents NaN/degenerate rotations, and clamps
 * extreme joint angles to avoid excessive twisting.
 */
export function retargetPoseFrame(
  frame: PoseFrame | null,
  minVisibility = 0.35,
): RetargetedPose | null {
  if (!frame || !frame.detected || frame.worldLandmarks.length !== 33) {
    return null;
  }

  const visFloor = Math.min(0.25, Math.max(0.05, minVisibility * 0.45));
  const pts: Array<Vec3 | null> = frame.worldLandmarks.map((lm) => toScenePoint(lm, visFloor));

  const leftHip = pts[23] ?? null;
  const rightHip = pts[24] ?? null;
  const leftShoulder = pts[11] ?? null;
  const rightShoulder = pts[12] ?? null;
  const leftEar = pts[7] ?? null;
  const rightEar = pts[8] ?? null;
  const nose = pts[0] ?? null;

  const hipMid = midpoint(leftHip, rightHip);
  const shoulderMid = midpoint(leftShoulder, rightShoulder);
  const earMid = midpoint(leftEar, rightEar) ?? nose;

  if (!hipMid || !shoulderMid) {
    return null;
  }

  // Construct orthonormal hip root frame (+X subject right, +Y spine up, +Z forward)
  const rawRight = leftHip && rightHip ? sub(rightHip, leftHip) : null;
  const rawUp = sub(shoulderMid, hipMid);
  const upDir = normalizeVec(rawUp);
  if (!upDir) return null;

  let rightDir: Vec3 | null = null;
  if (rawRight) {
    // Flip if using subject-left vs viewer-right: rightHip(24) is subject's right -> in camera-facing mirror X points left
    // We define +X along (leftHip - rightHip) so a person facing the viewer (+Z) has +X to viewer's right.
    const viewerRight = normalizeVec(sub(leftHip!, rightHip!));
    if (viewerRight) {
      rightDir = viewerRight;
    }
  }
  if (!rightDir && leftShoulder && rightShoulder) {
    rightDir = normalizeVec(sub(leftShoulder, rightShoulder));
  }
  if (!rightDir) {
    rightDir = { x: 1, y: 0, z: 0 };
  }

  // Orthogonalize forward = right × up, then recompute exact up = forward × right
  let forwardDir = normalizeVec(cross(rightDir, upDir));
  if (!forwardDir) {
    forwardDir = { x: 0, y: 0, z: 1 };
  }
  const orthoUp = normalizeVec(cross(forwardDir, rightDir)) ?? upDir;
  const hipsWorldQuat = quatFromBasis(rightDir, orthoUp, forwardDir);

  const pose = createIdentityRetargetedPose();
  pose.localRotations.hips = hipsWorldQuat;

  const worldRotations: Partial<Record<HumanoidBoneName, Quat>> = {
    hips: hipsWorldQuat,
  };

  let drivenBoneCount = 1; // hips
  const fallbackBones: HumanoidBoneName[] = [];

  const resolveJoint = (ref: BoneMappingSpec['startIndex'] | BoneMappingSpec['endIndex']): Vec3 | null => {
    if (ref === 'hipMid') return hipMid;
    if (ref === 'shoulderMid') return shoulderMid;
    if (ref === 'earMid') return earMid;
    return pts[ref] ?? null;
  };

  for (const mapping of HUMANOID_BONE_MAPPINGS) {
    const startPt = resolveJoint(mapping.startIndex);
    const endPt = resolveJoint(mapping.endIndex);
    const parentWorld = (mapping.parent ? worldRotations[mapping.parent] : undefined) ?? IDENTITY_QUAT;

    if (!startPt || !endPt) {
      pose.localRotations[mapping.bone] = { ...IDENTITY_QUAT };
      worldRotations[mapping.bone] = parentWorld;
      fallbackBones.push(mapping.bone);
      continue;
    }

    const dirWorld = normalizeVec(sub(endPt, startPt));
    if (!dirWorld) {
      pose.localRotations[mapping.bone] = { ...IDENTITY_QUAT };
      worldRotations[mapping.bone] = parentWorld;
      fallbackBones.push(mapping.bone);
      continue;
    }

    // Express target bone direction in parent's local coordinate frame
    const dirLocal = rotateVecByQuat(dirWorld, invertUnitQuat(parentWorld));
    const localQuat = quatFromUnitVectors(mapping.restDirection, dirLocal, mapping.maxAngleRad);

    pose.localRotations[mapping.bone] = localQuat;
    worldRotations[mapping.bone] = mulQuat(parentWorld, localQuat);
    drivenBoneCount += 1;
  }

  pose.drivenBoneCount = drivenBoneCount;
  pose.fallbackBones = fallbackBones;
  return pose;
}
