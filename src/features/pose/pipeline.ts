import type {
  MotionSequence,
  PipelineErrorCode,
  PipelineErrorInfo,
  PoseFrame,
  PoseLoadProgress,
  PoseProcessingProgress,
  PoseProcessingStats,
  SmoothingConfig,
  VideoMetadata,
} from '@/types';
import { extractVideoFrames } from '@/features/video';
import {
  MEDIAPIPE_PACKAGE_VERSION,
  POSE_MODEL_NAME,
  POSE_MODEL_VERSION,
} from './constants';
import { detectPoseOnCanvas, ensurePoseLandmarker } from './poseLandmarkerService';
import {
  buildMotionSequence,
  computeLandmarkMeanConfidence,
  validateMotionSequence,
} from './sequenceBuilder';
import { applySmoothingToSequence } from '@/features/retargeting';

export class MotionPipelineError extends Error {
  readonly code: PipelineErrorCode;
  readonly recoverable: boolean;

  constructor(code: PipelineErrorCode, message: string, recoverable = true, cause?: unknown) {
    super(message, cause ? { cause } : undefined);
    this.name = 'MotionPipelineError';
    this.code = code;
    this.recoverable = recoverable;
  }

  toInfo(): PipelineErrorInfo {
    return {
      code: this.code,
      message: this.message,
      recoverable: this.recoverable,
    };
  }
}

export interface RunPosePipelineOptions {
  videoUrl: string;
  metadata: VideoMetadata;
  targetFps: number;
  maxProcessingWidth: number;
  allowCpuFallback: boolean;
  forceCpu?: boolean;
  minConfidence: number;
  smoothingConfig: SmoothingConfig;
  signal?: AbortSignal;
  onLoadProgress?: (progress: PoseLoadProgress) => void;
  onFrameProgress?: (
    progress: PoseProcessingProgress,
    frame: PoseFrame,
    frameCanvas: HTMLCanvasElement,
  ) => void;
}

export interface RunPosePipelineResult {
  sequence: MotionSequence;
  stats: PoseProcessingStats;
}

function validatePipelineOptions(options: RunPosePipelineOptions): void {
  if (!options.videoUrl) {
    throw new MotionPipelineError('INVALID_CONFIG', 'No video source URL was provided.', false);
  }
  if (!Number.isFinite(options.targetFps) || options.targetFps < 1 || options.targetFps > 60) {
    throw new MotionPipelineError(
      'INVALID_CONFIG',
      `Sampling FPS (${options.targetFps}) must be between 1 and 60.`,
      false,
    );
  }
  if (
    !Number.isFinite(options.maxProcessingWidth) ||
    options.maxProcessingWidth < 160 ||
    options.maxProcessingWidth > 1920
  ) {
    throw new MotionPipelineError(
      'INVALID_CONFIG',
      `Processing width (${options.maxProcessingWidth}) must be between 160 and 1920 px.`,
      false,
    );
  }
  if (!Number.isFinite(options.minConfidence) || options.minConfidence <= 0 || options.minConfidence >= 1) {
    throw new MotionPipelineError(
      'INVALID_CONFIG',
      `Minimum confidence (${options.minConfidence}) must be between 0 and 1.`,
      false,
    );
  }
}

export function classifyPipelineError(error: unknown): PipelineErrorInfo {
  if (error instanceof MotionPipelineError) {
    return error.toInfo();
  }
  if (error instanceof DOMException && error.name === 'AbortError') {
    return {
      code: 'CANCELLED',
      message: 'Motion processing was cancelled.',
      recoverable: true,
    };
  }
  const message =
    error instanceof Error ? error.message : 'An unexpected error occurred during motion processing.';
  return {
    code: 'UNKNOWN',
    message,
    recoverable: true,
  };
}

export async function runPoseDetectionPipeline(
  options: RunPosePipelineOptions,
): Promise<RunPosePipelineResult> {
  validatePipelineOptions(options);

  const {
    videoUrl,
    metadata,
    targetFps,
    maxProcessingWidth,
    allowCpuFallback,
    forceCpu = false,
    minConfidence,
    smoothingConfig,
    signal,
    onLoadProgress,
    onFrameProgress,
  } = options;

  const startWall = performance.now();

  let landmarkerHandle: Awaited<ReturnType<typeof ensurePoseLandmarker>>;
  try {
    landmarkerHandle = await ensurePoseLandmarker({
      allowCpuFallback,
      forceCpu,
      minPoseDetectionConfidence: minConfidence,
      minPosePresenceConfidence: minConfidence,
      minTrackingConfidence: minConfidence,
      onProgress: onLoadProgress,
    });
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message : String(error);
    const isModelFetch = rawMsg.toLowerCase().includes('model') || rawMsg.toLowerCase().includes('fetch');
    throw new MotionPipelineError(
      isModelFetch ? 'MODEL_LOAD_FAILED' : 'RUNTIME_INIT_FAILED',
      rawMsg,
      true,
      error,
    );
  }

  const { landmarker, delegate } = landmarkerHandle;

  if (signal?.aborted) {
    throw new DOMException('Pose detection cancelled', 'AbortError');
  }

  const frames: PoseFrame[] = [];
  let framesWithPose = 0;
  let framesMissingPose = 0;
  let totalInferenceMs = 0;

  // Enforce strictly increasing timestamps for this run (service also guards globally)
  let lastRunTimestamp = -1;

  let summary: Awaited<ReturnType<typeof extractVideoFrames>>;
  try {
    summary = await extractVideoFrames(videoUrl, {
      targetFps,
      maxWidth: maxProcessingWidth,
      signal,
      onFrame: (extracted, totalFrames) => {
        const monotonicRequest = Math.max(extracted.videoTimeMs, lastRunTimestamp + 1);
        lastRunTimestamp = monotonicRequest;

        let detection: ReturnType<typeof detectPoseOnCanvas>;
        try {
          detection = detectPoseOnCanvas(landmarker, extracted.canvas, monotonicRequest);
        } catch (error) {
          throw new MotionPipelineError(
            'INFERENCE_FAILED',
            `Pose inference failed on frame ${extracted.frameIndex}: ${
              error instanceof Error ? error.message : 'Unknown error'
            }`,
            true,
            error,
          );
        }

        totalInferenceMs += detection.inferenceMs;

        if (detection.detected) {
          framesWithPose += 1;
        } else {
          framesMissingPose += 1;
        }

        const confidence = detection.detected
          ? computeLandmarkMeanConfidence(detection.landmarks)
          : 0;

        const poseFrame: PoseFrame = {
          frameIndex: extracted.frameIndex,
          timestampMs: extracted.videoTimeMs,
          processingTimestampMs: detection.processingTimestampMs,
          detected: detection.detected,
          confidence,
          landmarks: detection.landmarks,
          worldLandmarks: detection.worldLandmarks,
        };

        frames.push(poseFrame);

        const percent = Math.min(100, Math.round(((extracted.frameIndex + 1) / totalFrames) * 100));
        onFrameProgress?.(
          {
            frameIndex: extracted.frameIndex,
            totalFrames,
            videoTimeMs: extracted.videoTimeMs,
            processingTimestampMs: detection.processingTimestampMs,
            detected: detection.detected,
            framesWithPose,
            framesMissingPose,
            percent,
          },
          poseFrame,
          extracted.canvas,
        );
      },
    });
  } catch (error) {
    if (error instanceof MotionPipelineError) {
      throw error;
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new MotionPipelineError(
      'FRAME_EXTRACTION_FAILED',
      error instanceof Error ? error.message : 'Failed to extract frames from video.',
      true,
      error,
    );
  }

  const elapsedMs = performance.now() - startWall;
  const framesProcessed = frames.length;
  const averageInferenceMs = framesProcessed > 0 ? totalInferenceMs / framesProcessed : 0;

  const rawSequence = buildMotionSequence({
    metadata,
    smoothing: smoothingConfig,
    processing: {
      extractionFps: targetFps,
      processingWidth: summary.processingWidth,
      processingHeight: summary.processingHeight,
      delegate,
      modelName: POSE_MODEL_NAME,
      modelVersion: POSE_MODEL_VERSION,
      wasmPackageVersion: MEDIAPIPE_PACKAGE_VERSION,
      minConfidence,
      averageInferenceMs,
      elapsedMs,
    },
    frames,
  });

  const rawValidation = validateMotionSequence(rawSequence);
  if (!rawValidation.valid) {
    throw new MotionPipelineError(
      'INFERENCE_FAILED',
      `Captured motion sequence failed integrity check: ${rawValidation.errors.join('; ')}`,
      true,
    );
  }

  // Apply temporal smoothing while retaining untouched captures in rawSequence.frames -> sequence.rawFrames
  const sequence = applySmoothingToSequence(rawSequence, smoothingConfig);
  const smoothedValidation = validateMotionSequence(sequence);
  if (!smoothedValidation.valid) {
    throw new MotionPipelineError(
      'INFERENCE_FAILED',
      `Smoothed motion sequence failed integrity check: ${smoothedValidation.errors.join('; ')}`,
      true,
    );
  }

  const stats: PoseProcessingStats = {
    delegate,
    modelName: POSE_MODEL_NAME,
    modelVersion: POSE_MODEL_VERSION,
    wasmPackageVersion: MEDIAPIPE_PACKAGE_VERSION,
    framesProcessed,
    framesWithPose,
    framesMissingPose,
    elapsedMs,
    averageInferenceMs,
    processingWidth: summary.processingWidth,
    processingHeight: summary.processingHeight,
    extractionFps: targetFps,
    cancelled: summary.cancelled,
  };

  return { sequence, stats };
}
