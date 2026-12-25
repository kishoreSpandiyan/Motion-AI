import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHARACTER_CAMERA_SPECS,
  MAX_CAMERA_DISTANCE,
  MAX_POLAR_ANGLE,
  MIN_CAMERA_DISTANCE,
  MIN_POLAR_ANGLE,
  easeOutCubic,
  getCameraPoseForPreset,
} from '../src/features/viewer3d/cameraPresets.ts';

describe('cameraPresets (360° Viewer)', () => {
  it('computes safe cardinal presets above the floor for all 4 characters', () => {
    const characters = ['robot', 'cartoon', 'skeleton', 'realistic'];
    for (const id of characters) {
      assert.ok(CHARACTER_CAMERA_SPECS[id], `Missing spec for ${id}`);
      const front = getCameraPoseForPreset('front', id);
      const back = getCameraPoseForPreset('back', id);
      const right = getCameraPoseForPreset('right', id);
      const left = getCameraPoseForPreset('left', id);
      const def = getCameraPoseForPreset('default', id);

      assert.ok(front.position[2] > 0, `${id} front should be +Z`);
      assert.ok(back.position[2] < 0, `${id} back should be -Z`);
      assert.ok(right.position[0] > 0, `${id} right should be +X`);
      assert.ok(left.position[0] < 0, `${id} left should be -X`);

      for (const pose of [front, back, right, left, def]) {
        assert.ok(pose.position[1] >= 0.25, `${id} camera must remain above floor`);
        const dx = pose.position[0] - pose.target[0];
        const dy = pose.position[1] - pose.target[1];
        const dz = pose.position[2] - pose.target[2];
        const dist = Math.hypot(dx, dy, dz);
        assert.ok(dist >= MIN_CAMERA_DISTANCE && dist <= MAX_CAMERA_DISTANCE, `${id} distance out of bounds: ${dist}`);
      }
    }
  });

  it('enforces safe vertical polar limits above ground plane', () => {
    assert.ok(MIN_POLAR_ANGLE > 0);
    assert.ok(MAX_POLAR_ANGLE < Math.PI / 2);
  });

  it('interpolates easeOutCubic monotonically from 0 to 1', () => {
    assert.equal(easeOutCubic(-1), 0);
    assert.equal(easeOutCubic(0), 0);
    assert.ok(easeOutCubic(0.5) > 0.5 && easeOutCubic(0.5) < 1);
    assert.equal(easeOutCubic(1), 1);
    assert.equal(easeOutCubic(2), 1);
  });
});
