import type { PoseFrame, PoseLandmark } from '../../types/motion.ts';
import {
  clampQuatAngle,
  normalizeQuat,
  quatFromUnitVectors,
  type Quat,
  type Vec3,
} from './poseRetargeting.ts';

/**
 * Universal rest-world delta retargeting specification for the MIT-licensed
 * Microsoft Rocketbox Biped humanoid rig (`public/models/cartoon-athlete.glb`).
 * Works regardless of arbitrary 3ds Max Biped non-identity bind rotations!
 */
export type BipedBoneKey =
  | 'hips'
  | 'spine'
  | 'spine1'
  | 'spine2'
  | 'neck'
  | 'head'
  | 'leftClavicle'
  | 'leftUpperArm'
  | 'leftForeArm'
  | 'leftHand'
  | 'rightClavicle'
  | 'rightUpperArm'
  | 'rightForeArm'
  | 'rightHand'
  | 'leftUpperLeg'
  | 'leftLowerLeg'
  | 'leftFoot'
  | 'rightUpperLeg'
  | 'rightLowerLeg'
  | 'rightFoot';

export const BIPED_NODE_NAMES: Record<BipedBoneKey, string> = {
  hips: 'Bip01 Pelvis',
  spine: 'Bip01 Spine',
  spine1: 'Bip01 Spine1',
  spine2: 'Bip01 Spine2',
  neck: 'Bip01 Neck',
  head: 'Bip01 Head',
  leftClavicle: 'Bip01 L Clavicle',
  leftUpperArm: 'Bip01 L UpperArm',
  leftForeArm: 'Bip01 L Forearm',
  leftHand: 'Bip01 L Hand',
  rightClavicle: 'Bip01 R Clavicle',
  rightUpperArm: 'Bip01 R UpperArm',
  rightForeArm: 'Bip01 R Forearm',
  rightHand: 'Bip01 R Hand',
  leftUpperLeg: 'Bip01 L Thigh',
  leftLowerLeg: 'Bip01 L Calf',
  leftFoot: 'Bip01 L Foot',
  rightUpperLeg: 'Bip01 R Thigh',
  rightLowerLeg: 'Bip01 R Calf',
  rightFoot: 'Bip01 R Foot',
};

export const BIPED_CHILD_HINT_NAMES: Partial<Record<BipedBoneKey, string>> = {
  spine: 'Bip01 Spine1',
  spine1: 'Bip01 Spine2',
  spine2: 'Bip01 Neck',
  neck: 'Bip01 Head',
  leftClavicle: 'Bip01 L UpperArm',
  leftUpperArm: 'Bip01 L Forearm',
  leftForeArm: 'Bip01 L Hand',
  leftHand: 'Bip01 L Finger2',
  rightClavicle: 'Bip01 R UpperArm',
  rightUpperArm: 'Bip01 R Forearm',
  rightForeArm: 'Bip01 R Hand',
  rightHand: 'Bip01 R Finger2',
  leftUpperLeg: 'Bip01 L Calf',
  leftLowerLeg: 'Bip01 L Foot',
  leftFoot: 'Bip01 L Toe0',
  rightUpperLeg: 'Bip01 R Calf',
  rightLowerLeg: 'Bip01 R Foot',
  rightFoot: 'Bip01 R Toe0',
};

/**
 * Exact parent-child hierarchy matching Microsoft Rocketbox `Bip01` GLB:
 *   Pelvis -> Spine -> { Spine1, L Thigh, R Thigh }
 *   Spine1 -> Spine2 -> Neck -> { Head, L Clavicle, R Clavicle }
 *   L Clavicle -> L UpperArm -> L Forearm -> L Hand -> Fingers
 *   R Clavicle -> R UpperArm -> R Forearm -> R Hand -> Fingers
 */
export const BIPED_PARENT_KEY: Partial<Record<BipedBoneKey, BipedBoneKey>> = {
  spine: 'hips',
  spine1: 'spine',
  spine2: 'spine1',
  neck: 'spine2',
  head: 'neck',
  leftClavicle: 'neck',
  leftUpperArm: 'leftClavicle',
  leftForeArm: 'leftUpperArm',
  leftHand: 'leftForeArm',
  rightClavicle: 'neck',
  rightUpperArm: 'rightClavicle',
  rightForeArm: 'rightUpperArm',
  rightHand: 'rightForeArm',
  leftUpperLeg: 'spine',
  leftLowerLeg: 'leftUpperLeg',
  leftFoot: 'leftLowerLeg',
  rightUpperLeg: 'spine',
  rightLowerLeg: 'rightUpperLeg',
  rightFoot: 'rightLowerLeg',
};

export const BIPED_SOLVE_ORDER: readonly BipedBoneKey[] = [
  'hips',
  'spine',
  'spine1',
  'spine2',
  'neck',
  'head',
  'leftClavicle',
  'leftUpperArm',
  'leftForeArm',
  'leftHand',
  'rightClavicle',
  'rightUpperArm',
  'rightForeArm',
  'rightHand',
  'leftUpperLeg',
  'leftLowerLeg',
  'leftFoot',
  'rightUpperLeg',
  'rightLowerLeg',
  'rightFoot',
];

export interface BipedRestBoneSnapshot {
  restLocalQuat: Quat;
  restWorldQuat: Quat;
  restParentWorldQuat: Quat;
  /** Unit vector pointing from this bone to its child in model rest world space. */
  restWorldDir: Vec3;
}

export interface BipedRestProfile {
  /** Basis quaternion of the character's torso at rest (X=subjectLeft, Y=up, Z=forward). */
  restBasisWorldQuat: Quat;
  /** Optional model yaw correction if the GLB doesn't already face +Z. */
  modelFacingCorrectionY: number;
  bones: Record<BipedBoneKey, BipedRestBoneSnapshot>;
}

const IDENTITY_QUAT: Quat = { x: 0, y: 0, z: 0, w: 1 };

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

function midpoint(a: Vec3 | null, b: Vec3 | null): Vec3 | null {
  if (!a || !b) return null;
  return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, z: (a.z + b.z) * 0.5 };
}

export function invertUnitQuat(q: Quat): Quat {
  return { x: -q.x, y: -q.y, z: -q.z, w: q.w };
}

export function mulQuat(a: Quat, b: Quat): Quat {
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

export function quatFromBasis(xAxis: Vec3, yAxis: Vec3, zAxis: Vec3): Quat {
  const m00 = xAxis.x;
  const m01 = yAxis.x;
  const m02 = zAxis.x;
  const m10 = xAxis.y;
  const m11 = yAxis.y;
  const m12 = zAxis.y;
  const m20 = xAxis.z;
  const m21 = yAxis.z;
  const m22 = zAxis.z;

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
 * Computes orthonormal torso basis in Three.js world space:
 *   X = subject left (viewer right when facing +Z)
 *   Y = torso up
 *   Z = forward (facing toward viewer camera)
 */
export function buildTorsoBasis(leftPt: Vec3, rightPt: Vec3, upVec: Vec3): Quat | null {
  const up = normalizeVec(upVec);
  const left = normalizeVec(sub(leftPt, rightPt));
  if (!up || !left) return null;
  // Right-handed: left (+X) × up (+Y) = forward (+Z)
  const forward = normalizeVec(cross(left, up));
  if (!forward) return null;
  const orthoUp = normalizeVec(cross(forward, left)) ?? up;
  return quatFromBasis(left, orthoUp, forward);
}

/**
 * Converts a MediaPipe world landmark (X right, Y down, Z away) into
 * Three.js right-handed world space (Y up, Z toward camera).
 */
function toScenePoint(lm: PoseLandmark | undefined, minVis: number): Vec3 | null {
  if (!lm || !Number.isFinite(lm.x) || !Number.isFinite(lm.y) || !Number.isFinite(lm.z)) {
    return null;
  }
  const vis = typeof lm.visibility === 'number' && Number.isFinite(lm.visibility) ? lm.visibility : 0.5;
  if (vis < minVis) return null;
  return { x: lm.x, y: -lm.y, z: -lm.z };
}

export interface BipedRetargetedPose {
  localRotations: Record<BipedBoneKey, Quat>;
  drivenBoneCount: number;
}

/**
 * Universal rest-world delta retargeter:
 * Converts real MediaPipe 3D world landmark segments into exact local bone
 * quaternions for ANY skeleton rest convention (including 3ds Max Biped `Bip01`
 * with arbitrary non-identity bind rotations).
 */
export function retargetBipedPoseFrame(
  frame: PoseFrame | null,
  restProfile: BipedRestProfile,
  minVisibility = 0.35,
): BipedRetargetedPose | null {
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

  if (!hipMid || !shoulderMid) return null;

  const torsoUp = normalizeVec(sub(shoulderMid, hipMid));
  if (!torsoUp) return null;

  const targetBasis =
    (leftHip && rightHip ? buildTorsoBasis(leftHip, rightHip, torsoUp) : null) ??
    (leftShoulder && rightShoulder ? buildTorsoBasis(leftShoulder, rightShoulder, torsoUp) : null);

  if (!targetBasis) return null;

  // Apply facing correction if GLB rest pose wasn't already facing +Z
  const deltaRootWorld = mulQuat(targetBasis, invertUnitQuat(restProfile.restBasisWorldQuat));

  const localRotations = {} as Record<BipedBoneKey, Quat>;
  const worldRotations = {} as Record<BipedBoneKey, Quat>;

  // Solve root Pelvis bone
  const hipsRest = restProfile.bones.hips;
  const hipsWorld = mulQuat(deltaRootWorld, hipsRest.restWorldQuat);
  worldRotations.hips = hipsWorld;
  localRotations.hips = mulQuat(invertUnitQuat(hipsRest.restParentWorldQuat), hipsWorld);

  let driven = 1;

  // Distribute torso lean naturally across spine / spine1 / spine2
  const applyChainDelta = (
    key: BipedBoneKey,
    targetWorldDir: Vec3 | null,
    weight: number,
    maxAngleRad: number,
    fallbackWorldDir?: Vec3,
  ) => {
    const parentKey = BIPED_PARENT_KEY[key] ?? 'hips';
    const parentWorld = worldRotations[parentKey];
    const snap = restProfile.bones[key];

    const effectiveTarget = targetWorldDir ?? fallbackWorldDir ?? null;
    if (!effectiveTarget) {
      localRotations[key] = snap.restLocalQuat;
      worldRotations[key] = mulQuat(parentWorld, snap.restLocalQuat);
      return;
    }

    // Where does this bone naturally point RIGHT NOW before applying its own delta?
    const unposedWorld = mulQuat(parentWorld, snap.restLocalQuat);
    const rotFromRest = mulQuat(unposedWorld, invertUnitQuat(snap.restWorldQuat));
    const currentRestDirWorld = normalizeVec(rotateVecByQuat(snap.restWorldDir, rotFromRest));
    if (!currentRestDirWorld) {
      localRotations[key] = snap.restLocalQuat;
      worldRotations[key] = unposedWorld;
      return;
    }

    const fullDeltaWorld = quatFromUnitVectors(currentRestDirWorld, effectiveTarget, maxAngleRad);
    const weightedDeltaWorld =
      weight < 0.999 ? slerpQuat(IDENTITY_QUAT, fullDeltaWorld, weight) : fullDeltaWorld;
    const clampedDelta = clampQuatAngle(weightedDeltaWorld, maxAngleRad);

    const nextWorld = mulQuat(clampedDelta, unposedWorld);
    worldRotations[key] = nextWorld;
    localRotations[key] = mulQuat(invertUnitQuat(parentWorld), nextWorld);
    if (targetWorldDir) driven += 1;
  };

  const spineDir = torsoUp;
  applyChainDelta('spine', spineDir, 0.32, (30 * Math.PI) / 180);
  applyChainDelta('spine1', spineDir, 0.48, (35 * Math.PI) / 180);
  applyChainDelta('spine2', spineDir, 1.0, (40 * Math.PI) / 180);

  // Poised anatomical head/neck alignment:
  // MediaPipe ear midpoint often sits forward of shoulders in side-on views; blending with torsoUp
  // prevents a permanently bowed-down chin while still tracking real head tilt and nodding.
  const rawHeadDir = earMid ? normalizeVec(sub(earMid, shoulderMid)) : null;
  const poisedHeadDir = rawHeadDir
    ? normalizeVec({
        x: rawHeadDir.x * 0.38 + torsoUp.x * 0.62,
        y: rawHeadDir.y * 0.38 + torsoUp.y * 0.62,
        z: rawHeadDir.z * 0.38 + torsoUp.z * 0.62,
      })
    : torsoUp;
  applyChainDelta('neck', poisedHeadDir, 0.45, (22 * Math.PI) / 180, torsoUp);
  applyChainDelta('head', poisedHeadDir, 0.85, (34 * Math.PI) / 180, torsoUp);

  const limbDir = (aIdx: number, bIdx: number): Vec3 | null => {
    const a = pts[aIdx];
    const b = pts[bIdx];
    return a && b ? normalizeVec(sub(b, a)) : null;
  };

  /**
   * Clamps joint flexion direction within physiological range relative to the parent limb axis
   * so noisy MediaPipe depth estimates cannot pop elbows or knees past anatomical limits.
   */
  const clampFlexionDir = (
    parentDir: Vec3 | null,
    childDir: Vec3 | null,
    maxBendRad: number,
  ): Vec3 | null => {
    if (!childDir) return null;
    if (!parentDir) return childDir;
    const cosAngle = Math.max(-1, Math.min(1, dot(parentDir, childDir)));
    const minCos = Math.cos(maxBendRad);
    if (cosAngle >= minCos) return childDir;
    // Project onto cone boundary around parentDir
    const sinMax = Math.sin(maxBendRad);
    const tangent = normalizeVec({
      x: childDir.x - parentDir.x * cosAngle,
      y: childDir.y - parentDir.y * cosAngle,
      z: childDir.z - parentDir.z * cosAngle,
    });
    if (!tangent) return parentDir;
    return normalizeVec({
      x: parentDir.x * minCos + tangent.x * sinMax,
      y: parentDir.y * minCos + tangent.y * sinMax,
      z: parentDir.z * minCos + tangent.z * sinMax,
    });
  };

  const handDir = (wristIdx: number, indexIdx: number, pinkyIdx: number): Vec3 | null => {
    const wrist = pts[wristIdx];
    const palmMid = midpoint(pts[indexIdx] ?? null, pts[pinkyIdx] ?? null) ?? pts[indexIdx] ?? pts[pinkyIdx] ?? null;
    if (!wrist || !palmMid) return null;
    return normalizeVec(sub(palmMid, wrist));
  };

  // Horizontal-projected foot direction helper (keeps white sneakers flat on standing/walking contacts!)
  const footDir = (ankleIdx: number, toeIdx: number): Vec3 | null => {
    const d = limbDir(ankleIdx, toeIdx);
    if (!d) return null;
    const clampedY = Math.max(-0.28, Math.min(0.32, d.y));
    return normalizeVec({ x: d.x, y: clampedY, z: d.z });
  };

  // Compute natural arms-down fallback relative to current torso basis so occluded arms relax alongside hips
  const chestWorld = worldRotations.spine2;
  const rotChest = mulQuat(chestWorld, invertUnitQuat(restProfile.bones.spine2.restWorldQuat));
  const relaxedLeftArm = normalizeVec(rotateVecByQuat({ x: 0.16, y: -0.985, z: 0 }, rotChest)) ?? { x: 0.16, y: -0.985, z: 0 };
  const relaxedRightArm = normalizeVec(rotateVecByQuat({ x: -0.16, y: -0.985, z: 0 }, rotChest)) ?? { x: -0.16, y: -0.985, z: 0 };

  const leftArmRawDir = limbDir(11, 13);
  const rightArmRawDir = limbDir(12, 14);

  // Subtle anatomical clavicle shrug when arms lift above horizontal — avoids pinched shoulders
  for (const [clavKey, armDir] of [
    ['leftClavicle', leftArmRawDir],
    ['rightClavicle', rightArmRawDir],
  ] as const) {
    const liftAmount = armDir ? Math.max(0, Math.min(1, (dot(armDir, torsoUp) - 0.05) / 0.85)) : 0;
    if (liftAmount > 0.02 && armDir) {
      applyChainDelta(clavKey, armDir, 0.14 * liftAmount, (14 * Math.PI) / 180);
    } else {
      const snap = restProfile.bones[clavKey];
      localRotations[clavKey] = snap.restLocalQuat;
      worldRotations[clavKey] = mulQuat(worldRotations.neck, snap.restLocalQuat);
    }
  }

  const leftForeArmDir = clampFlexionDir(leftArmRawDir, limbDir(13, 15), (145 * Math.PI) / 180);
  const rightForeArmDir = clampFlexionDir(rightArmRawDir, limbDir(14, 16), (145 * Math.PI) / 180);

  applyChainDelta('leftUpperArm', leftArmRawDir, 1.0, (165 * Math.PI) / 180, relaxedLeftArm);
  applyChainDelta('leftForeArm', leftForeArmDir, 1.0, (145 * Math.PI) / 180);
  applyChainDelta(
    'leftHand',
    clampFlexionDir(leftForeArmDir, handDir(15, 19, 17), (42 * Math.PI) / 180),
    0.75,
    (42 * Math.PI) / 180,
    leftForeArmDir ?? undefined,
  );

  applyChainDelta('rightUpperArm', rightArmRawDir, 1.0, (165 * Math.PI) / 180, relaxedRightArm);
  applyChainDelta('rightForeArm', rightForeArmDir, 1.0, (145 * Math.PI) / 180);
  applyChainDelta(
    'rightHand',
    clampFlexionDir(rightForeArmDir, handDir(16, 20, 18), (42 * Math.PI) / 180),
    0.75,
    (42 * Math.PI) / 180,
    rightForeArmDir ?? undefined,
  );

  const leftThighDir = limbDir(23, 25);
  const rightThighDir = limbDir(24, 26);

  applyChainDelta('leftUpperLeg', leftThighDir, 1.0, (150 * Math.PI) / 180);
  applyChainDelta('leftLowerLeg', clampFlexionDir(leftThighDir, limbDir(25, 27), (148 * Math.PI) / 180), 1.0, (148 * Math.PI) / 180);
  applyChainDelta('leftFoot', footDir(27, 31), 1.0, (42 * Math.PI) / 180);

  applyChainDelta('rightUpperLeg', rightThighDir, 1.0, (150 * Math.PI) / 180);
  applyChainDelta('rightLowerLeg', clampFlexionDir(rightThighDir, limbDir(26, 28), (148 * Math.PI) / 180), 1.0, (148 * Math.PI) / 180);
  applyChainDelta('rightFoot', footDir(28, 32), 1.0, (42 * Math.PI) / 180);

  // Sanity guard: ensure zero NaN quaternions ever reach Three.js
  for (const key of BIPED_SOLVE_ORDER) {
    const q = localRotations[key];
    if (!Number.isFinite(q.x) || !Number.isFinite(q.y) || !Number.isFinite(q.z) || !Number.isFinite(q.w)) {
      localRotations[key] = restProfile.bones[key].restLocalQuat;
    }
  }

  return {
    localRotations,
    drivenBoneCount: driven,
  };
}

/**
 * Helper to verify facing alignment dot product for diagnostics/tests.
 */
export function dotVec3(a: Vec3, b: Vec3): number {
  return dot(a, b);
}
