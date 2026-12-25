import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SHIBU_REST_VECTORS,
  VRM_NODE_NAMES,
  retargetVrmPoseFrame,
} from '../src/features/retargeting/vrmRetargeting.ts';

function makeStandingFrame({ leftArmUp = false, rightLegForward = false } = {}) {
  const arr = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0.95 }));
  // MediaPipe worldLandmarks: X right (viewer), Y down, Z away
  arr[0] = { x: 0, y: -0.72, z: -0.05, visibility: 0.98 };
  arr[7] = { x: 0.08, y: -0.72, z: 0, visibility: 0.95 };
  arr[8] = { x: -0.08, y: -0.72, z: 0, visibility: 0.95 };
  arr[11] = { x: 0.18, y: -0.45, z: 0, visibility: 0.99 };
  arr[12] = { x: -0.18, y: -0.45, z: 0, visibility: 0.99 };
  if (leftArmUp) {
    arr[13] = { x: 0.22, y: -0.75, z: 0, visibility: 0.96 };
    arr[15] = { x: 0.24, y: -1.02, z: 0, visibility: 0.94 };
  } else {
    arr[13] = { x: 0.22, y: -0.18, z: 0, visibility: 0.96 };
    arr[15] = { x: 0.24, y: 0.08, z: -0.02, visibility: 0.94 };
  }
  arr[14] = { x: -0.22, y: -0.18, z: 0, visibility: 0.96 };
  arr[16] = { x: -0.24, y: 0.08, z: -0.02, visibility: 0.94 };
  arr[23] = { x: 0.1, y: 0, z: 0, visibility: 0.99 };
  arr[24] = { x: -0.1, y: 0, z: 0, visibility: 0.99 };
  arr[25] = { x: 0.1, y: 0.42, z: 0, visibility: 0.95 };
  arr[26] = { x: -0.1, y: 0.42, z: rightLegForward ? -0.32 : 0, visibility: 0.95 };
  arr[27] = { x: 0.1, y: 0.84, z: 0, visibility: 0.95 };
  arr[28] = { x: -0.1, y: 0.82, z: rightLegForward ? -0.45 : 0, visibility: 0.95 };
  arr[31] = { x: 0.1, y: 0.85, z: -0.14, visibility: 0.9 };
  arr[32] = { x: -0.1, y: 0.83, z: rightLegForward ? -0.58 : -0.14, visibility: 0.9 };
  return {
    frameIndex: 0,
    timestampMs: 0,
    processingTimestampMs: 1,
    detected: true,
    landmarks: arr,
    worldLandmarks: arr,
  };
}

describe('vrmRetargeting (Shibu Cartoon GLB)', () => {
  it('maps all 15 humanoid VRM bone nodes cleanly with unit quaternions', () => {
    const pose = retargetVrmPoseFrame(makeStandingFrame(), 0.5, DEFAULT_SHIBU_REST_VECTORS);
    assert.ok(pose);
    assert.equal(Object.keys(VRM_NODE_NAMES).length, 15);
    assert.equal(pose.drivenBoneCount, 15);

    for (const [bone, q] of Object.entries(pose.localRotations)) {
      assert.ok(Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.z) && Number.isFinite(q.w), `NaN on ${bone}`);
      const norm = Math.hypot(q.x, q.y, q.z, q.w);
      assert.ok(Math.abs(norm - 1) < 1e-4, `Expected unit quat on ${bone}, got ${norm}`);
    }
  });

  it('produces distinct local rotations for arm-raising and leg-stepping movements', () => {
    const rest = retargetVrmPoseFrame(makeStandingFrame(), 0.5);
    const armUp = retargetVrmPoseFrame(makeStandingFrame({ leftArmUp: true }), 0.5);
    const legStep = retargetVrmPoseFrame(makeStandingFrame({ rightLegForward: true }), 0.5);

    const armDiff = Math.abs(rest.localRotations.leftUpperArm.z - armUp.localRotations.leftUpperArm.z);
    const legDiff = Math.abs(rest.localRotations.rightUpperLeg.x - legStep.localRotations.rightUpperLeg.x);

    assert.ok(armDiff > 0.35, `Expected strong leftUpperArm rotation delta, got ${armDiff}`);
    assert.ok(legDiff > 0.15, `Expected distinct rightUpperLeg step delta, got ${legDiff}`);
  });

  it('relaxes occluded upper arms downward instead of sticking out in T-pose', () => {
    const frame = makeStandingFrame();
    // Mark left elbow(13) occluded with zero visibility
    frame.worldLandmarks[13] = { x: 0.22, y: -0.18, z: 0, visibility: 0 };
    const pose = retargetVrmPoseFrame(frame, 0.5);
    assert.ok(pose);
    // Relaxed fallback rotates upperArm significantly away from identity T-pose
    assert.ok(Math.abs(pose.localRotations.leftUpperArm.z) > 0.5);
  });

  it('returns null safely on missing or undetected frames', () => {
    assert.equal(retargetVrmPoseFrame(null), null);
    assert.equal(
      retargetVrmPoseFrame({
        frameIndex: 0,
        timestampMs: 0,
        processingTimestampMs: 1,
        detected: false,
        landmarks: [],
        worldLandmarks: [],
      }),
      null,
    );
  });
});
