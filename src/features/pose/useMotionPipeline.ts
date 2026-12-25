import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  MotionSequence,
  PipelineErrorInfo,
  PipelineStatus,
  PoseFrame,
  PoseLoadProgress,
  PoseProcessingProgress,
  PoseProcessingStats,
  SmoothingConfig,
  VideoMetadata,
} from '@/types';
import {
  classifyPipelineError,
  runPoseDetectionPipeline,
  type RunPosePipelineResult,
} from './pipeline';
import { disposePoseLandmarker } from './poseLandmarkerService';
import { applySmoothingToSequence } from '@/features/retargeting';

export interface StartPipelineParams {
  videoUrl: string;
  metadata: VideoMetadata;
  targetFps: number;
  maxProcessingWidth: number;
  allowCpuFallback: boolean;
  forceCpu?: boolean;
  minConfidence: number;
  smoothingConfig: SmoothingConfig;
  onFramePreview?: (frame: PoseFrame, frameCanvas: HTMLCanvasElement) => void;
  onComplete?: (result: RunPosePipelineResult) => void;
  onError?: (info: PipelineErrorInfo) => void;
}

export interface UseMotionPipelineReturn {
  status: PipelineStatus;
  setStatus: (status: PipelineStatus) => void;
  sequence: MotionSequence | null;
  stats: PoseProcessingStats | null;
  loadProgress: PoseLoadProgress | null;
  frameProgress: PoseProcessingProgress | null;
  errorInfo: PipelineErrorInfo | null;
  attemptCount: number;
  isBusy: boolean;
  canRetry: boolean;
  start: (params: StartPipelineParams) => Promise<RunPosePipelineResult | null>;
  applySmoothing: (config: SmoothingConfig) => void;
  loadSequence: (sequence: MotionSequence) => void;
  cancel: () => void;
  retry: () => Promise<RunPosePipelineResult | null>;
  reset: () => void;
}

/**
 * Reusable motion processing state machine supporting Start, Cancel, Retry,
 * Reset, progress tracking, and deterministic resource cleanup on unmount.
 */
export function useMotionPipeline(): UseMotionPipelineReturn {
  const [status, setStatus] = useState<PipelineStatus>('idle');
  const [sequence, setSequence] = useState<MotionSequence | null>(null);
  const [stats, setStats] = useState<PoseProcessingStats | null>(null);
  const [loadProgress, setLoadProgress] = useState<PoseLoadProgress | null>(null);
  const [frameProgress, setFrameProgress] = useState<PoseProcessingProgress | null>(null);
  const [errorInfo, setErrorInfo] = useState<PipelineErrorInfo | null>(null);
  const [attemptCount, setAttemptCount] = useState(0);

  const abortControllerRef = useRef<AbortController | null>(null);
  const lastParamsRef = useRef<StartPipelineParams | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortControllerRef.current?.abort();
      disposePoseLandmarker();
    };
  }, []);

  const reset = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setSequence(null);
    setStats(null);
    setLoadProgress(null);
    setFrameProgress(null);
    setErrorInfo(null);
    setStatus('idle');
  }, []);

  const cancel = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const start = useCallback(
    async (params: StartPipelineParams): Promise<RunPosePipelineResult | null> => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      lastParamsRef.current = params;

      setAttemptCount((prev) => prev + 1);
      setSequence(null);
      setStats(null);
      setLoadProgress(null);
      setFrameProgress(null);
      setErrorInfo(null);
      setStatus('loading-model');

      try {
        const result = await runPoseDetectionPipeline({
          videoUrl: params.videoUrl,
          metadata: params.metadata,
          targetFps: params.targetFps,
          maxProcessingWidth: params.maxProcessingWidth,
          allowCpuFallback: params.allowCpuFallback,
          forceCpu: params.forceCpu,
          minConfidence: params.minConfidence,
          smoothingConfig: params.smoothingConfig,
          signal: controller.signal,
          onLoadProgress: (progress) => {
            if (!mountedRef.current) return;
            setLoadProgress(progress);
            if (progress.stage === 'ready') {
              setStatus('detecting');
            }
          },
          onFrameProgress: (progress, frame, frameCanvas) => {
            if (!mountedRef.current) return;
            setStatus('detecting');
            setFrameProgress(progress);
            params.onFramePreview?.(frame, frameCanvas);
          },
        });

        if (!mountedRef.current) return null;

        setSequence(result.sequence);
        setStats(result.stats);
        setStatus(result.stats.cancelled ? 'cancelled' : 'complete');
        params.onComplete?.(result);
        return result;
      } catch (error) {
        if (!mountedRef.current) return null;

        const info = classifyPipelineError(error);
        if (info.code === 'CANCELLED') {
          setStatus('cancelled');
          return null;
        }

        setErrorInfo(info);
        setStatus('error');
        params.onError?.(info);
        return null;
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [],
  );

  const applySmoothing = useCallback((config: SmoothingConfig) => {
    setSequence((prev) => {
      if (!prev) return prev;
      return applySmoothingToSequence(prev, config);
    });
  }, []);

  const loadSequence = useCallback((nextSequence: MotionSequence) => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setErrorInfo(null);
    setLoadProgress(null);
    setFrameProgress(null);
    setSequence(nextSequence);
    setStats(
      nextSequence.processing
        ? {
            delegate: nextSequence.processing.delegate,
            modelName: nextSequence.processing.modelName,
            modelVersion: nextSequence.processing.modelVersion,
            wasmPackageVersion: nextSequence.processing.wasmPackageVersion,
            framesProcessed: nextSequence.frameCount,
            framesWithPose: nextSequence.detectedFrameCount ?? nextSequence.quality?.detectedFrames ?? 0,
            framesMissingPose: nextSequence.missingFrameCount ?? nextSequence.quality?.missingFrames ?? 0,
            elapsedMs: nextSequence.processing.elapsedMs,
            averageInferenceMs: nextSequence.processing.averageInferenceMs,
            processingWidth: nextSequence.processing.processingWidth,
            processingHeight: nextSequence.processing.processingHeight,
            extractionFps: nextSequence.processing.extractionFps,
            cancelled: false,
          }
        : null,
    );
    setStatus('complete');
  }, []);

  const retry = useCallback(async (): Promise<RunPosePipelineResult | null> => {
    const saved = lastParamsRef.current;
    if (!saved) return null;
    // Clear cached landmarker if previous attempt failed during runtime init or inference
    if (errorInfo && (errorInfo.code === 'RUNTIME_INIT_FAILED' || errorInfo.code === 'INFERENCE_FAILED')) {
      disposePoseLandmarker();
    }
    return start(saved);
  }, [errorInfo, start]);

  const isBusy =
    status === 'validating' ||
    status === 'loading-model' ||
    status === 'extracting' ||
    status === 'detecting' ||
    status === 'smoothing';

  const canRetry =
    !isBusy &&
    lastParamsRef.current !== null &&
    (status === 'error' || status === 'cancelled');

  return {
    status,
    setStatus,
    sequence,
    stats,
    loadProgress,
    frameProgress,
    errorInfo,
    attemptCount,
    isBusy,
    canRetry,
    start,
    applySmoothing,
    loadSequence,
    cancel,
    retry,
    reset,
  };
}
