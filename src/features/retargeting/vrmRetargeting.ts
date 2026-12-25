import type { PoseFrame, PoseLandmark } from '../../types/motion.ts';
import {
  clampQuatAngle,
  normalizeQuat,
  quatFromUnitVectors,
  type Quat,
  type Vec3,
} from './poseRetargeting.ts';

/**
 * Standardized VRM 0.x humanoid bone subset used for real-time MediaPipe retargeting.
 * Exact node names match Sendagaya_Shibu.vrm (`public/models/cartoon-shibu.glb`),
 * where the rest pose is a clean T-pose facing -Z with identity local rotations [0,0,0,1]:
 *   - Character left = -X, character right = +X, up = +Y, forward = -Z.
 */
export type VrmHumanoidBoneKey =
  | 'hips'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'leftUpperArm'
  | 'leftLowerArm'
  | 'rightUpperArm'
  | 'rightLowerArm'
  | 'leftUpperLeg'
  | 'leftLowerLeg'
  | 'leftFoot'
  | 'rightUpperLeg'
  | 'rightLowerLeg'
  | 'rightFoot';

export const VRM_NODE_NAMES: Record<VrmHumanoidBoneKey, string> = {
  hips: 'J_Bip_C_Hips',
  spine: 'J_Bip_C_Spine',
  chest: 'J_Bip_C_Chest',
  neck: 'J_Bip_C_Neck',
  head: 'J_Bip_C_Head',
  leftUpperArm: 'J_Bip_L_UpperArm',
  leftLowerArm: 'J_Bip_L_LowerArm',
  rightUpperArm: 'J_Bip_R_UpperArm',
  rightLowerArm: 'J_Bip_R_LowerArm',
  leftUpperLeg: 'J_Bip_L_UpperLeg',
  leftLowerLeg: 'J_Bip_L_LowerLeg',
  leftFoot: 'J_Bip_L_Foot',
  rightUpperLeg: 'J_Bip_R_UpperLeg',
  rightLowerLeg: 'J_Bip_R_LowerLeg',
  rightFoot: 'J_Bip_R_Foot',
};

export interface VrmBoneRestVectors {
  leftUpperArm: Vec3;
  leftLowerArm: Vec3;
  rightUpperArm: Vec3;
  rightLowerArm: Vec3;
  leftUpperLeg: Vec3;
  leftLowerLeg: Vec3;
  leftFoot: Vec3;
  rightUpperLeg: Vec3;
  rightLowerLeg: Vec3;
  rightFoot: Vec3;
}

/**
 * Default measured rest directions from Sendagaya_Shibu.vrm (normalized child local offsets).
 * Feet are projected flat onto horizontal -Z so standing poses keep soles level on the floor.
 */
export const DEFAULT_SHIBU_REST_VECTORS: VrmBoneRestVectors = {
  leftUpperArm: { x: -0.9989, y: -0.0456, z: -0.0091 },
  leftLowerArm: { x: -0.9965, y: 0, z: -0.0838 },
  rightUpperArm: { x: 0.9989, y: -0.0456, z: -0.0091 },
  rightLowerArm: { x: 0.9965, y: 0, z: -0.0838 },
  leftUpperLeg: { x: 0.0567, y: -0.9982, z: 0.017 },
  leftLowerLeg: { x: 0.0241, y: -0.9984, z: 0.0505 },
  leftFoot: { x: 0, y: 0, z: -1 },
  rightUpperLeg: { x: -0.0567, y: -0.9982, z: 0.017 },
  rightLowerLeg: { x: -0.0241, y: -0.9984, z: 0.0505 },
  rightFoot: { x: 0, y: 0, z: -1 },
};

export interface VrmRetargetedPose {
  localRotations: Record<VrmHumanoidBoneKey, Quat>;
  drivenBoneCount: number;
}

const IDENTITY_QUAT: Quat = { x: 0, y: 0, z: 0, w: 1 };

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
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

function midpoint(a: Vec3 | null, b: Vec3 | null): Vec3 | null {
  if (!a || !b) return null;
  return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, z: (a.z + b.z) * 0.5 };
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

function slerpQuat(a: Quat, b: Quat, t: number): Quat {
  let bx = b.x;
  let by = b.y;
  let bz = b.z;
  let bw = b.w;
  let cosHalf = a.x * bx + a.y * by + a.z * bz + a.w * bw;
  if (cosHalf < 0) {
    cosHalf = -cosHalf;
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
  }
  if (cosHalf >= 0.9995) {
    return normalizeQuat({
      x: a.x + (bx - a.x) * t,
      y: a.y + (by - a.y) * t,
      z: a.z + (bz - a.z) * t,
      w: a.w + (bw - a.w) * t,
    });
  }
  const halfTheta = Math.acos(Math.min(1, Math.max(-1, cosHalf)));
  const sinHalf = Math.sqrt(Math.max(1e-8, 1 - cosHalf * cosHalf));
  const ra = Math.sin((1 - t) * halfTheta) / sinHalf;
  const rb = Math.sin(t * halfTheta) / sinHalf;
  return normalizeQuat({
    x: a.x * ra + bx * rb,
    y: a.y * ra + by * rb,
    z: a.z * ra + bz * rb,
    w: a.w * ra + bw * rb,
  });
}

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

/**
 * Converts a MediaPipe world landmark into VRM 0.x character space
 * (right-handed Y-up, facing -Z, character-left = -X, character-right = +X).
 * Equivalent to MediaPipe->Three.js (x, -y, -z) followed by R_y(180°) (-x, y, -z) = (-x, -y, z).
 */
function toVrmSpacePoint(lm: PoseLandmark | undefined, minVis: number): Vec3 | null {
  if (!lm || !Number.isFinite(lm.x) || !Number.isFinite(lm.y) || !Number.isFinite(lm.z)) {
    return null;
  }
  const vis = typeof lm.visibility === 'number' && Number.isFinite(lm.visibility) ? lm.visibility : 0.5;
  if (vis < minVis) return null;
  return { x: -lm.x, y: -lm.y, z: lm.z };
}

export function createIdentityVrmPose(): VrmRetargetedPose {
  return {
    localRotations: {
      hips: { ...IDENTITY_QUAT },
      spine: { ...IDENTITY_QUAT },
      chest: { ...IDENTITY_QUAT },
      neck: { ...IDENTITY_QUAT },
      head: { ...IDENTITY_QUAT },
      leftUpperArm: { ...IDENTITY_QUAT },
      leftLowerArm: { ...IDENTITY_QUAT },
      rightUpperArm: { ...IDENTITY_QUAT },
      rightLowerArm: { ...IDENTITY_QUAT },
      leftUpperLeg: { ...IDENTITY_QUAT },
      leftLowerLeg: { ...IDENTITY_QUAT },
      leftFoot: { ...IDENTITY_QUAT },
      rightUpperLeg: { ...IDENTITY_QUAT },
      rightLowerLeg: { ...IDENTITY_QUAT },
      rightFoot: { ...IDENTITY_QUAT },
    },
    drivenBoneCount: 0,
  };
}

/**
 * Computes real hierarchical local bone quaternions for a T-pose VRM 0.x skinned
 * humanoid character (such as Sendagaya_Shibu) from MediaPipe 3D world landmarks.
 *
 * Character sits inside a parent group rotated 180° around Y so its -Z front
 * faces the viewer camera (+Z) identically to the Robot and Skeleton rigs.
 */
export function retargetVrmPoseFrame(
  frame: PoseFrame | null,
  minVisibility = 0.35,
  restVectors: VrmBoneRestVectors = DEFAULT_SHIBU_REST_VECTORS,
): VrmRetargetedPose | null {
  if (!frame || !frame.detected || frame.worldLandmarks.length !== 33) {
    return null;
  }

  const visFloor = Math.min(0.25, Math.max(0.05, minVisibility * 0.45));
  const pts: Array<Vec3 | null> = frame.worldLandmarks.map((lm) => toVrmSpacePoint(lm, visFloor));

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

  if (!hipMid || !shoulderMid) return null;

  const upDir = normalizeVec(sub(shoulderMid, hipMid));
  if (!upDir) return null;

  // In VRM space (-Z forward), character's RIGHT (+X) points from leftHip(23) toward rightHip(24)
  let rightDir: Vec3 | null =
    leftHip && rightHip ? normalizeVec(sub(rightHip, leftHip)) : null;
  if (!rightDir && leftShoulder && rightShoulder) {
    rightDir = normalizeVec(sub(rightShoulder, leftShoulder));
  }
  if (!rightDir) rightDir = { x: 1, y: 0, z: 0 };

  // In right-handed coordinates with +X = charRight and +Y = up:
  // +Z (charBack) = rightDir × upDir  =>  forward (-Z) = upDir × rightDir
  let backDir = normalizeVec(cross(rightDir, upDir));
  if (!backDir) backDir = { x: 0, y: 0, z: 1 };
  const orthoUp = normalizeVec(cross(backDir, rightDir)) ?? upDir;
  const hipsWorldQuat = quatFromBasis(rightDir, orthoUp, backDir);

  const pose = createIdentityVrmPose();
  pose.localRotations.hips = hipsWorldQuat;

  const worldRot: Partial<Record<VrmHumanoidBoneKey, Quat>> = {
    hips: hipsWorldQuat,
  };
  let driven = 1;

  // Distribute torso bend naturally across spine (45%) and chest (55%)
  const spineWorldTarget = normalizeVec(sub(shoulderMid, hipMid));
  if (spineWorldTarget) {
    const dirLocal = rotateVecByQuat(spineWorldTarget, invertUnitQuat(hipsWorldQuat));
    const fullSpineLocal = quatFromUnitVectors({ x: 0, y: 1, z: 0 }, dirLocal, (70 * Math.PI) / 180);
    const spineHalf = slerpQuat(IDENTITY_QUAT, fullSpineLocal, 0.45);
    const chestHalf = slerpQuat(IDENTITY_QUAT, fullSpineLocal, 0.55);
    pose.localRotations.spine = spineHalf;
    pose.localRotations.chest = chestHalf;
    worldRot.spine = mulQuat(hipsWorldQuat, spineHalf);
    worldRot.chest = mulQuat(worldRot.spine, chestHalf);
    driven += 2;
  } else {
    worldRot.spine = hipsWorldQuat;
    worldRot.chest = hipsWorldQuat;
  }

  // Head / Neck orientation split naturally
  const chestWorld = worldRot.chest ?? hipsWorldQuat;
  if (earMid) {
    const headDirWorld = normalizeVec(sub(earMid, shoulderMid));
    if (headDirWorld) {
      const dirLocal = rotateVecByQuat(headDirWorld, invertUnitQuat(chestWorld));
      const fullHead = quatFromUnitVectors({ x: 0, y: 1, z: 0 }, dirLocal, (65 * Math.PI) / 180);
      const neckQ = slerpQuat(IDENTITY_QUAT, fullHead, 0.4);
      const headQ = slerpQuat(IDENTITY_QUAT, fullHead, 0.6);
      pose.localRotations.neck = neckQ;
      pose.localRotations.head = headQ;
      worldRot.neck = mulQuat(chestWorld, neckQ);
      worldRot.head = mulQuat(worldRot.neck, headQ);
      driven += 2;
    }
  }

  const solveLimb = (
    bone: VrmHumanoidBoneKey,
    parent: VrmHumanoidBoneKey,
    startIdx: number,
    endIdx: number,
    restDir: Vec3,
    maxAngleRad: number,
    fallbackDirLocal?: Vec3,
  ) => {
    const parentWorld = worldRot[parent] ?? IDENTITY_QUAT;
    const startPt = pts[startIdx] ?? null;
    const endPt = pts[endIdx] ?? null;
    if (!startPt || !endPt) {
      const fallbackQ = fallbackDirLocal
        ? clampQuatAngle(quatFromUnitVectors(restDir, fallbackDirLocal, maxAngleRad), maxAngleRad)
        : { ...IDENTITY_QUAT };
      pose.localRotations[bone] = fallbackQ;
      worldRot[bone] = mulQuat(parentWorld, fallbackQ);
      return;
    }
    const dirWorld = normalizeVec(sub(endPt, startPt));
    if (!dirWorld) {
      const fallbackQ = fallbackDirLocal
        ? clampQuatAngle(quatFromUnitVectors(restDir, fallbackDirLocal, maxAngleRad), maxAngleRad)
        : { ...IDENTITY_QUAT };
      pose.localRotations[bone] = fallbackQ;
      worldRot[bone] = mulQuat(parentWorld, fallbackQ);
      return;
    }
    const dirLocal = rotateVecByQuat(dirWorld, invertUnitQuat(parentWorld));
    const localQ = clampQuatAngle(quatFromUnitVectors(restDir, dirLocal, maxAngleRad), maxAngleRad);
    pose.localRotations[bone] = localQ;
    worldRot[bone] = mulQuat(parentWorld, localQ);
    driven += 1;
  };

  // Arms (from T-pose rest vectors; if occluded, relax naturally alongside torso instead of sticking out in T-pose)
  solveLimb('leftUpperArm', 'chest', 11, 13, restVectors.leftUpperArm, (170 * Math.PI) / 180, { x: -0.18, y: -0.98, z: 0 });
  solveLimb('leftLowerArm', 'leftUpperArm', 13, 15, restVectors.leftLowerArm, (155 * Math.PI) / 180);
  solveLimb('rightUpperArm', 'chest', 12, 14, restVectors.rightUpperArm, (170 * Math.PI) / 180, { x: 0.18, y: -0.98, z: 0 });
  solveLimb('rightLowerArm', 'rightUpperArm', 14, 16, restVectors.rightLowerArm, (155 * Math.PI) / 180);

  // Legs & feet (with conservative foot pitch clamp so soles stay naturally flat on standing poses)
  solveLimb('leftUpperLeg', 'hips', 23, 25, restVectors.leftUpperLeg, (160 * Math.PI) / 180);
  solveLimb('leftLowerLeg', 'leftUpperLeg', 25, 27, restVectors.leftLowerLeg, (150 * Math.PI) / 180);
  solveLimb('leftFoot', 'leftLowerLeg', 27, 31, restVectors.leftFoot, (45 * Math.PI) / 180);

  solveLimb('rightUpperLeg', 'hips', 24, 26, restVectors.rightUpperLeg, (160 * Math.PI) / 180);
  solveLimb('rightLowerLeg', 'rightUpperLeg', 26, 28, restVectors.rightLowerLeg, (150 * Math.PI) / 180);
  solveLimb('rightFoot', 'rightLowerLeg', 28, 32, restVectors.rightFoot, (45 * Math.PI) / 180);

  pose.drivenBoneCount = driven;
  return pose;
}
