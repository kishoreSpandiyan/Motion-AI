import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BIPED_SOLVE_ORDER,
  buildTorsoBasis,
  retargetBipedPoseFrame,
} from '../src/features/retargeting/bipedRetargeting.ts';

function makeRestProfile() {
  const id = { x: 0, y: 0, z: 0, w: 1 };
  const dirs = {
    hips: { x: 0, y: 1, z: 0 },
    spine: { x: 0, y: 1, z: 0 },
    spine1: { x: 0, y: 1, z: 0 },
    spine2: { x: 0, y: 1, z: 0 },
    neck: { x: 0, y: 1, z: 0 },
    head: { x: 0, y: 1, z: 0 },
    leftClavicle: { x: 1, y: 0, z: 0 },
    leftUpperArm: { x: 0.7, y: -0.7, z: 0 },
    leftForeArm: { x: 0.7, y: -0.7, z: 0 },
    leftHand: { x: 0.7, y: -0.7, z: 0 },
    rightClavicle: { x: -1, y: 0, z: 0 },
    rightUpperArm: { x: -0.7, y: -0.7, z: 0 },
    rightForeArm: { x: -0.7, y: -0.7, z: 0 },
    rightHand: { x: -0.7, y: -0.7, z: 0 },
    leftUpperLeg: { x: 0, y: -1, z: 0 },
    leftLowerLeg: { x: 0, y: -1, z: 0 },
    leftFoot: { x: 0, y: 0, z: 1 },
    rightUpperLeg: { x: 0, y: -1, z: 0 },
    rightLowerLeg: { x: 0, y: -1, z: 0 },
    rightFoot: { x: 0, y: 0, z: 1 },
  };
  const bones = {};
  for (const key of BIPED_SOLVE_ORDER) {
    bones[key] = {
      restLocalQuat: { ...id },
      restWorldQuat: { ...id },
      restParentWorldQuat: { ...id },
      restWorldDir: dirs[key],
    };
  }
  return {
    restBasisWorldQuat: { ...id },
    modelFacingCorrectionY: 0,
    bones,
  };
}

function makeStandingFrame({ leftArmUp = false, occludedLeftArm = false, stepRight = false } = {}) {
  const arr = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0.95 }));
  arr[0] = { x: 0, y: -0.72, z: -0.05, visibility: 0.98 };
  arr[7] = { x: 0.08, y: -0.72, z: 0, visibility: 0.95 };
  arr[8] = { x: -0.08, y: -0.72, z: 0, visibility: 0.95 };
  arr[11] = { x: 0.18, y: -0.45, z: 0, visibility: 0.99 };
  arr[12] = { x: -0.18, y: -0.45, z: 0, visibility: 0.99 };
  arr[13] = {
    x: 0.25,
    y: leftArmUp ? -0.82 : -0.18,
    z: 0,
    visibility: occludedLeftArm ? 0 : 0.96,
  };
  arr[15] = {
    x: 0.28,
    y: leftArmUp ? -1.08 : 0.08,
    z: 0,
    visibility: occludedLeftArm ? 0 : 0.94,
  };
  arr[14] = { x: -0.25, y: -0.18, z: 0, visibility: 0.96 };
  arr[16] = { x: -0.28, y: 0.08, z: 0, visibility: 0.94 };
  arr[17] = { x: 0.3, y: leftArmUp ? -1.16 : 0.16, z: 0.02, visibility: occludedLeftArm ? 0 : 0.9 };
  arr[19] = { x: 0.27, y: leftArmUp ? -1.16 : 0.16, z: -0.02, visibility: occludedLeftArm ? 0 : 0.9 };
  arr[18] = { x: -0.3, y: 0.16, z: 0.02, visibility: 0.9 };
  arr[20] = { x: -0.27, y: 0.16, z: -0.02, visibility: 0.9 };
  arr[23] = { x: 0.1, y: 0, z: 0, visibility: 0.99 };
  arr[24] = { x: -0.1, y: 0, z: 0, visibility: 0.99 };
  arr[25] = { x: 0.1, y: 0.42, z: 0, visibility: 0.95 };
  arr[26] = { x: -0.1, y: 0.42, z: stepRight ? -0.3 : 0, visibility: 0.95 };
  arr[27] = { x: 0.1, y: 0.84, z: 0, visibility: 0.95 };
  arr[28] = { x: -0.1, y: 0.82, z: stepRight ? -0.45 : 0, visibility: 0.95 };
  arr[31] = { x: 0.1, y: 0.86, z: -0.14, visibility: 0.9 };
  arr[32] = { x: -0.1, y: 0.84, z: stepRight ? -0.58 : -0.14, visibility: 0.9 };
  return {
    frameIndex: 0,
    timestampMs: 0,
    processingTimestampMs: 1,
    detected: true,
    landmarks: arr,
    worldLandmarks: arr,
  };
}

describe('bipedRetargeting (Maya Athlete GLB)', () => {
  it('builds right-handed orthonormal torso basis facing +Z', () => {
    const q = buildTorsoBasis({ x: 0.1, y: 0, z: 0 }, { x: -0.1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
    assert.ok(q);
    assert.ok(Math.abs(q.w - 1) < 1e-4);
    assert.ok(Math.hypot(q.x, q.y, q.z) < 1e-4);
  });

  it('produces valid unit quaternions for all 20 Biped bones including hands', () => {
    const pose = retargetBipedPoseFrame(makeStandingFrame(), makeRestProfile(), 0.5);
    assert.ok(pose);
    assert.equal(BIPED_SOLVE_ORDER.length, 20);
    for (const key of BIPED_SOLVE_ORDER) {
      const q = pose.localRotations[key];
      const norm = Math.hypot(q.x, q.y, q.z, q.w);
      assert.ok(Number.isFinite(norm) && Math.abs(norm - 1) < 1e-4, `Invalid quat on ${key}: ${norm}`);
    }
  });

  it('produces distinct rotations for arm-raising, stepping, and occluded-arm fallback', () => {
    const rest = makeRestProfile();
    const stand = retargetBipedPoseFrame(makeStandingFrame(), rest, 0.5);
    const armUp = retargetBipedPoseFrame(makeStandingFrame({ leftArmUp: true }), rest, 0.5);
    const step = retargetBipedPoseFrame(makeStandingFrame({ stepRight: true }), rest, 0.5);
    const occluded = retargetBipedPoseFrame(makeStandingFrame({ occludedLeftArm: true }), rest, 0.5);

    assert.ok(Math.abs(stand.localRotations.leftUpperArm.z - armUp.localRotations.leftUpperArm.z) > 0.35);
    assert.ok(Math.abs(stand.localRotations.rightUpperLeg.x - step.localRotations.rightUpperLeg.x) > 0.15);
    assert.ok(Math.abs(occluded.localRotations.leftUpperArm.z) > 0.1);
  });

  it('returns null safely on null/undetected frames', () => {
    assert.equal(retargetBipedPoseFrame(null, makeRestProfile()), null);
  });
});
