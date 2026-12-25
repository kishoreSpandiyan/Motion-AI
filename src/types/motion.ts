export type WorkflowStageId =
  | 'upload'
  | 'extract'
  | 'detect'
  | 'track'
  | 'smooth'
  | 'retarget'
  | 'preview'
  | 'export';

export interface WorkflowStage {
  id: WorkflowStageId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface PoseLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
  presence?: number;
}

export type FrameTrackingStatus = 'detected' | 'interpolated' | 'tracking-lost';

export interface PoseFrame {
  frameIndex: number;
  /** Video presentation timestamp relative to video start (ms). */
  timestampMs: number;
  /** Strictly increasing timestamp passed to MediaPipe detectForVideo (ms). */
  processingTimestampMs: number;
  /** True when MediaPipe detected a human pose OR a short gap was safely interpolated. */
  detected: boolean;
  /** True when landmarks were linearly interpolated across a short missing gap. */
  interpolated?: boolean;
  /** Explicit tracking quality state for each frame. */
  trackingStatus?: FrameTrackingStatus;
  /** Mean landmark visibility confidence across detected landmarks (0..1). */
  confidence?: number;
  /** 33 normalized image-space landmarks ([0..1] x/y), empty when detected is false. */
  landmarks: PoseLandmark[];
  /** 33 metric 3D world landmarks centered at hip midpoint (meters), empty if unavailable. */
  worldLandmarks: PoseLandmark[];
}

export type PoseDelegate = 'GPU' | 'CPU';

export interface PoseLoadProgress {
  stage: 'downloading-model' | 'initializing-runtime' | 'ready';
  message: string;
  loadedBytes?: number;
  totalBytes?: number;
  percent: number;
}

export interface PoseProcessingProgress {
  frameIndex: number;
  totalFrames: number;
  videoTimeMs: number;
  processingTimestampMs: number;
  detected: boolean;
  framesWithPose: number;
  framesMissingPose: number;
  percent: number;
}

export interface PoseProcessingStats {
  delegate: PoseDelegate;
  modelName: string;
  modelVersion: string;
  wasmPackageVersion: string;
  framesProcessed: number;
  framesWithPose: number;
  framesMissingPose: number;
  elapsedMs: number;
  averageInferenceMs: number;
  processingWidth: number;
  processingHeight: number;
  extractionFps: number;
  cancelled: boolean;
}

export interface SmoothingConfig {
  enabled: boolean;
  windowSize: number;
  minVisibility: number;
  /** Maximum consecutive missing frames to linearly interpolate (default 3). */
  maxGapFrames?: number;
}

export interface SmoothingStats {
  enabled: boolean;
  windowSize: number;
  minVisibility: number;
  maxGapFrames: number;
  interpolatedFrames: number;
  unrecoveredGapFrames: number;
  sanitizedLandmarks: number;
  /** Mean second-derivative acceleration magnitude across detected image landmarks before smoothing. */
  jitterBefore: number;
  /** Mean second-derivative acceleration magnitude across detected image landmarks after smoothing. */
  jitterAfter: number;
  /** Percentage reduction in jitter (0..100, clamped >= 0). */
  jitterReductionPercent: number;
}

export interface MotionSourceVideoInfo {
  fileName: string;
  fileSize: number;
  mimeType: string;
  width: number;
  height: number;
  durationMs: number;
}

export interface MotionProcessingInfo {
  extractionFps: number;
  processingWidth: number;
  processingHeight: number;
  delegate: PoseDelegate;
  modelName: string;
  modelVersion: string;
  wasmPackageVersion: string;
  minConfidence: number;
  averageInferenceMs: number;
  elapsedMs: number;
}

export interface MotionQualityMetrics {
  totalFrames: number;
  detectedFrames: number;
  missingFrames: number;
  /** Ratio of detected frames to total processed frames (0..1). */
  detectionRate: number;
  /** Mean landmark visibility across detected frames (0..1). */
  meanVisibility: number;
  /** True when at least one detected frame contains 33 3D world landmarks. */
  hasWorldLandmarks: boolean;
}

export const MOTION_SEQUENCE_SCHEMA_ID = 'motioncraft.motion-sequence' as const;
export const MOTION_SEQUENCE_SCHEMA_VERSION = '1.1.0' as const;

export interface MotionSequence {
  schema?: typeof MOTION_SEQUENCE_SCHEMA_ID;
  id: string;
  version: string;
  fps: number;
  durationMs: number;
  frameCount: number;
  sourceWidth: number;
  sourceHeight: number;
  smoothing: SmoothingConfig;
  /** Active (raw or smoothed) frame array used for preview, retargeting, and export. */
  frames: PoseFrame[];
  /** Original untouched MediaPipe captures retained whenever smoothing is applied. */
  rawFrames?: PoseFrame[];
  /** Quantitative diagnostics computed by the temporal smoothing engine. */
  smoothingStats?: SmoothingStats;
  createdAt: string;
  delegate?: PoseDelegate;
  modelName?: string;
  detectedFrameCount?: number;
  missingFrameCount?: number;
  sourceVideo?: MotionSourceVideoInfo;
  processing?: MotionProcessingInfo;
  quality?: MotionQualityMetrics;
}

export type PipelineErrorCode =
  | 'INVALID_CONFIG'
  | 'MODEL_LOAD_FAILED'
  | 'RUNTIME_INIT_FAILED'
  | 'FRAME_EXTRACTION_FAILED'
  | 'INFERENCE_FAILED'
  | 'CANCELLED'
  | 'UNKNOWN';

export interface PipelineErrorInfo {
  code: PipelineErrorCode;
  message: string;
  recoverable: boolean;
}

export interface VideoMetadata {
  fileName: string;
  fileSize: number;
  mimeType: string;
  durationMs: number;
  width: number;
  height: number;
  estimatedFps: number;
}

export type PipelineStatus =
  | 'idle'
  | 'validating'
  | 'ready'
  | 'loading-model'
  | 'extracting'
  | 'detecting'
  | 'smoothing'
  | 'complete'
  | 'cancelled'
  | 'error';
