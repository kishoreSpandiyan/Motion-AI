import type { CharacterId } from '../../types/character.ts';
import type {
  FrameTrackingStatus,
  MotionProcessingInfo,
  MotionQualityMetrics,
  MotionSequence,
  MotionSourceVideoInfo,
  PoseLandmark,
  SmoothingConfig,
  SmoothingStats,
} from '../../types/motion.ts';
import {
  HUMANOID_BONE_MAPPINGS,
  retargetPoseFrame,
  type HumanoidBoneName,
  type Quat,
} from '../retargeting/poseRetargeting.ts';

export const MOTION_EXPORT_SCHEMA_ID = 'motioncraft.motion-export' as const;
export const MOTION_EXPORT_SCHEMA_VERSION = '1.0.0' as const;

export interface ExportedJointRotationMap {
  [boneName: string]: Quat;
}

export interface MotionExportFrame {
  frameIndex: number;
  timestampMs: number;
  detected: boolean;
  interpolated: boolean;
  trackingStatus: FrameTrackingStatus;
  confidence?: number;
  landmarks: PoseLandmark[];
  worldLandmarks: PoseLandmark[];
  /** Computed local-space quaternion rotations when 3D world landmarks are available. */
  jointRotations?: Partial<Record<HumanoidBoneName, Quat>>;
}

export interface MotionExportPayload {
  schema: typeof MOTION_EXPORT_SCHEMA_ID;
  version: typeof MOTION_EXPORT_SCHEMA_VERSION;
  exportedAt: string;
  project: {
    id: string;
    name: string;
    selectedCharacter: CharacterId;
  };
  sequence: {
    id: string;
    sourceSchemaVersion: string;
    fps: number;
    durationMs: number;
    frameCount: number;
    sourceWidth: number;
    sourceHeight: number;
    smoothing: SmoothingConfig;
    smoothingStats?: SmoothingStats;
    quality?: MotionQualityMetrics;
    sourceVideo?: MotionSourceVideoInfo;
    processing?: MotionProcessingInfo;
  };
  boneHierarchy: Array<{
    bone: HumanoidBoneName;
    parent: HumanoidBoneName | null;
    startIndex: number | 'hipMid' | 'shoulderMid' | 'root';
    endIndex: number | 'shoulderMid' | 'earMid' | 'hipMid';
  }>;
  frames: MotionExportFrame[];
}

export interface BuildMotionExportJsonOptions {
  projectId: string;
  projectName: string;
  characterId: CharacterId;
  sequence: MotionSequence;
  includeJointRotations?: boolean;
  exportedAt?: string;
}

/**
 * Converts an arbitrary project name into a clean, portable filename stem.
 */
export function sanitizeExportFileName(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'motioncraft-capture';
}

/**
 * Builds a versioned, strictly typed JSON export payload containing timestamped
 * 2D/3D pose coordinates and computed local-space quaternion joint rotations.
 */
export function buildMotionExportJson({
  projectId,
  projectName,
  characterId,
  sequence,
  includeJointRotations = true,
  exportedAt = new Date().toISOString(),
}: BuildMotionExportJsonOptions): MotionExportPayload {
  const minVisibility = sequence.smoothing.minVisibility ?? 0.5;

  const frames: MotionExportFrame[] = sequence.frames.map((frame) => {
    const trackingStatus: FrameTrackingStatus =
      frame.trackingStatus ??
      (frame.interpolated ? 'interpolated' : frame.detected ? 'detected' : 'tracking-lost');

    const exportedFrame: MotionExportFrame = {
      frameIndex: frame.frameIndex,
      timestampMs: frame.timestampMs,
      detected: frame.detected,
      interpolated: Boolean(frame.interpolated),
      trackingStatus,
      confidence: frame.confidence,
      landmarks: frame.landmarks,
      worldLandmarks: frame.worldLandmarks,
    };

    if (includeJointRotations && frame.detected && frame.worldLandmarks.length === 33) {
      const retargeted = retargetPoseFrame(frame, minVisibility);
      if (retargeted) {
        exportedFrame.jointRotations = retargeted.localRotations;
      }
    }

    return exportedFrame;
  });

  return {
    schema: MOTION_EXPORT_SCHEMA_ID,
    version: MOTION_EXPORT_SCHEMA_VERSION,
    exportedAt,
    project: {
      id: projectId,
      name: projectName,
      selectedCharacter: characterId,
    },
    sequence: {
      id: sequence.id,
      sourceSchemaVersion: sequence.version,
      fps: sequence.fps,
      durationMs: sequence.durationMs,
      frameCount: frames.length,
      sourceWidth: sequence.sourceWidth,
      sourceHeight: sequence.sourceHeight,
      smoothing: sequence.smoothing,
      smoothingStats: sequence.smoothingStats,
      quality: sequence.quality,
      sourceVideo: sequence.sourceVideo,
      processing: sequence.processing,
    },
    boneHierarchy: [
      {
        bone: 'hips',
        parent: null,
        startIndex: 'root',
        endIndex: 'hipMid',
      },
      ...HUMANOID_BONE_MAPPINGS.map((mapping) => ({
        bone: mapping.bone,
        parent: mapping.parent,
        startIndex: mapping.startIndex,
        endIndex: mapping.endIndex,
      })),
    ],
    frames,
  };
}

export function serializeMotionExportJson(payload: MotionExportPayload): {
  json: string;
  fileName: string;
  byteSize: number;
} {
  const json = JSON.stringify(payload, null, 2);
  const stem = sanitizeExportFileName(payload.project.name);
  const fileName = `${stem}-${payload.project.selectedCharacter}-motion.json`;
  const byteSize = new TextEncoder().encode(json).byteLength;
  return { json, fileName, byteSize };
}
