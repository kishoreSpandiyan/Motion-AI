import {
  MOTION_SEQUENCE_SCHEMA_ID,
  MOTION_SEQUENCE_SCHEMA_VERSION,
  type MotionProcessingInfo,
  type MotionQualityMetrics,
  type MotionSequence,
  type PoseFrame,
  type PoseLandmark,
  type SmoothingConfig,
  type VideoMetadata,
} from '../../types/motion.ts';

export interface BuildMotionSequenceInput {
  id?: string;
  metadata: VideoMetadata;
  smoothing: SmoothingConfig;
  processing: MotionProcessingInfo;
  frames: PoseFrame[];
  createdAt?: string;
}

export interface SequenceValidationResult {
  valid: boolean;
  errors: string[];
}

export interface MotionFingerprint {
  frameCount: number;
  detectedFrames: number;
  meanNoseX: number;
  meanNoseY: number;
  hipYRange: number;
  wristSpanStd: number;
  sampleSignature: string;
}

export function computeLandmarkMeanConfidence(landmarks: PoseLandmark[]): number {
  if (landmarks.length === 0) return 0;
  let sum = 0;
  let count = 0;
  for (const lm of landmarks) {
    if (typeof lm.visibility === 'number' && Number.isFinite(lm.visibility)) {
      sum += lm.visibility;
      count += 1;
    }
  }
  return count > 0 ? sum / count : 0;
}

export function computeMotionQualityMetrics(frames: PoseFrame[]): MotionQualityMetrics {
  const totalFrames = frames.length;
  let detectedFrames = 0;
  let visibilitySum = 0;
  let visibilityCount = 0;
  let hasWorldLandmarks = false;

  for (const frame of frames) {
    if (!frame.detected) continue;
    detectedFrames += 1;

    if (frame.worldLandmarks.length === 33) {
      hasWorldLandmarks = true;
    }

    const frameConf =
      typeof frame.confidence === 'number' && Number.isFinite(frame.confidence)
        ? frame.confidence
        : computeLandmarkMeanConfidence(frame.landmarks);

    if (frameConf > 0 || frame.landmarks.length > 0) {
      visibilitySum += frameConf;
      visibilityCount += 1;
    }
  }

  return {
    totalFrames,
    detectedFrames,
    missingFrames: totalFrames - detectedFrames,
    detectionRate: totalFrames > 0 ? detectedFrames / totalFrames : 0,
    meanVisibility: visibilityCount > 0 ? visibilitySum / visibilityCount : 0,
    hasWorldLandmarks,
  };
}

function generateId(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `seq-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function buildMotionSequence(input: BuildMotionSequenceInput): MotionSequence {
  const { metadata, smoothing, processing, frames } = input;
  const quality = computeMotionQualityMetrics(frames);

  return {
    schema: MOTION_SEQUENCE_SCHEMA_ID,
    id: input.id ?? generateId(),
    version: MOTION_SEQUENCE_SCHEMA_VERSION,
    fps: processing.extractionFps,
    durationMs: metadata.durationMs,
    frameCount: frames.length,
    sourceWidth: metadata.width,
    sourceHeight: metadata.height,
    smoothing: { ...smoothing },
    frames,
    createdAt: input.createdAt ?? new Date().toISOString(),
    delegate: processing.delegate,
    modelName: `${processing.modelName}/${processing.modelVersion}`,
    detectedFrameCount: quality.detectedFrames,
    missingFrameCount: quality.missingFrames,
    sourceVideo: {
      fileName: metadata.fileName,
      fileSize: metadata.fileSize,
      mimeType: metadata.mimeType,
      width: metadata.width,
      height: metadata.height,
      durationMs: metadata.durationMs,
    },
    processing: { ...processing },
    quality,
  };
}

export function validateMotionSequence(sequence: MotionSequence): SequenceValidationResult {
  const errors: string[] = [];

  if (!sequence.id || typeof sequence.id !== 'string') {
    errors.push('Missing sequence id.');
  }
  if (!sequence.version || typeof sequence.version !== 'string') {
    errors.push('Missing sequence version.');
  }
  if (!Number.isFinite(sequence.fps) || sequence.fps <= 0) {
    errors.push('Invalid fps value.');
  }
  if (sequence.frameCount !== sequence.frames.length) {
    errors.push(
      `frameCount (${sequence.frameCount}) does not match frames.length (${sequence.frames.length}).`,
    );
  }

  let prevProcTs = -Infinity;
  for (let i = 0; i < sequence.frames.length; i += 1) {
    const frame = sequence.frames[i]!;
    if (frame.frameIndex !== i) {
      errors.push(`Frame at index ${i} has mismatched frameIndex (${frame.frameIndex}).`);
      break;
    }
    if (!Number.isFinite(frame.timestampMs) || frame.timestampMs < 0) {
      errors.push(`Frame ${i} has invalid video timestampMs (${frame.timestampMs}).`);
      break;
    }
    if (!Number.isFinite(frame.processingTimestampMs) || frame.processingTimestampMs <= prevProcTs) {
      errors.push(
        `Frame ${i} processingTimestampMs (${frame.processingTimestampMs}) is not strictly increasing (prev: ${prevProcTs}).`,
      );
      break;
    }
    prevProcTs = frame.processingTimestampMs;

    if (frame.detected) {
      if (frame.landmarks.length !== 33) {
        errors.push(`Detected frame ${i} must contain 33 landmarks (got ${frame.landmarks.length}).`);
        break;
      }
      if (frame.worldLandmarks.length !== 0 && frame.worldLandmarks.length !== 33) {
        errors.push(
          `Detected frame ${i} worldLandmarks must be empty or length 33 (got ${frame.worldLandmarks.length}).`,
        );
        break;
      }
      const badCoord = frame.landmarks.some(
        (lm) => !Number.isFinite(lm.x) || !Number.isFinite(lm.y) || !Number.isFinite(lm.z),
      );
      if (badCoord) {
        errors.push(`Detected frame ${i} contains non-finite landmark coordinates.`);
        break;
      }
    } else if (frame.landmarks.length !== 0) {
      errors.push(`Undetected frame ${i} must not contain placeholder landmarks.`);
      break;
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Computes a deterministic summary fingerprint from real detected pose trajectories,
 * useful for verifying that distinct videos produce distinct motion sequences.
 */
export function computeMotionFingerprint(sequence: MotionSequence): MotionFingerprint {
  const detected = sequence.frames.filter((f) => f.detected && f.landmarks.length === 33);
  if (detected.length === 0) {
    return {
      frameCount: sequence.frames.length,
      detectedFrames: 0,
      meanNoseX: 0,
      meanNoseY: 0,
      hipYRange: 0,
      wristSpanStd: 0,
      sampleSignature: 'empty',
    };
  }

  let noseXSum = 0;
  let noseYSum = 0;
  let minHipY = Infinity;
  let maxHipY = -Infinity;
  const wristSpans: number[] = [];

  for (const frame of detected) {
    const nose = frame.landmarks[0]!;
    const leftHip = frame.landmarks[23]!;
    const rightHip = frame.landmarks[24]!;
    const leftWrist = frame.landmarks[15]!;
    const rightWrist = frame.landmarks[16]!;

    noseXSum += nose.x;
    noseYSum += nose.y;

    const hipMidY = (leftHip.y + rightHip.y) / 2;
    if (hipMidY < minHipY) minHipY = hipMidY;
    if (hipMidY > maxHipY) maxHipY = hipMidY;

    wristSpans.push(Math.hypot(leftWrist.x - rightWrist.x, leftWrist.y - rightWrist.y));
  }

  const meanSpan = wristSpans.reduce((a, b) => a + b, 0) / wristSpans.length;
  const variance =
    wristSpans.reduce((acc, v) => acc + (v - meanSpan) * (v - meanSpan), 0) / wristSpans.length;

  const meanNoseX = Number((noseXSum / detected.length).toFixed(4));
  const meanNoseY = Number((noseYSum / detected.length).toFixed(4));
  const hipYRange = Number((maxHipY - minHipY).toFixed(4));
  const wristSpanStd = Number(Math.sqrt(variance).toFixed(4));

  const first = detected[0]!.landmarks[0]!;
  const mid = detected[Math.floor(detected.length / 2)]!.landmarks[0]!;
  const last = detected[detected.length - 1]!.landmarks[0]!;

  const sampleSignature = [first, mid, last]
    .map((lm) => `${lm.x.toFixed(3)},${lm.y.toFixed(3)},${lm.z.toFixed(3)}`)
    .join('|');

  return {
    frameCount: sequence.frames.length,
    detectedFrames: detected.length,
    meanNoseX,
    meanNoseY,
    hipYRange,
    wristSpanStd,
    sampleSignature,
  };
}
