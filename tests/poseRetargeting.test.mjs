import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  HUMANOID_BONE_MAPPINGS,
  clampQuatAngle,
  normalizeQuat,
  quatFromUnitVectors,
  retargetPoseFrame,
} from '../src/features/retargeting/poseRetargeting.ts';

function makeStandingWorldLandmarks({ raiseLeftArm = false, stepRightLeg = false } = {}) {
  const pts = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0.95, presence: 0.99 }));
  // Facing camera (+Z): subject's left is +X, subject's right is -X; Y is down
  pts[0] = { x: 0, y: -0.78, z: -0.05, visibility: 0.95, presence: 0.99 }; // nose
  pts[7] = { x: 0.08, y: -0.76, z: 0, visibility: 0.95, presence: 0.99 }; // L ear
  pts[8] = { x: -0.08, y: -0.76, z: 0, visibility: 0.95, presence: 0.99 }; // R ear
  pts[11] = { x: 0.2, y: -0.54, z: 0, visibility: 0.95, presence: 0.99 }; // L shoulder
  pts[12] = { x: -0.2, y: -0.54, z: 0, visibility: 0.95, presence: 0.99 }; // R shoulder

  if (raiseLeftArm) {
    // Raise left arm straight up (-Y in MediaPipe world)
    pts[13] = { x: 0.22, y: -0.84, z: 0, visibility: 0.95, presence: 0.99 };
    pts[15] = { x: 0.22, y: -1.12, z: 0, visibility: 0.95, presence: 0.99 };
  } else {
    // Arms hanging naturally down (+Y in MediaPipe world)
    pts[13] = { x: 0.22, y: -0.24, z: 0, visibility: 0.95, presence: 0.99 };
    pts[15] = { x: 0.23, y: 0.04, z: 0, visibility: 0.95, presence: 0.99 };
  }

  pts[14] = { x: -0.22, y: -0.24, z: 0, visibility: 0.95, presence: 0.99 };
  pts[16] = { x: -0.23, y: 0.04, z: 0, visibility: 0.95, presence: 0.99 };

  pts[23] = { x: 0.11, y: 0, z: 0, visibility: 0.95, presence: 0.99 }; // L hip
  pts[24] = { x: -0.11, y: 0, z: 0, visibility: 0.95, presence: 0.99 }; // R hip
  pts[25] = { x: 0.12, y: 0.42, z: 0, visibility: 0.95, presence: 0.99 }; // L knee
  pts[27] = { x: 0.12, y: 0.84, z: 0, visibility: 0.95, presence: 0.99 }; // L ankle
  pts[31] = { x: 0.12, y: 0.88, z: -0.14, visibility: 0.95, presence: 0.99 }; // L foot

  if (stepRightLeg) {
    pts[26] = { x: -0.12, y: 0.34, z: -0.25, visibility: 0.95, presence: 0.99 }; // R knee forward
    pts[28] = { x: -0.12, y: 0.72, z: -0.18, visibility: 0.95, presence: 0.99 }; // R ankle
    pts[32] = { x: -0.12, y: 0.76, z: -0.32, visibility: 0.95, presence: 0.99 }; // R foot
  } else {
    pts[26] = { x: -0.12, y: 0.42, z: 0, visibility: 0.95, presence: 0.99 };
    pts[28] = { x: -0.12, y: 0.84, z: 0, visibility: 0.95, presence: 0.99 };
    pts[32] = { x: -0.12, y: 0.88, z: -0.14, visibility: 0.95, presence: 0.99 };
  }
  return pts;
}

function makeFrame(worldLandmarks, detected = true) {
  return {
    frameIndex: 0,
    timestampMs: 0,
    processingTimestampMs: 1,
    detected,
    confidence: detected ? 0.95 : 0,
    landmarks: [],
    worldLandmarks: detected ? worldLandmarks : [],
  };
}

test('quatFromUnitVectors produces normalized shortest-arc rotations and clamps angles', () => {
  const q180 = quatFromUnitVectors({ x: 0, y: -1, z: 0 }, { x: 0, y: 1, z: 0 });
  const len = Math.hypot(q180.x, q180.y, q180.z, q180.w);
  assert.ok(Math.abs(len - 1) < 1e-6);
  // 180 deg rotation has w close to 0
  assert.ok(Math.abs(q180.w) < 1e-4);

  const clamped = clampQuatAngle(q180, Math.PI / 2);
  const clampedAngle = 2 * Math.acos(Math.min(1, Math.abs(clamped.w)));
  assert.ok(Math.abs(clampedAngle - Math.PI / 2) < 1e-3);

  assert.deepEqual(normalizeQuat({ x: Number.NaN, y: 0, z: 0, w: 0 }), { x: 0, y: 0, z: 0, w: 1 });
});

test('retargetPoseFrame drives all mapped bones cleanly with unit quaternions on standing pose', () => {
  const pose = retargetPoseFrame(makeFrame(makeStandingWorldLandmarks()), 0.5);
  assert.ok(pose);
  assert.equal(pose.drivenBoneCount, HUMANOID_BONE_MAPPINGS.length + 1);
  assert.deepEqual(pose.fallbackBones, []);

  for (const [bone, q] of Object.entries(pose.localRotations)) {
    const qLen = Math.hypot(q.x, q.y, q.z, q.w);
    assert.ok(Number.isFinite(qLen) && Math.abs(qLen - 1) < 1e-5, `bone ${bone} not normalized`);
  }
});

test('retargetPoseFrame responds to arm-raising and leg-stepping movements distinctly', () => {
  const neutral = retargetPoseFrame(makeFrame(makeStandingWorldLandmarks()), 0.5);
  const raised = retargetPoseFrame(makeFrame(makeStandingWorldLandmarks({ raiseLeftArm: true })), 0.5);
  const stepped = retargetPoseFrame(makeFrame(makeStandingWorldLandmarks({ stepRightLeg: true })), 0.5);

  assert.ok(neutral && raised && stepped);

  // Raising left arm should rotate leftUpperArm dramatically relative to neutral (~170 deg clamped)
  const armDelta =
    Math.abs(raised.localRotations.leftUpperArm.w - neutral.localRotations.leftUpperArm.w) +
    Math.abs(raised.localRotations.leftUpperArm.x - neutral.localRotations.leftUpperArm.x) +
    Math.abs(raised.localRotations.leftUpperArm.z - neutral.localRotations.leftUpperArm.z);
  assert.ok(armDelta > 0.7, `expected significant leftUpperArm rotation (delta=${armDelta})`);

  // Stepping right leg forward should rotate rightUpperLeg
  const legDelta = Math.abs(
    stepped.localRotations.rightUpperLeg.x - neutral.localRotations.rightUpperLeg.x,
  );
  assert.ok(legDelta > 0.15, `expected significant rightUpperLeg rotation (delta=${legDelta})`);
});

test('retargetPoseFrame handles missing/undetected frames and low-visibility limbs safely', () => {
  assert.equal(retargetPoseFrame(null), null);
  assert.equal(retargetPoseFrame(makeFrame([], false)), null);

  const pts = makeStandingWorldLandmarks();
  // Mark left wrist as occluded/invisible -> leftForeArm falls back cleanly to rest pose
  pts[15] = { x: 0.23, y: 0.04, z: 0, visibility: 0.02, presence: 0.1 };
  const pose = retargetPoseFrame(makeFrame(pts), 0.5);
  assert.ok(pose);
  assert.ok(pose.fallbackBones.includes('leftForeArm'));
  assert.deepEqual(pose.localRotations.leftForeArm, { x: 0, y: 0, z: 0, w: 1 });
});
