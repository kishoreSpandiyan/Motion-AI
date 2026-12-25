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

export interface SkeletonBoneDef {
  start: number;
  end: number;
  /** Visual cylinder radius multiplier relative to base limb radius. */
  radiusScale: number;
  region: 'torso' | 'arm' | 'leg' | 'head' | 'extremity';
}

export interface BoneTransform {
  midpoint: Vec3;
  quaternion: Quat;
  length: number;
  radius: number;
  confidence: number;
  region: SkeletonBoneDef['region'];
}

export interface JointVisual {
  index: number;
  position: Vec3;
  radius: number;
  confidence: number;
  isHead: boolean;
}

export interface PreparedSkeletonFrame {
  joints: JointVisual[];
  bones: BoneTransform[];
  groundOffsetY: number;
  scaleFactor: number;
  validJointCount: number;
  validBoneCount: number;
}

export const LANDMARK_COUNT = 33;
export const TARGET_HUMAN_HEIGHT_METERS = 1.72;
export const FOOT_LANDMARK_INDICES = [27, 28, 29, 30, 31, 32] as const;

/**
 * Curated anatomical skeletal connections covering head/neck, torso, pelvis,
 * arms, hands, legs, and feet using MediaPipe 33-landmark indices.
 */
export const SKELETON_BONES: readonly SkeletonBoneDef[] = [
  // Shoulders & Torso
  { start: 11, end: 12, radiusScale: 1.15, region: 'torso' }, // shoulder bridge
  { start: 23, end: 24, radiusScale: 1.15, region: 'torso' }, // pelvis bridge
  { start: 11, end: 23, radiusScale: 1.1, region: 'torso' }, // left torso
  { start: 12, end: 24, radiusScale: 1.1, region: 'torso' }, // right torso
  // Left arm
  { start: 11, end: 13, radiusScale: 0.95, region: 'arm' },
  { start: 13, end: 15, radiusScale: 0.82, region: 'arm' },
  { start: 15, end: 17, radiusScale: 0.48, region: 'extremity' },
  { start: 15, end: 19, radiusScale: 0.48, region: 'extremity' },
  { start: 15, end: 21, radiusScale: 0.45, region: 'extremity' },
  { start: 17, end: 19, radiusScale: 0.4, region: 'extremity' },
  // Right arm
  { start: 12, end: 14, radiusScale: 0.95, region: 'arm' },
  { start: 14, end: 16, radiusScale: 0.82, region: 'arm' },
  { start: 16, end: 18, radiusScale: 0.48, region: 'extremity' },
  { start: 16, end: 20, radiusScale: 0.48, region: 'extremity' },
  { start: 16, end: 22, radiusScale: 0.45, region: 'extremity' },
  { start: 18, end: 20, radiusScale: 0.4, region: 'extremity' },
  // Left leg
  { start: 23, end: 25, radiusScale: 1.15, region: 'leg' },
  { start: 25, end: 27, radiusScale: 0.95, region: 'leg' },
  { start: 27, end: 29, radiusScale: 0.6, region: 'extremity' },
  { start: 27, end: 31, radiusScale: 0.6, region: 'extremity' },
  { start: 29, end: 31, radiusScale: 0.52, region: 'extremity' },
  // Right leg
  { start: 24, end: 26, radiusScale: 1.15, region: 'leg' },
  { start: 26, end: 28, radiusScale: 0.95, region: 'leg' },
  { start: 28, end: 30, radiusScale: 0.6, region: 'extremity' },
  { start: 28, end: 32, radiusScale: 0.6, region: 'extremity' },
  { start: 30, end: 32, radiusScale: 0.52, region: 'extremity' },
  // Head outline accents (lightweight)
  { start: 7, end: 8, radiusScale: 0.35, region: 'head' },
  { start: 9, end: 10, radiusScale: 0.32, region: 'head' },
];

export const JOINT_BASE_RADIUS = 0.028;
export const BONE_BASE_RADIUS = 0.022;

export function isValidVec3(v: Vec3 | null | undefined): v is Vec3 {
  return (
    v !== null &&
    v !== undefined &&
    Number.isFinite(v.x) &&
    Number.isFinite(v.y) &&
    Number.isFinite(v.z)
  );
}

/**
 * Converts a MediaPipe 3D world landmark (meters, Y-down, Z away from camera)
 * into right-handed Three.js scene coordinates (Y-up, Z toward camera).
 * Returns null for invalid/non-finite landmarks.
 */
export function worldLandmarkToScene(lm: PoseLandmark | undefined, scale = 1): Vec3 | null {
  if (!lm || !Number.isFinite(lm.x) || !Number.isFinite(lm.y) || !Number.isFinite(lm.z)) {
    return null;
  }
  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1;
  return {
    x: lm.x * safeScale,
    y: -lm.y * safeScale,
    z: -lm.z * safeScale,
  };
}

/**
 * Computes a stable sequence-wide body scale factor normalizing the captured
 * human's median vertical span toward ~1.72 m so body size stays constant across frames.
 */
export function computeSequenceBodyScale(frames: PoseFrame[], minVisibility = 0.35): number {
  const spans: number[] = [];

  for (const frame of frames) {
    if (!frame.detected || frame.worldLandmarks.length !== LANDMARK_COUNT) continue;

    let maxY = -Infinity;
    let minY = Infinity;
    let validCount = 0;

    for (let i = 0; i < LANDMARK_COUNT; i += 1) {
      const lm = frame.worldLandmarks[i];
      if (!lm || (lm.visibility ?? 1) < minVisibility) continue;
      const pt = worldLandmarkToScene(lm, 1);
      if (!pt) continue;
      if (pt.y > maxY) maxY = pt.y;
      if (pt.y < minY) minY = pt.y;
      validCount += 1;
    }

    if (validCount >= 10) {
      const span = maxY - minY;
      // Only sample physically plausible standing/upright-ish spans to avoid plank bias
      if (span >= 0.9 && span <= 2.4) {
        spans.push(span);
      }
    }
  }

  if (spans.length === 0) return 1;

  spans.sort((a, b) => a - b);
  const p75 = spans[Math.min(spans.length - 1, Math.floor(spans.length * 0.75))]!;
  if (!Number.isFinite(p75) || p75 <= 0.1) return 1;

  const rawScale = TARGET_HUMAN_HEIGHT_METERS / p75;
  return Math.max(0.7, Math.min(1.8, rawScale));
}

/**
 * Computes vertical offset to seat the skeleton cleanly onto ground plane y = 0.
 * Prefers foot/ankle/heel landmarks when visible; otherwise falls back to lowest valid joint.
 */
export function computeGroundOffsetY(
  scenePoints: Array<Vec3 | null>,
  visibilities: number[],
  minVisibility: number,
  floorClearance = 0.025,
): number {
  let lowestFootY = Infinity;
  let lowestAnyY = Infinity;

  for (let i = 0; i < scenePoints.length; i += 1) {
    const pt = scenePoints[i];
    if (!pt) continue;
    const vis = visibilities[i] ?? 0;
    if (vis < minVisibility) continue;

    if (pt.y < lowestAnyY) lowestAnyY = pt.y;
    if ((FOOT_LANDMARK_INDICES as readonly number[]).includes(i) && pt.y < lowestFootY) {
      lowestFootY = pt.y;
    }
  }

  const chosen = Number.isFinite(lowestFootY) ? lowestFootY : lowestAnyY;
  if (!Number.isFinite(chosen)) return 0;
  return -chosen + floorClearance;
}

/**
 * Computes a quaternion rotating unit +Y axis onto the normalized direction (end - start).
 * Returns null if endpoints are invalid or nearly coincident (prevents NaN transforms).
 */
export function computeBoneTransform(
  start: Vec3 | null,
  end: Vec3 | null,
  radius: number,
  confidence: number,
  region: SkeletonBoneDef['region'],
): BoneTransform | null {
  if (!isValidVec3(start) || !isValidVec3(end)) return null;

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dz = end.z - start.z;
  const length = Math.sqrt(dx * dx + dy * dy + dz * dz);

  if (!Number.isFinite(length) || length < 0.002) {
    return null;
  }

  const nx = dx / length;
  const ny = dy / length;
  const nz = dz / length;

  // Quaternion from (0, 1, 0) to (nx, ny, nz)
  let qx: number;
  let qy: number;
  let qz: number;
  let qw: number;

  if (ny < -0.999999) {
    // 180-degree flip around X axis
    qx = 1;
    qy = 0;
    qz = 0;
    qw = 0;
  } else {
    // cross((0,1,0), n) = (nz, 0, -nx), dot = ny
    qx = nz;
    qy = 0;
    qz = -nx;
    qw = 1 + ny;
    const qLen = Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw);
    if (!Number.isFinite(qLen) || qLen < 1e-8) {
      return null;
    }
    qx /= qLen;
    qy /= qLen;
    qz /= qLen;
    qw /= qLen;
  }

  return {
    midpoint: {
      x: (start.x + end.x) * 0.5,
      y: (start.y + end.y) * 0.5,
      z: (start.z + end.z) * 0.5,
    },
    quaternion: { x: qx, y: qy, z: qz, w: qw },
    length,
    radius,
    confidence,
    region,
  };
}

function getJointRadiusScale(index: number): number {
  if (index === 0) return 1.15; // nose
  if (index <= 10) return 0.52; // facial landmarks
  if (index === 11 || index === 12 || index === 23 || index === 24) return 1.32; // shoulders & hips
  if (index === 13 || index === 14 || index === 25 || index === 26) return 1.12; // elbows & knees
  if (index === 15 || index === 16 || index === 27 || index === 28) return 0.92; // wrists & ankles
  return 0.65; // hands & feet
}

/**
 * Prepares a single frame's complete, validated 3D skeleton transforms
 * including synthetic neck/head connector derived directly from real shoulders & nose/ears.
 * Returns null if the frame lacks valid pose data.
 */
export function prepareSkeletonFrame(
  frame: PoseFrame | null,
  scaleFactor: number,
  minVisibility = 0.35,
): PreparedSkeletonFrame | null {
  if (!frame || !frame.detected || frame.worldLandmarks.length !== LANDMARK_COUNT) {
    return null;
  }

  const visThreshold = Math.min(0.25, Math.max(0.05, minVisibility * 0.5));
  const rawScenePoints: Array<Vec3 | null> = new Array(LANDMARK_COUNT);
  const visibilities: number[] = new Array(LANDMARK_COUNT);

  for (let i = 0; i < LANDMARK_COUNT; i += 1) {
    const lm = frame.worldLandmarks[i];
    const vis =
      lm && typeof lm.visibility === 'number' && Number.isFinite(lm.visibility)
        ? lm.visibility
        : 0.5;
    visibilities[i] = vis;
    rawScenePoints[i] = vis >= visThreshold ? worldLandmarkToScene(lm, scaleFactor) : null;
  }

  const groundOffsetY = computeGroundOffsetY(rawScenePoints, visibilities, visThreshold, 0.025);

  const liftedPoints: Array<Vec3 | null> = rawScenePoints.map((pt) =>
    pt ? { x: pt.x, y: pt.y + groundOffsetY, z: pt.z } : null,
  );

  const joints: JointVisual[] = [];
  for (let i = 0; i < LANDMARK_COUNT; i += 1) {
    const pt = liftedPoints[i];
    if (!pt) continue;
    joints.push({
      index: i,
      position: pt,
      radius: JOINT_BASE_RADIUS * getJointRadiusScale(i),
      confidence: visibilities[i] ?? 0,
      isHead: i <= 10,
    });
  }

  const bones: BoneTransform[] = [];
  for (const def of SKELETON_BONES) {
    const a = liftedPoints[def.start];
    const b = liftedPoints[def.end];
    if (!a || !b) continue;
    const conf = Math.min(visibilities[def.start] ?? 0, visibilities[def.end] ?? 0);
    const tx = computeBoneTransform(a, b, BONE_BASE_RADIUS * def.radiusScale, conf, def.region);
    if (tx) {
      bones.push(tx);
    }
  }

  // Real midpoint neck bone (shoulder center -> nose/ear center) purely derived from detected points
  const leftSh = liftedPoints[11];
  const rightSh = liftedPoints[12];
  const leftHip = liftedPoints[23];
  const rightHip = liftedPoints[24];
  const nose = liftedPoints[0];

  if (leftSh && rightSh && leftHip && rightHip) {
    const shMid: Vec3 = {
      x: (leftSh.x + rightSh.x) * 0.5,
      y: (leftSh.y + rightSh.y) * 0.5,
      z: (leftSh.z + rightSh.z) * 0.5,
    };
    const hipMid: Vec3 = {
      x: (leftHip.x + rightHip.x) * 0.5,
      y: (leftHip.y + rightHip.y) * 0.5,
      z: (leftHip.z + rightHip.z) * 0.5,
    };
    const spineConf = Math.min(
      visibilities[11] ?? 0,
      visibilities[12] ?? 0,
      visibilities[23] ?? 0,
      visibilities[24] ?? 0,
    );
    const spine = computeBoneTransform(hipMid, shMid, BONE_BASE_RADIUS * 1.35, spineConf, 'torso');
    if (spine) bones.push(spine);

    if (nose) {
      const neckConf = Math.min(visibilities[11] ?? 0, visibilities[12] ?? 0, visibilities[0] ?? 0);
      const neck = computeBoneTransform(shMid, nose, BONE_BASE_RADIUS * 0.9, neckConf, 'head');
      if (neck) bones.push(neck);
    }
  }

  if (joints.length === 0) return null;

  return {
    joints,
    bones,
    groundOffsetY,
    scaleFactor,
    validJointCount: joints.length,
    validBoneCount: bones.length,
  };
}
