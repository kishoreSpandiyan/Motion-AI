import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MOTION_EXPORT_SCHEMA_ID,
  MOTION_EXPORT_SCHEMA_VERSION,
  buildMotionExportJson,
  sanitizeExportFileName,
  serializeMotionExportJson,
} from '../src/features/export/jsonExporter.ts';

function makeStandingWorldLandmarks(armRaiseY = 0.05) {
  const arr = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, visibility: 0.95 }));
  arr[0] = { x: 0, y: -0.72, z: -0.05, visibility: 0.98 };
  arr[7] = { x: 0.08, y: -0.72, z: 0, visibility: 0.95 };
  arr[8] = { x: -0.08, y: -0.72, z: 0, visibility: 0.95 };
  arr[11] = { x: 0.18, y: -0.45, z: 0, visibility: 0.99 };
  arr[12] = { x: -0.18, y: -0.45, z: 0, visibility: 0.99 };
  arr[13] = { x: 0.24, y: -0.2 + armRaiseY, z: 0, visibility: 0.95 };
  arr[14] = { x: -0.24, y: -0.2, z: 0, visibility: 0.95 };
  arr[15] = { x: 0.26, y: 0.05 + armRaiseY, z: -0.02, visibility: 0.93 };
  arr[16] = { x: -0.26, y: 0.05, z: -0.02, visibility: 0.93 };
  arr[23] = { x: 0.1, y: 0, z: 0, visibility: 0.99 };
  arr[24] = { x: -0.1, y: 0, z: 0, visibility: 0.99 };
  arr[25] = { x: 0.11, y: 0.42, z: 0, visibility: 0.95 };
  arr[26] = { x: -0.11, y: 0.42, z: 0, visibility: 0.95 };
  arr[27] = { x: 0.11, y: 0.84, z: 0, visibility: 0.95 };
  arr[28] = { x: -0.11, y: 0.84, z: 0, visibility: 0.95 };
  arr[31] = { x: 0.11, y: 0.86, z: -0.15, visibility: 0.9 };
  arr[32] = { x: -0.11, y: 0.86, z: -0.15, visibility: 0.9 };
  return arr;
}

describe('jsonExporter', () => {
  it('sanitizes arbitrary project names into safe filenames', () => {
    assert.equal(sanitizeExportFileName('  Burpee Form Check #1! '), 'burpee-form-check-1');
    assert.equal(sanitizeExportFileName('***'), 'motioncraft-capture');
  });

  it('builds versioned JSON payload with computed joint rotations and honest missing frames', () => {
    const sequence = {
      id: 'seq-1',
      version: '1.1.0',
      fps: 12,
      durationMs: 250,
      frameCount: 3,
      sourceWidth: 640,
      sourceHeight: 360,
      smoothing: { enabled: true, windowSize: 5, minVisibility: 0.5, maxGapFrames: 3 },
      createdAt: '2026-12-24T10:00:00.000Z',
      frames: [
        {
          frameIndex: 0,
          timestampMs: 0,
          processingTimestampMs: 1,
          detected: true,
          trackingStatus: 'detected',
          confidence: 0.94,
          landmarks: makeStandingWorldLandmarks(0),
          worldLandmarks: makeStandingWorldLandmarks(0),
        },
        {
          frameIndex: 1,
          timestampMs: 125,
          processingTimestampMs: 125,
          detected: false,
          trackingStatus: 'tracking-lost',
          confidence: 0,
          landmarks: [],
          worldLandmarks: [],
        },
        {
          frameIndex: 2,
          timestampMs: 250,
          processingTimestampMs: 250,
          detected: true,
          interpolated: true,
          trackingStatus: 'interpolated',
          confidence: 0.8,
          landmarks: makeStandingWorldLandmarks(-0.4),
          worldLandmarks: makeStandingWorldLandmarks(-0.4),
        },
      ],
    };

    const payload = buildMotionExportJson({
      projectId: 'proj-1',
      projectName: 'Burpee Form Check',
      characterId: 'robot',
      sequence,
      includeJointRotations: true,
      exportedAt: '2026-12-24T12:00:00.000Z',
    });

    assert.equal(payload.schema, MOTION_EXPORT_SCHEMA_ID);
    assert.equal(payload.version, MOTION_EXPORT_SCHEMA_VERSION);
    assert.equal(payload.project.selectedCharacter, 'robot');
    assert.equal(payload.frames.length, 3);
    assert.ok(payload.boneHierarchy.length >= 13);

    // Frame 0 has computed unit quaternion rotations
    assert.ok(payload.frames[0].jointRotations?.hips);
    const q = payload.frames[0].jointRotations.leftUpperArm;
    assert.ok(q);
    const norm = Math.hypot(q.x, q.y, q.z, q.w);
    assert.ok(Math.abs(norm - 1) < 1e-4, `Expected unit quaternion, got norm=${norm}`);

    // Frame 1 (tracking-lost) honestly omits jointRotations
    assert.equal(payload.frames[1].detected, false);
    assert.equal(payload.frames[1].jointRotations, undefined);

    // Serialization round-trips cleanly
    const { json, fileName, byteSize } = serializeMotionExportJson(payload);
    assert.equal(fileName, 'burpee-form-check-robot-motion.json');
    assert.ok(byteSize > 100);
    const parsed = JSON.parse(json);
    assert.equal(parsed.schema, MOTION_EXPORT_SCHEMA_ID);
    assert.equal(parsed.frames.length, 3);
  });
});
