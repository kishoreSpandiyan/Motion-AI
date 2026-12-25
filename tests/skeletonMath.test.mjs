import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  TARGET_HUMAN_HEIGHT_METERS,
  computeBoneTransform,
  computeGroundOffsetY,
  computeSequenceBodyScale,
  prepareSkeletonFrame,
  worldLandmarkToScene,
} from '../src/features/viewer3d/skeletonMath.ts';

function makeStandingWorldPose(heightScale = 1, visibility = 0.95) {
  // MediaPipe world coordinates: X right, Y down (head negative Y, feet positive Y), Z away
  const pts = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility, presence: 0.99 }));
  pts[0] = { x: 0, y: -0.8 * heightScale, z: -0.05, visibility, presence: 0.99 }; // nose
  pts[7] = { x: -0.08, y: -0.78 * heightScale, z: 0, visibility, presence: 0.99 }; // left ear
  pts[8] = { x: 0.08, y: -0.78 * heightScale, z: 0, visibility, presence: 0.99 }; // right ear
  pts[11] = { x: -0.2, y: -0.55 * heightScale, z: 0, visibility, presence: 0.99 }; // L shoulder
  pts[12] = { x: 0.2, y: -0.55 * heightScale, z: 0, visibility, presence: 0.99 }; // R shoulder
  pts[13] = { x: -0.35, y: -0.3 * heightScale, z: -0.05, visibility, presence: 0.99 }; // L elbow
  pts[14] = { x: 0.35, y: -0.3 * heightScale, z: -0.05, visibility, presence: 0.99 }; // R elbow
  pts[15] = { x: -0.45, y: -0.05 * heightScale, z: -0.1, visibility, presence: 0.99 }; // L wrist
  pts[16] = { x: 0.45, y: -0.05 * heightScale, z: -0.1, visibility, presence: 0.99 }; // R wrist
  pts[23] = { x: -0.12, y: 0, z: 0, visibility, presence: 0.99 }; // L hip
  pts[24] = { x: 0.12, y: 0, z: 0, visibility, presence: 0.99 }; // R hip
  pts[25] = { x: -0.13, y: 0.42 * heightScale, z: 0, visibility, presence: 0.99 }; // L knee
  pts[26] = { x: 0.13, y: 0.42 * heightScale, z: 0, visibility, presence: 0.99 }; // R knee
  pts[27] = { x: -0.13, y: 0.84 * heightScale, z: 0, visibility, presence: 0.99 }; // L ankle
  pts[28] = { x: 0.13, y: 0.84 * heightScale, z: 0, visibility, presence: 0.99 }; // R ankle
  pts[29] = { x: -0.13, y: 0.88 * heightScale, z: 0.06, visibility, presence: 0.99 }; // L heel
  pts[30] = { x: 0.13, y: 0.88 * heightScale, z: 0.06, visibility, presence: 0.99 }; // R heel
  pts[31] = { x: -0.13, y: 0.88 * heightScale, z: -0.14, visibility, presence: 0.99 }; // L foot
  pts[32] = { x: 0.13, y: 0.88 * heightScale, z: -0.14, visibility, presence: 0.99 }; // R foot
  return pts;
}

test('worldLandmarkToScene flips MediaPipe Y-down/Z-away to Three.js Y-up and rejects non-finite values', () => {
  const pt = worldLandmarkToScene({ x: 0.2, y: -0.5, z: 0.1 }, 2);
  assert.deepEqual(pt, { x: 0.4, y: 1.0, z: -0.2 });

  assert.equal(worldLandmarkToScene(undefined), null);
  assert.equal(worldLandmarkToScene({ x: Number.NaN, y: 0, z: 0 }), null);
  assert.equal(worldLandmarkToScene({ x: 0, y: Number.POSITIVE_INFINITY, z: 0 }), null);
});

test('computeSequenceBodyScale normalizes human height stably without extreme scaling', () => {
  const frames = [
    {
      frameIndex: 0,
      timestampMs: 0,
      processingTimestampMs: 1,
      detected: true,
      landmarks: [],
      worldLandmarks: makeStandingWorldPose(0.8),
    },
    {
      frameIndex: 1,
      timestampMs: 67,
      processingTimestampMs: 67,
      detected: true,
      landmarks: [],
      worldLandmarks: makeStandingWorldPose(0.8),
    },
  ];
  const scale = computeSequenceBodyScale(frames, 0.35);
  // Span of 0.8 * (0.88 - (-0.8)) = 1.344m -> target 1.72 / 1.344 ~= 1.28
  assert.ok(scale > 1.2 && scale < 1.36, `unexpected scale: ${scale}`);
  assert.ok(Math.abs(1.344 * scale - TARGET_HUMAN_HEIGHT_METERS) < 0.05);
});

test('computeGroundOffsetY prefers visible foot landmarks over higher body joints', () => {
  const pts = Array.from({ length: 33 }, () => null);
  const vis = Array.from({ length: 33 }, () => 0.9);
  pts[11] = { x: 0, y: 0.5, z: 0 }; // shoulder
  pts[27] = { x: 0, y: -0.82, z: 0 }; // ankle (lowest foot)
  const offset = computeGroundOffsetY(pts, vis, 0.3, 0.025);
  assert.ok(Math.abs(offset - 0.845) < 1e-6);
});

test('computeBoneTransform produces normalized unit quaternion and rejects degenerate/NaN inputs', () => {
  const bone = computeBoneTransform({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }, 0.02, 0.9, 'leg');
  assert.ok(bone);
  assert.equal(bone.length, 1);
  assert.equal(bone.midpoint.y, -0.5);
  const qLen = Math.hypot(bone.quaternion.x, bone.quaternion.y, bone.quaternion.z, bone.quaternion.w);
  assert.ok(Math.abs(qLen - 1) < 1e-6);

  // Coincident endpoints & NaN must return null (never emit invalid transforms)
  assert.equal(computeBoneTransform({ x: 1, y: 1, z: 1 }, { x: 1, y: 1, z: 1 }, 0.02, 0.9, 'arm'), null);
  assert.equal(
    computeBoneTransform({ x: Number.NaN, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 0.02, 0.9, 'arm'),
    null,
  );
});

test('prepareSkeletonFrame grounds standing pose cleanly and returns null on missing/invalid frames', () => {
  assert.equal(prepareSkeletonFrame(null, 1), null);
  assert.equal(
    prepareSkeletonFrame(
      {
        frameIndex: 0,
        timestampMs: 0,
        processingTimestampMs: 1,
        detected: false,
        landmarks: [],
        worldLandmarks: [],
      },
      1,
    ),
    null,
  );

  const prepared = prepareSkeletonFrame(
    {
      frameIndex: 0,
      timestampMs: 0,
      processingTimestampMs: 1,
      detected: true,
      landmarks: [],
      worldLandmarks: makeStandingWorldPose(1),
    },
    1,
    0.5,
  );
  assert.ok(prepared);
  assert.ok(prepared.validJointCount === 33);
  assert.ok(prepared.validBoneCount >= 20);

  // Lowest foot joint grounded near y = 0.025
  const minY = Math.min(...prepared.joints.map((j) => j.position.y));
  assert.ok(Math.abs(minY - 0.025) < 1e-4, `expected grounded minY=0.025, got ${minY}`);

  // All bones & joints finite
  for (const b of prepared.bones) {
    assert.ok(Number.isFinite(b.length) && b.length > 0);
    assert.ok(Number.isFinite(b.quaternion.w));
  }
});
