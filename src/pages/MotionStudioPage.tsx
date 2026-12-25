import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  Box,
  CheckCircle2,
  Cpu,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileJson,
  Film,
  FlipHorizontal2,
  Maximize2,
  Minimize2,
  Orbit,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Save,
  ScanLine,
  Settings,
  SlidersHorizontal,
  Square,
  Upload,
} from 'lucide-react';
import { CHARACTERS, DEFAULT_SETTINGS, ROUTES } from '@/lib/constants';
import {
  getProjectById,
  isQuotaExceededError,
  loadSettings,
  markProjectExported,
  saveExportRecord,
  saveProject,
} from '@/lib/db';
import { cn, formatBytes } from '@/lib/utils';
import type {
  AppSettings,
  CharacterId,
  MotionProject,
  PerformanceSettings,
  PoseFrame,
  SmoothingConfig,
  VideoMetadata,
} from '@/types';
import {
  captureVideoThumbnail,
  validateAndLoadVideo,
  VideoDropzone,
  type ValidatedVideo,
} from '@/features/video';
import {
  buildMotionExportJson,
  MOTION_EXPORT_SCHEMA_VERSION,
  serializeMotionExportJson,
  triggerBlobDownload,
} from '@/features/export';
import {
  clearOverlayCanvas,
  drawPoseOverlay,
  LandmarkInspector,
  MEDIAPIPE_PACKAGE_VERSION,
  POSE_MODEL_NAME,
  POSE_MODEL_VERSION,
  useMotionPipeline,
} from '@/features/pose';
import {
  formatPlaybackTime,
  PLAYBACK_SPEED_OPTIONS,
} from '@/features/viewer3d/playbackClock';
import { usePlaybackClock } from '@/features/viewer3d/usePlaybackClock';
import type { CameraPresetId } from '@/features/viewer3d/cameraPresets';
import type { CameraSnapshot } from '@/features/viewer3d/StudioPreviewCanvas';
import type { Mp4Resolution } from '@/features/export/mp4Exporter';
import { PageTransition } from '@/components/common';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Progress,
  Select,
  Skeleton,
  Switch,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  useToast,
} from '@/components/ui';

const StudioPreviewCanvas = lazy(() => import('@/features/viewer3d/StudioPreviewCanvas'));

const STUDIO_CHARACTER_ORDER: CharacterId[] = ['robot', 'cartoon', 'skeleton', 'realistic'];

function getCharacterShortLabel(id: CharacterId): string {
  if (id === 'robot') return 'Robot';
  if (id === 'cartoon') return 'Cartoon';
  if (id === 'realistic') return 'Realistic Human';
  return 'Skeleton';
}

function defaultProjectName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return withoutExt || 'Untitled Motion Capture';
}

export function MotionStudioPage() {
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const projectParamId = searchParams.get('project');

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterId>('skeleton');
  const [smoothing, setSmoothing] = useState<SmoothingConfig>(DEFAULT_SETTINGS.defaultSmoothing);
  const [samplingFps, setSamplingFps] = useState<PerformanceSettings['targetExtractionFps']>(
    DEFAULT_SETTINGS.performance.targetExtractionFps,
  );

  const [video, setVideo] = useState<ValidatedVideo | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [loadedProject, setLoadedProject] = useState<{
    id: string;
    name: string;
    createdAt: string;
    videoMetadata?: VideoMetadata;
    thumbnailDataUrl?: string;
  } | null>(null);

  const [forceCpu, setForceCpu] = useState(false);
  const [showOverlay, setShowOverlay] = useState(true);

  const {
    status,
    setStatus,
    sequence,
    stats,
    loadProgress,
    frameProgress,
    errorInfo,
    isBusy,
    canRetry,
    start: startPipeline,
    applySmoothing: applyPipelineSmoothing,
    loadSequence,
    cancel: cancelPipeline,
    retry: retryPipeline,
    reset: resetPipeline,
  } = useMotionPipeline();

  const [compareRaw, setCompareRaw] = useState(false);
  const [mirrorVideo, setMirrorVideo] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [view360Active, setView360Active] = useState(false);
  const [activeCameraPreset, setActiveCameraPreset] = useState<CameraPresetId | null>(null);
  const [cameraPresetTrigger, setCameraPresetTrigger] = useState(0);
  const cameraSnapshotGetterRef = useRef<(() => CameraSnapshot) | null>(null);

  const handleCameraSnapshotGetter = useCallback((getter: () => CameraSnapshot) => {
    cameraSnapshotGetterRef.current = getter;
  }, []);

  const handleSelectCameraPreset = useCallback((preset: CameraPresetId) => {
    setActiveCameraPreset(preset);
    setCameraPresetTrigger((prev) => prev + 1);
  }, []);

  const handleUserOrbit = useCallback(() => {
    setActiveCameraPreset(null);
  }, []);

  // Save Project dialog state
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [savingProject, setSavingProject] = useState(false);
  const [showInspector, setShowInspector] = useState(false);

  // Export Motion dialog state
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'json' | 'glb' | 'mp4' | null>(null);
  const [mp4Resolution, setMp4Resolution] = useState<Mp4Resolution>('720p');
  const [mp4Progress, setMp4Progress] = useState<number>(0);
  const [mp4StatusText, setMp4StatusText] = useState<string>('');
  const mp4AbortRef = useRef<AbortController | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastExportResult, setLastExportResult] = useState<{
    format: 'json' | 'glb' | 'mp4';
    fileName: string;
    byteSize: number;
    summary: string;
    blobStored: boolean;
  } | null>(null);

  const stageContainerRef = useRef<HTMLDivElement>(null);
  const videoElRef = useRef<HTMLVideoElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const videoObjectUrlRef = useRef<string | null>(null);
  const usingNativeFullscreenRef = useRef(false);

  const activeFramesList = useMemo(() => {
    if (!sequence) return [];
    if (compareRaw && sequence.rawFrames && sequence.rawFrames.length === sequence.frames.length) {
      return sequence.rawFrames;
    }
    return sequence.frames;
  }, [sequence, compareRaw]);

  const {
    currentTimeMs,
    durationMs,
    activeFrameIndex,
    isPlaying,
    loopEnabled,
    playbackSpeed,
    togglePlayback,
    pause: pausePlayback,
    restart: restartPlayback,
    seek: seekPlayback,
    stepFrame,
    setLoopEnabled,
    setPlaybackSpeed,
    reset: resetPlayback,
    handleVideoPlay,
    handleVideoPause,
    handleVideoEnded,
    handleVideoLoadedMetadata,
  } = usePlaybackClock({
    videoRef: videoElRef,
    frames: activeFramesList,
    mediaDurationMs: video?.metadata.durationMs ?? sequence?.durationMs ?? 0,
    hasVideo: Boolean(video),
    initialSpeed: 1,
    initialLoop: true,
  });

  const hasPlayableMedia = Boolean(video) || activeFramesList.length > 0;

  const currentFrame = useMemo(() => {
    if (activeFramesList.length === 0 || activeFrameIndex < 0 || activeFrameIndex >= activeFramesList.length) {
      return null;
    }
    return activeFramesList[activeFrameIndex] ?? null;
  }, [activeFramesList, activeFrameIndex]);

  const updateSmoothing = (patch: Partial<SmoothingConfig>) => {
    setSmoothing((prev) => {
      const next: SmoothingConfig = {
        ...prev,
        ...patch,
      };
      if (sequence) {
        applyPipelineSmoothing(next);
      }
      return next;
    });
  };

  const orderedCharacters = useMemo(
    () =>
      STUDIO_CHARACTER_ORDER.map((id) => CHARACTERS.find((c) => c.id === id)!).filter(Boolean),
    [],
  );

  // Load saved Intel i5 defaults from IndexedDB
  useEffect(() => {
    let cancelled = false;
    loadSettings()
      .then((stored) => {
        if (cancelled) return;
        setSettings(stored);
        setSamplingFps(stored.performance.targetExtractionFps);
        setPlaybackSpeed(stored.defaultPlaybackSpeed ?? 1);
        if (!projectParamId) {
          setSelectedCharacter(stored.defaultCharacter);
          setSmoothing(stored.defaultSmoothing);
        }
      })
      .catch(() => {
        // Keep defaults if IndexedDB is blocked
      });
    return () => {
      cancelled = true;
    };
  }, [projectParamId, setPlaybackSpeed]);

  // Open saved project from IndexedDB when ?project=<id> is provided
  useEffect(() => {
    if (!projectParamId) return;
    let cancelled = false;
    getProjectById(projectParamId)
      .then((project) => {
        if (cancelled) return;
        if (!project) {
          toast({
            title: 'Project not found',
            description: 'That project may have been deleted from IndexedDB.',
            variant: 'warning',
          });
          setSearchParams({}, { replace: true });
          return;
        }
        setLoadedProject({
          id: project.id,
          name: project.name,
          createdAt: project.createdAt,
          videoMetadata: project.videoMetadata,
          thumbnailDataUrl: project.thumbnailDataUrl,
        });
        setProjectName(project.name);
        setSelectedCharacter(project.selectedCharacter);
        if (project.motionSequence) {
          const seq = project.motionSequence;
          const isValidSequence =
            Array.isArray(seq.frames) &&
            typeof seq.durationMs === 'number' &&
            Number.isFinite(seq.durationMs) &&
            seq.smoothing !== undefined;

          if (!isValidSequence) {
            toast({
              title: 'Saved motion data is corrupted',
              description: 'The project opened without motion frames. Upload the source video to regenerate.',
              variant: 'warning',
            });
            return;
          }

          setSmoothing(seq.smoothing);
          loadSequence(seq);
          const firstDetected = seq.frames.find((f) => f && f.detected);
          seekPlayback(
            firstDetected && Number.isFinite(firstDetected.timestampMs)
              ? firstDetected.timestampMs
              : 0,
            { pause: true },
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          toast({
            title: 'Unable to open project',
            description: 'IndexedDB could not be read.',
            variant: 'error',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [loadSequence, projectParamId, seekPlayback, setSearchParams, toast]);

  // Sync fullscreen state with browser Fullscreen API (handles Escape key exit cleanly)
  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = document.fullscreenElement === stageContainerRef.current;
      usingNativeFullscreenRef.current = active;
      setIsFullscreen(active);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Close CSS fallback fullscreen on Escape
  useEffect(() => {
    if (!isFullscreen || usingNativeFullscreenRef.current) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isFullscreen]);

  // Cleanup object URLs on unmount (useMotionPipeline & usePlaybackClock clean up their resources)
  useEffect(() => {
    return () => {
      if (videoObjectUrlRef.current) {
        URL.revokeObjectURL(videoObjectUrlRef.current);
      }
    };
  }, []);

  const renderOverlayForFrame = useCallback(
    (frame: PoseFrame | null, backgroundFrame: HTMLCanvasElement | null = null) => {
      const canvas = overlayCanvasRef.current;
      if (!canvas) return;

      if (!video || (!backgroundFrame && (!showOverlay || !frame || !frame.detected))) {
        clearOverlayCanvas(canvas);
        return;
      }

      drawPoseOverlay(
        canvas,
        showOverlay && frame && frame.detected ? frame.landmarks : [],
        video.metadata.width,
        video.metadata.height,
        {
          minVisibility: smoothing.minVisibility,
          pixelRatioCap: settings.performance.pixelRatioCap,
          backgroundFrame,
        },
      );
    },
    [showOverlay, video, smoothing.minVisibility, settings.performance.pixelRatioCap],
  );

  // Keep latest overlay drawer in refs so ResizeObserver attaches ONCE (no per-frame teardown)
  const latestFrameRef = useRef<PoseFrame | null>(currentFrame);
  const latestRenderOverlayRef = useRef(renderOverlayForFrame);
  latestFrameRef.current = currentFrame;
  latestRenderOverlayRef.current = renderOverlayForFrame;

  useEffect(() => {
    renderOverlayForFrame(currentFrame);
  }, [currentFrame, renderOverlayForFrame]);

  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => {
      latestRenderOverlayRef.current(latestFrameRef.current);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [video]);

  const handleToggleFullscreen = useCallback(async () => {
    const container = stageContainerRef.current;
    if (!container) return;

    if (document.fullscreenElement === container) {
      try {
        await document.exitFullscreen();
      } catch {
        setIsFullscreen(false);
      }
      return;
    }

    if (isFullscreen) {
      setIsFullscreen(false);
      return;
    }

    if (typeof container.requestFullscreen === 'function') {
      try {
        await container.requestFullscreen();
        return;
      } catch {
        // Fallback to CSS viewport fullscreen when browser/policy rejects native fullscreen
      }
    }
    usingNativeFullscreenRef.current = false;
    setIsFullscreen(true);
  }, [isFullscreen]);

  // Studio keyboard shortcuts (Space: play/pause, R: restart, F: fullscreen, Arrows: step/seek)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (saveDialogOpen || isBusy) return;

      if (e.code === 'Space' && hasPlayableMedia) {
        e.preventDefault();
        void togglePlayback();
      } else if ((e.key === 'r' || e.key === 'R') && hasPlayableMedia && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        restartPlayback();
      } else if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        void handleToggleFullscreen();
      } else if (e.key === 'ArrowLeft' && hasPlayableMedia) {
        e.preventDefault();
        if (isPlaying) {
          seekPlayback(currentTimeMs - 1000);
        } else {
          stepFrame(-1);
        }
      } else if (e.key === 'ArrowRight' && hasPlayableMedia) {
        e.preventDefault();
        if (isPlaying) {
          seekPlayback(currentTimeMs + 1000);
        } else {
          stepFrame(1);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentTimeMs,
    handleToggleFullscreen,
    hasPlayableMedia,
    isBusy,
    isPlaying,
    restartPlayback,
    saveDialogOpen,
    seekPlayback,
    stepFrame,
    togglePlayback,
  ]);

  const resetResults = () => {
    resetPipeline();
    resetPlayback();
    if (overlayCanvasRef.current) {
      clearOverlayCanvas(overlayCanvasRef.current);
    }
  };

  const handleFileSelected = async (file: File) => {
    resetResults();
    setVideoError(null);
    setStatus('validating');

    try {
      const validated = await validateAndLoadVideo(file);
      if (videoObjectUrlRef.current) {
        URL.revokeObjectURL(videoObjectUrlRef.current);
      }
      videoObjectUrlRef.current = validated.objectUrl;
      setVideo(validated);
      setProjectName(defaultProjectName(validated.metadata.fileName));
      setStatus('ready');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to validate the selected video file.';
      setVideoError(message);
      setStatus(video ? 'ready' : 'error');
    }
  };

  const handleClearVideo = () => {
    if (videoObjectUrlRef.current) {
      URL.revokeObjectURL(videoObjectUrlRef.current);
      videoObjectUrlRef.current = null;
    }
    setVideo(null);
    setVideoError(null);
    setProjectName('');
    resetResults();
  };

  const handleGenerateResult = (
    result: NonNullable<Awaited<ReturnType<typeof startPipeline>>>,
  ) => {
    if (result.sequence.frames.length > 0) {
      const firstDetectedIdx = result.sequence.frames.findIndex((f) => f.detected);
      const targetIdx = firstDetectedIdx >= 0 ? firstDetectedIdx : 0;
      const targetFrame = result.sequence.frames[targetIdx]!;
      seekPlayback(targetFrame.timestampMs, { pause: true });
      renderOverlayForFrame(targetFrame, null);
    } else if (overlayCanvasRef.current) {
      clearOverlayCanvas(overlayCanvasRef.current);
    }

    if (!result.stats.cancelled) {
      toast({
        title: 'Motion generated',
        description: `Detected pose in ${result.stats.framesWithPose} / ${result.stats.framesProcessed} frames (${result.stats.delegate}).`,
        variant: result.stats.framesWithPose > 0 ? 'success' : 'warning',
      });
    }
  };

  const handleGenerateMotion = async () => {
    if (!video || isBusy) return;
    pausePlayback();
    seekPlayback(0, { pause: true });
    if (overlayCanvasRef.current) {
      clearOverlayCanvas(overlayCanvasRef.current);
    }

    await startPipeline({
      videoUrl: video.objectUrl,
      metadata: video.metadata,
      targetFps: samplingFps,
      maxProcessingWidth: settings.performance.maxProcessingWidth,
      allowCpuFallback: settings.performance.preferCpuFallback,
      forceCpu,
      minConfidence: smoothing.minVisibility,
      smoothingConfig: smoothing,
      onFramePreview: (frame, frameCanvas) => {
        renderOverlayForFrame(frame, frameCanvas);
      },
      onComplete: handleGenerateResult,
      onError: (info) => {
        toast({
          title: 'Motion generation failed',
          description: info.message,
          variant: 'error',
        });
      },
    });
  };

  const handleRetry = async () => {
    if (!canRetry) return;
    pausePlayback();
    seekPlayback(0, { pause: true });
    await retryPipeline();
  };

  const handleCancel = () => {
    cancelPipeline();
  };

  const handleTimelineScrub = (nextTimeMs: number) => {
    seekPlayback(nextTimeMs);
  };

  const handleOpenSaveDialog = () => {
    if (!sequence) return;
    if (!projectName.trim()) {
      const sourceName =
        loadedProject?.name ??
        video?.metadata.fileName ??
        sequence.sourceVideo?.fileName ??
        'Motion Capture';
      setProjectName(loadedProject ? loadedProject.name : defaultProjectName(sourceName));
    }
    setSaveDialogOpen(true);
  };

  const handleSaveProject = async () => {
    if (!sequence) return;
    const trimmedName = projectName.trim();
    if (!trimmedName) return;

    setSavingProject(true);
    try {
      const now = new Date().toISOString();
      const capturedThumbnail =
        captureVideoThumbnail(videoElRef.current) ?? loadedProject?.thumbnailDataUrl;
      const isUpdatingExisting = Boolean(loadedProject);
      const id = loadedProject?.id ?? crypto.randomUUID();
      const createdAt = loadedProject?.createdAt ?? now;

      const project: MotionProject = {
        id,
        name: trimmedName,
        description: `${sequence.detectedFrameCount ?? sequence.frameCount} / ${sequence.frameCount} frames detected via MediaPipe (${sequence.delegate ?? 'CPU'}).`,
        status: 'processed',
        selectedCharacter,
        videoMetadata: video?.metadata ?? loadedProject?.videoMetadata,
        thumbnailDataUrl: capturedThumbnail,
        motionSequence: {
          ...sequence,
          smoothing,
        },
        createdAt,
        updatedAt: now,
      };
      await saveProject(project);
      setLoadedProject({
        id: project.id,
        name: project.name,
        createdAt: project.createdAt,
        videoMetadata: project.videoMetadata,
        thumbnailDataUrl: project.thumbnailDataUrl,
      });
      setSaveDialogOpen(false);
      toast({
        title: isUpdatingExisting ? 'Project updated' : 'Project saved',
        description: `"${trimmedName}" is stored locally in IndexedDB.`,
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Could not save project',
        description: isQuotaExceededError(err)
          ? 'Browser storage quota is full. Clear old exports or projects in Settings.'
          : 'IndexedDB storage failed. Check browser storage permissions.',
        variant: 'error',
      });
    } finally {
      setSavingProject(false);
    }
  };

  const handleOpenExportDialog = () => {
    if (!sequence) return;
    setExportError(null);
    setLastExportResult(null);
    setExportDialogOpen(true);
  };

  const handleExportJson = async () => {
    if (!sequence || exportingFormat) return;
    setExportingFormat('json');
    setExportError(null);
    try {
      const exportProjectId = loadedProject?.id ?? `unsaved-${sequence.id}`;
      const exportProjectName =
        loadedProject?.name ??
        (projectName.trim() ||
          defaultProjectName(video?.metadata.fileName ?? sequence.sourceVideo?.fileName ?? 'capture'));

      const payload = buildMotionExportJson({
        projectId: exportProjectId,
        projectName: exportProjectName,
        characterId: selectedCharacter,
        sequence: { ...sequence, smoothing },
        includeJointRotations: true,
      });
      const { json, fileName, byteSize } = serializeMotionExportJson(payload);
      const blob = new Blob([json], { type: 'application/json' });
      const rotationFrames = payload.frames.filter((f) => Boolean(f.jointRotations)).length;
      const summary = `Schema v${MOTION_EXPORT_SCHEMA_VERSION} · ${payload.frames.length} frames, ${rotationFrames} with joint rotations`;

      const { blobStored } = await saveExportRecord({
        id: crypto.randomUUID(),
        projectId: exportProjectId,
        projectName: exportProjectName,
        format: 'json',
        characterId: selectedCharacter,
        fileName,
        fileSizeBytes: byteSize,
        frameCount: payload.frames.length,
        durationMs: sequence.durationMs,
        schemaVersion: MOTION_EXPORT_SCHEMA_VERSION,
        verified: true,
        verificationSummary: summary,
        blob,
        createdAt: new Date().toISOString(),
      }).catch(() => ({ saved: null, blobStored: false }));

      if (loadedProject) {
        await markProjectExported(loadedProject.id).catch(() => {});
      }

      triggerBlobDownload(blob, fileName);
      setLastExportResult({
        format: 'json',
        fileName,
        byteSize,
        summary,
        blobStored,
      });
      toast({
        title: 'JSON exported',
        description: blobStored
          ? `Downloaded ${fileName} and saved to Export History.`
          : `Downloaded ${fileName} (not cached due to storage quota).`,
        variant: blobStored ? 'success' : 'warning',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'JSON export failed.';
      setExportError(msg);
      toast({ title: 'JSON export failed', description: msg, variant: 'error' });
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportGlb = async () => {
    if (!sequence || exportingFormat) return;
    if (selectedCharacter === 'skeleton') {
      setExportError(
        'Animated GLB export supports Unit-M Robot, Shibu Cartoon, and Realistic Human. Select one of those rigs first.',
      );
      return;
    }

    setExportingFormat('glb');
    setExportError(null);
    try {
      const exportProjectId = loadedProject?.id ?? `unsaved-${sequence.id}`;
      const exportProjectName =
        loadedProject?.name ??
        (projectName.trim() ||
          defaultProjectName(video?.metadata.fileName ?? sequence.sourceVideo?.fileName ?? 'capture'));

      const { exportAndVerifyAnimatedGlb } = await import('@/features/export/glbExporter');
      const glbResult = await exportAndVerifyAnimatedGlb({
        projectName: exportProjectName,
        style: selectedCharacter,
        sequence: { ...sequence, smoothing },
      });

      const { blobStored } = await saveExportRecord({
        id: crypto.randomUUID(),
        projectId: exportProjectId,
        projectName: exportProjectName,
        format: 'glb',
        characterId: selectedCharacter,
        fileName: glbResult.fileName,
        fileSizeBytes: glbResult.byteSize,
        frameCount: glbResult.frameCount,
        durationMs: glbResult.durationMs,
        schemaVersion: 'glTF 2.0',
        verified: glbResult.verification.verified,
        verificationSummary: glbResult.verification.summary,
        blob: glbResult.blob,
        createdAt: new Date().toISOString(),
      }).catch(() => ({ saved: null, blobStored: false }));

      if (loadedProject) {
        await markProjectExported(loadedProject.id).catch(() => {});
      }

      triggerBlobDownload(glbResult.blob, glbResult.fileName);
      setLastExportResult({
        format: 'glb',
        fileName: glbResult.fileName,
        byteSize: glbResult.byteSize,
        summary: glbResult.verification.summary,
        blobStored,
      });
      toast({
        title: 'Animated GLB verified & exported',
        description: glbResult.verification.summary,
        variant: blobStored ? 'success' : 'warning',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Animated GLB export failed.';
      setExportError(msg);
      toast({ title: 'GLB export failed', description: msg, variant: 'error' });
    } finally {
      setExportingFormat(null);
    }
  };

  const handleExportMp4 = async () => {
    if (!sequence || exportingFormat) return;
    const controller = new AbortController();
    mp4AbortRef.current = controller;
    setExportingFormat('mp4');
    setExportError(null);
    setMp4Progress(2);
    setMp4StatusText('Preparing renderer…');

    try {
      const exportProjectId = loadedProject?.id ?? `unsaved-${sequence.id}`;
      const exportProjectName =
        loadedProject?.name ??
        (projectName.trim() ||
          defaultProjectName(video?.metadata.fileName ?? sequence.sourceVideo?.fileName ?? 'capture'));

      const cameraPose = cameraSnapshotGetterRef.current?.();
      const { exportAnimatedMp4 } = await import('@/features/export/mp4Exporter');
      const mp4Result = await exportAnimatedMp4({
        projectName: exportProjectName,
        characterId: selectedCharacter,
        sequence: { ...sequence, smoothing },
        resolution: mp4Resolution,
        fps: 30,
        cameraPose,
        signal: controller.signal,
        onProgress: (pct, cur, total) => {
          setMp4Progress(pct);
          setMp4StatusText(`Encoding frame ${cur} / ${total} (${mp4Resolution} · 30 FPS)`);
        },
      });

      const { blobStored } = await saveExportRecord({
        id: crypto.randomUUID(),
        projectId: exportProjectId,
        projectName: exportProjectName,
        format: 'mp4',
        characterId: selectedCharacter,
        fileName: mp4Result.fileName,
        fileSizeBytes: mp4Result.byteSize,
        frameCount: mp4Result.frameCount,
        durationMs: mp4Result.durationMs,
        schemaVersion: 'H.264 / MP4',
        verified: mp4Result.verified,
        verificationSummary: mp4Result.verificationSummary,
        blob: mp4Result.blob,
        createdAt: new Date().toISOString(),
      }).catch(() => ({ saved: null, blobStored: false }));

      if (loadedProject) {
        await markProjectExported(loadedProject.id).catch(() => {});
      }

      triggerBlobDownload(mp4Result.blob, mp4Result.fileName);
      setLastExportResult({
        format: 'mp4',
        fileName: mp4Result.fileName,
        byteSize: mp4Result.byteSize,
        summary: mp4Result.verificationSummary,
        blobStored,
      });
      toast({
        title: 'MP4 video exported',
        description: mp4Result.verificationSummary,
        variant: blobStored ? 'success' : 'warning',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'MP4 export failed.';
      setExportError(msg);
      if (!controller.signal.aborted) {
        toast({ title: 'MP4 export failed', description: msg, variant: 'error' });
      }
    } finally {
      mp4AbortRef.current = null;
      setExportingFormat(null);
      setMp4Progress(0);
      setMp4StatusText('');
    }
  };

  return (
    <PageTransition className="space-y-5">
      {/* Studio Action Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-white p-4 shadow-[var(--shadow-xs)] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {/* Character Selection: Robot, Cartoon, Skeleton */}
          <div
            role="group"
            aria-label="Character rig selection"
            className="inline-flex flex-wrap items-center rounded-lg border border-border bg-surface/50 p-1"
          >
            {orderedCharacters.map((character) => {
              const active = selectedCharacter === character.id;
              const shortLabel = getCharacterShortLabel(character.id);
              return (
                <button
                  key={character.id}
                  type="button"
                  onClick={() => setSelectedCharacter(character.id)}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    active
                      ? 'bg-white text-primary shadow-[var(--shadow-xs)] ring-1 ring-border-accent'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <span>{shortLabel}</span>
                </button>
              );
            })}
          </div>

          <Button asChild variant="ghost" size="sm">
            <Link to={ROUTES.settings}>
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              Settings
            </Link>
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={handleGenerateMotion}
            disabled={!video || isBusy}
            loading={isBusy}
          >
            {!isBusy ? <ScanLine className="h-4 w-4" aria-hidden="true" /> : null}
            {status === 'loading-model'
              ? 'Loading Model…'
              : status === 'detecting'
                ? 'Detecting Pose…'
                : 'Generate Motion'}
          </Button>

          {isBusy ? (
            <Button type="button" variant="outline" onClick={handleCancel}>
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel
            </Button>
          ) : canRetry ? (
            <Button type="button" variant="outline" onClick={handleRetry}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          ) : null}

          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!sequence || isBusy}
                  onClick={handleOpenSaveDialog}
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Save Project
                </Button>
              </span>
            </TooltipTrigger>
            {!sequence ? (
              <TooltipContent>Generate motion from a video first</TooltipContent>
            ) : null}
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!sequence || isBusy}
                  onClick={handleOpenExportDialog}
                  data-testid="studio-export-btn"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Export Motion
                </Button>
              </span>
            </TooltipTrigger>
            {!sequence ? (
              <TooltipContent>Generate motion from a video first</TooltipContent>
            ) : null}
          </Tooltip>
        </div>
      </div>

      {/* Opened Saved Project Notice */}
      {loadedProject ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-accent bg-surface/65 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-foreground">
            <Badge variant="secondary">Saved Project</Badge>
            <span className="font-semibold">{loadedProject.name}</span>
            {!video ? (
              <span className="text-muted-foreground">
                · Sequence loaded locally from IndexedDB (upload source video anytime for side-by-side view)
              </span>
            ) : null}
          </div>
          <Button asChild variant="ghost" size="sm" className="h-7 text-xs">
            <Link to={ROUTES.projects}>All Projects</Link>
          </Button>
        </div>
      ) : null}

      {/* Real Video Upload Bar (expands cleanly when empty, compacts when loaded) */}
      <VideoDropzone
        metadata={video?.metadata ?? null}
        error={videoError}
        disabled={isBusy}
        validating={status === 'validating'}
        onFileSelected={handleFileSelected}
        onClear={handleClearVideo}
      />

      {/* Real Processing Progress Strip */}
      {(loadProgress && (status === 'loading-model' || status === 'detecting')) ||
      frameProgress ||
      errorInfo ? (
        <div className="space-y-3 rounded-xl border border-border-accent bg-surface/65 p-4">
          {loadProgress && (status === 'loading-model' || status === 'detecting') ? (
            <div className="space-y-1">
              <Progress
                value={loadProgress.percent}
                label={loadProgress.message}
                showValue
                size="sm"
              />
              {loadProgress.loadedBytes && loadProgress.totalBytes ? (
                <p className="text-[11px] tabular-nums text-muted-foreground">
                  Model downloaded: {formatBytes(loadProgress.loadedBytes)} /{' '}
                  {formatBytes(loadProgress.totalBytes)}
                </p>
              ) : null}
            </div>
          ) : null}

          {frameProgress ? (
            <div className="space-y-1">
              <Progress
                value={frameProgress.percent}
                label={`Frame ${frameProgress.frameIndex + 1} / ${frameProgress.totalFrames}`}
                showValue
                size="sm"
                tone={status === 'complete' ? 'success' : 'primary'}
              />
              <p className="text-[11px] tabular-nums text-muted-foreground">
                Detected: {frameProgress.framesWithPose} · Missing: {frameProgress.framesMissingPose}{' '}
                · Video TS: {frameProgress.videoTimeMs} ms · Proc TS:{' '}
                {frameProgress.processingTimestampMs} ms
              </p>
            </div>
          ) : null}

          {errorInfo ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive-border bg-destructive-surface px-3.5 py-2.5 text-xs text-destructive"
            >
              <span>
                <strong className="font-semibold">[{errorInfo.code}]</strong> {errorInfo.message}
              </span>
              {canRetry ? (
                <Button type="button" size="sm" variant="outline" onClick={handleRetry}>
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Retry
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Fullscreen-capable Stage + Playback Console */}
      <div
        ref={stageContainerRef}
        data-testid="studio-preview-stage"
        className={cn(
          'space-y-5',
          isFullscreen &&
            'fixed inset-0 z-50 flex flex-col justify-between overflow-auto bg-[#FAF9FF] p-4 sm:p-6',
        )}
      >
        {isFullscreen ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white px-4 py-2.5 shadow-[var(--shadow-xs)]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-foreground">
                Fullscreen Preview
              </span>
              <div
                role="group"
                aria-label="Fullscreen character rig selection"
                className="inline-flex items-center rounded-lg border border-border bg-surface/50 p-0.5"
              >
                {orderedCharacters.map((character) => {
                  const active = selectedCharacter === character.id;
                  const shortLabel = getCharacterShortLabel(character.id);
                  return (
                    <button
                      key={character.id}
                      type="button"
                      onClick={() => setSelectedCharacter(character.id)}
                      aria-pressed={active}
                      className={cn(
                        'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                        active
                          ? 'bg-white text-primary shadow-[var(--shadow-xs)] ring-1 ring-border-accent'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleToggleFullscreen}
              aria-label="Exit fullscreen preview"
            >
              <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              Exit Fullscreen
            </Button>
          </div>
        ) : null}

        {/* Main Side-by-Side Animation Stage */}
        <section
          className={cn(
            'grid grid-cols-1 gap-5 lg:grid-cols-2',
            isFullscreen && 'min-h-0 flex-1 items-stretch',
          )}
          aria-label="Original video and 3D preview workspace"
        >
          {/* Left Panel: Original Video + Pose Overlay */}
          <Card className={cn('overflow-hidden', isFullscreen && 'flex flex-col')}>
            <div className="flex flex-wrap min-h-12 items-center justify-between gap-2 border-b border-border bg-surface/40 px-4 py-2">
              <div className="flex items-center gap-2">
                <ScanLine className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  Original Video
                </h2>
                {sequence ? (
                  <span
                    className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground ring-1 ring-border"
                    data-testid="original-sync-time"
                  >
                    {formatPlaybackTime(currentTimeMs)}
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-1.5">
                {stats ? (
                  <Badge variant={stats.delegate === 'GPU' ? 'success' : 'secondary'}>
                    <Cpu className="h-3 w-3" aria-hidden="true" />
                    {stats.delegate}
                  </Badge>
                ) : null}
                <Button
                  type="button"
                  variant={mirrorVideo ? 'secondary' : 'outline'}
                  size="sm"
                  className="h-7 px-2 text-[11px]"
                  disabled={!video}
                  aria-label="Mirror original video left and right"
                  aria-pressed={mirrorVideo}
                  data-testid="toggle-mirror-btn"
                  onClick={() => setMirrorVideo((prev) => !prev)}
                  title="Mirror left/right orientation"
                >
                  <FlipHorizontal2 className="h-3 w-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Mirror</span>
                </Button>
                <Button
                  type="button"
                  variant={showOverlay ? 'secondary' : 'outline'}
                  size="sm"
                  className="h-7 px-2.5 text-[11px]"
                  disabled={!video}
                  aria-label="Toggle skeleton overlay"
                  aria-pressed={showOverlay}
                  data-testid="toggle-overlay-btn"
                  onClick={() => setShowOverlay((prev) => !prev)}
                >
                  {showOverlay ? (
                    <>
                      <Eye className="h-3 w-3" aria-hidden="true" />
                      Overlay
                    </>
                  ) : (
                    <>
                      <EyeOff className="h-3 w-3" aria-hidden="true" />
                      Hidden
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div
              className={cn(
                'relative w-full overflow-hidden bg-zinc-950',
                isFullscreen ? 'min-h-[240px] flex-1' : 'aspect-video',
              )}
            >
              {video ? (
                <div className={cn('relative h-full w-full', mirrorVideo && '-scale-x-100')}>
                  <video
                    ref={videoElRef}
                    src={video.objectUrl}
                    muted
                    playsInline
                    loop={loopEnabled}
                    onLoadedMetadata={handleVideoLoadedMetadata}
                    onEnded={handleVideoEnded}
                    onPause={handleVideoPause}
                    onPlay={handleVideoPlay}
                    className="h-full w-full object-contain"
                    data-testid="studio-video"
                  />
                  <canvas
                    ref={overlayCanvasRef}
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    aria-label="Pose skeleton overlay canvas"
                    data-testid="pose-overlay-canvas"
                  />
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center bg-[#FAF9FF] px-6 text-center">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-primary ring-1 ring-border-accent">
                    <Upload className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-medium text-foreground">No video loaded</p>
                  <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                    Drop an MP4 or WebM video above to preview it with MediaPipe landmark tracking.
                  </p>
                </div>
              )}
            </div>
          </Card>

          {/* Right Panel: Interactive 3D Preview */}
          <Card className={cn('overflow-hidden', isFullscreen && 'flex flex-col')}>
            <div className="flex flex-wrap min-h-12 items-center justify-between gap-2 border-b border-border bg-surface/40 px-4 py-2">
              <div className="flex items-center gap-2">
                <Box className="h-4 w-4 text-primary" aria-hidden="true" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                  Generated Animation
                </h2>
                {sequence ? (
                  <span
                    className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground ring-1 ring-border"
                    data-testid="generated-sync-time"
                  >
                    {formatPlaybackTime(currentTimeMs)}
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={view360Active ? 'default' : 'outline'}
                  className={cn(
                    'h-7 px-2.5 text-[11px]',
                    view360Active && 'bg-primary text-white shadow-[var(--shadow-xs)]',
                  )}
                  aria-pressed={view360Active}
                  aria-label="Toggle 360 degree view"
                  data-testid="toggle-360-btn"
                  onClick={() => setView360Active((prev) => !prev)}
                >
                  <Orbit className="h-3 w-3" aria-hidden="true" />
                  360° View
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-[11px]"
                  aria-label="Reset view"
                  data-testid="toolbar-reset-view-btn"
                  onClick={() => handleSelectCameraPreset('default')}
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Reset View</span>
                </Button>
              </div>
            </div>

            <div className={cn('w-full', isFullscreen ? 'min-h-[240px] flex-1' : 'aspect-video')}>
              <Suspense
                fallback={
                  <div className="flex h-full w-full items-center justify-center bg-[#FAF9FF]">
                    <Skeleton className="h-32 w-32 rounded-xl" />
                  </div>
                }
              >
                <StudioPreviewCanvas
                  frame={currentFrame}
                  sequenceFrames={activeFramesList}
                  hasSequence={Boolean(sequence)}
                  selectedCharacter={selectedCharacter}
                  minVisibility={smoothing.minVisibility}
                  pixelRatioCap={settings.performance.pixelRatioCap}
                  view360Active={view360Active}
                  activePreset={activeCameraPreset}
                  presetTrigger={cameraPresetTrigger}
                  onSelectPreset={handleSelectCameraPreset}
                  onUserOrbit={handleUserOrbit}
                  onCameraSnapshotGetter={handleCameraSnapshotGetter}
                />
              </Suspense>
            </div>
          </Card>
        </section>

        {/* Unified Animation Playback & Timeline Console */}
        <Card>
          <CardContent className="space-y-4 p-4 sm:p-5">
            {/* Timeline Scrubber */}
            <div className="flex items-center gap-3">
              <span
                className="w-12 shrink-0 text-xs font-medium tabular-nums text-foreground"
                data-testid="playback-current-time"
              >
                {formatPlaybackTime(currentTimeMs)}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(1, durationMs)}
                step={10}
                disabled={!hasPlayableMedia || isBusy}
                value={Math.min(currentTimeMs, durationMs)}
                onChange={(e) => handleTimelineScrub(Number(e.target.value))}
                className="h-1.5 flex-1 cursor-pointer accent-[#7C3AED] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Timeline scrubber"
                data-testid="studio-timeline"
              />
              <span
                className="w-12 shrink-0 text-right text-xs tabular-nums text-muted-foreground"
                data-testid="playback-total-duration"
              >
                {formatPlaybackTime(durationMs)}
              </span>
            </div>

            {/* Transport Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={!hasPlayableMedia || isBusy}
                  onClick={() => void togglePlayback()}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  data-testid="playback-toggle-btn"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      Play
                    </>
                  )}
                </Button>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="h-8.5 w-8.5"
                      disabled={!hasPlayableMedia || isBusy}
                      onClick={restartPlayback}
                      aria-label="Restart playback"
                      data-testid="playback-restart-btn"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Restart (R)</TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      size="icon"
                      variant={loopEnabled ? 'secondary' : 'outline'}
                      className="h-8.5 w-8.5"
                      disabled={!hasPlayableMedia || isBusy}
                      onClick={() => setLoopEnabled((prev) => !prev)}
                      aria-label="Toggle loop playback"
                      aria-pressed={loopEnabled}
                      data-testid="playback-loop-btn"
                    >
                      <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{loopEnabled ? 'Loop on' : 'Loop off'}</TooltipContent>
                </Tooltip>

                {sequence ? (
                  <span
                    className="ml-1 text-xs tabular-nums text-muted-foreground"
                    data-testid="playback-frame-counter"
                  >
                    Frame {Math.max(0, activeFrameIndex) + 1} / {activeFramesList.length}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Speed Controls: 0.5x, 1x, 1.5x, 2x */}
                <div
                  role="group"
                  aria-label="Playback speed"
                  className="inline-flex items-center rounded-lg border border-border bg-surface/50 p-0.5"
                >
                  {PLAYBACK_SPEED_OPTIONS.map((rate) => {
                    const active = playbackSpeed === rate;
                    return (
                      <button
                        key={rate}
                        type="button"
                        disabled={!hasPlayableMedia || isBusy}
                        onClick={() => setPlaybackSpeed(rate)}
                        aria-label={`Set playback speed to ${rate}x`}
                        aria-pressed={active}
                        data-testid={`speed-${rate}`}
                        className={cn(
                          'rounded-md px-2.5 py-1 text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40',
                          active
                            ? 'bg-white text-primary shadow-[var(--shadow-xs)] ring-1 ring-border-accent'
                            : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {rate}×
                      </button>
                    );
                  })}
                </div>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      size="icon"
                      variant={isFullscreen ? 'secondary' : 'outline'}
                      className="h-8.5 w-8.5"
                      disabled={isBusy}
                      onClick={handleToggleFullscreen}
                      aria-label={isFullscreen ? 'Exit fullscreen preview' : 'Enter fullscreen preview'}
                      aria-pressed={isFullscreen}
                      data-testid="fullscreen-toggle-btn"
                    >
                      {isFullscreen ? (
                        <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen preview (F)'}
                  </TooltipContent>
                </Tooltip>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Studio Parameters Row: Smoothing + Processing Options */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
                Motion Smoothing
              </CardTitle>
              <div className="flex items-center gap-1.5">
                {sequence?.rawFrames ? (
                  <div
                    role="group"
                    aria-label="Compare raw and smoothed landmarks"
                    className="inline-flex rounded-md border border-border bg-surface/50 p-0.5 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => setCompareRaw(false)}
                      aria-pressed={!compareRaw}
                      className={cn(
                        'rounded px-2 py-0.5 font-medium transition-colors',
                        !compareRaw ? 'bg-white text-primary shadow-[var(--shadow-xs)]' : 'text-muted-foreground',
                      )}
                    >
                      Smoothed
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompareRaw(true)}
                      aria-pressed={compareRaw}
                      className={cn(
                        'rounded px-2 py-0.5 font-medium transition-colors',
                        compareRaw ? 'bg-white text-primary shadow-[var(--shadow-xs)]' : 'text-muted-foreground',
                      )}
                    >
                      Raw
                    </button>
                  </div>
                ) : (
                  <Badge variant="secondary">Velocity-aware</Badge>
                )}
              </div>
            </div>
            <CardDescription className="text-xs">
              Gaussian confidence-weighted filtering preserves natural speed while reducing jitter.
              Original captures are always retained in <code className="font-mono text-[11px]">rawFrames</code>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-border bg-surface/40 px-3.5 py-2.5">
              <span className="text-xs font-medium text-foreground">Enable Temporal Smoothing</span>
              <Switch
                checked={smoothing.enabled}
                disabled={isBusy}
                onCheckedChange={(checked) => updateSmoothing({ enabled: checked })}
                aria-label="Enable motion smoothing"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <Label htmlFor="studio-smooth-window" className="text-xs font-medium">
                    Intensity Window
                  </Label>
                  <span className="tabular-nums text-muted-foreground">
                    {smoothing.windowSize} frames
                  </span>
                </div>
                <input
                  id="studio-smooth-window"
                  type="range"
                  min={1}
                  max={15}
                  step={2}
                  disabled={!smoothing.enabled || isBusy}
                  value={smoothing.windowSize}
                  onChange={(e) => updateSmoothing({ windowSize: Number(e.target.value) })}
                  className="h-1.5 w-full cursor-pointer accent-[#7C3AED] disabled:opacity-40"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="studio-max-gap" className="text-xs font-medium">
                  Short Gap Fill
                </Label>
                <Select
                  id="studio-max-gap"
                  disabled={!smoothing.enabled || isBusy}
                  value={smoothing.maxGapFrames ?? 3}
                  onChange={(e) => updateSmoothing({ maxGapFrames: Number(e.target.value) })}
                  className="h-8.5 text-xs"
                >
                  <option value={0}>Off (0 frames)</option>
                  <option value={2}>Up to 2 frames</option>
                  <option value={3}>Up to 3 frames</option>
                  <option value={5}>Up to 5 frames</option>
                </Select>
              </div>
            </div>

            {sequence?.smoothingStats ? (
              <dl className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg border border-border bg-white p-2.5">
                  <dt className="text-[11px] text-muted-foreground">Jitter Cut</dt>
                  <dd
                    className="mt-0.5 font-semibold tabular-nums text-foreground"
                    data-testid="smoothing-jitter-reduction"
                  >
                    {sequence.smoothingStats.enabled
                      ? `-${sequence.smoothingStats.jitterReductionPercent.toFixed(1)}%`
                      : 'Off'}
                  </dd>
                </div>
                <div className="rounded-lg border border-border bg-white p-2.5">
                  <dt className="text-[11px] text-muted-foreground">Interpolated</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
                    {sequence.smoothingStats.interpolatedFrames}
                  </dd>
                </div>
                <div className="rounded-lg border border-border bg-white p-2.5">
                  <dt className="text-[11px] text-muted-foreground">Tracking Lost</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
                    {sequence.smoothingStats.unrecoveredGapFrames}
                  </dd>
                </div>
              </dl>
            ) : null}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
                Pose Engine Status
              </CardTitle>
              <span className="text-[11px] font-medium text-muted-foreground">
                {POSE_MODEL_NAME}/{POSE_MODEL_VERSION} · v{MEDIAPIPE_PACKAGE_VERSION}
              </span>
            </div>
            <CardDescription className="text-xs">
              Local MediaPipe execution profile loaded from Settings.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface/40 px-3.5 py-2.5">
              <div>
                <Label htmlFor="studio-sampling-fps" className="text-xs font-medium text-foreground">
                  Frame Sampling Rate
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Lower FPS processes faster on laptops (max width {settings.performance.maxProcessingWidth} px).
                </p>
              </div>
              <Select
                id="studio-sampling-fps"
                disabled={isBusy}
                value={samplingFps}
                onChange={(e) =>
                  setSamplingFps(Number(e.target.value) as PerformanceSettings['targetExtractionFps'])
                }
                className="h-8.5 w-28 text-xs"
              >
                <option value={12}>12 FPS</option>
                <option value={15}>15 FPS</option>
                <option value={24}>24 FPS</option>
                <option value={30}>30 FPS</option>
              </Select>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border bg-surface/40 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-medium text-foreground">Force CPU Delegate</p>
                <p className="text-[11px] text-muted-foreground">
                  Auto CPU fallback is {settings.performance.preferCpuFallback ? 'on' : 'off'}.
                </p>
              </div>
              <Switch
                checked={forceCpu}
                disabled={isBusy}
                onCheckedChange={setForceCpu}
                aria-label="Force CPU delegate"
              />
            </div>

            {stats ? (
              <dl className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg border border-border bg-white p-2.5">
                  <dt className="text-[11px] text-muted-foreground">Detected</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
                    {stats.framesWithPose}/{stats.framesProcessed}
                  </dd>
                </div>
                <div className="rounded-lg border border-border bg-white p-2.5">
                  <dt className="text-[11px] text-muted-foreground">Avg Time</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
                    {stats.averageInferenceMs.toFixed(0)} ms
                  </dd>
                </div>
                <div className="rounded-lg border border-border bg-white p-2.5">
                  <dt className="text-[11px] text-muted-foreground">Schema</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
                    v{sequence?.version ?? '1.1.0'}
                  </dd>
                </div>
              </dl>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Collapsible Real Landmark Inspector */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 py-4">
          <div>
            <CardTitle className="text-sm">Detected Landmark Inspector</CardTitle>
            <CardDescription className="text-xs">
              Inspect exact 2D image and 3D world landmark coordinates for the active frame.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowInspector((prev) => !prev)}
          >
            {showInspector ? 'Hide Table' : 'Inspect Data'}
          </Button>
        </CardHeader>
        {showInspector ? (
          <CardContent>
            <LandmarkInspector frame={currentFrame} />
          </CardContent>
        ) : null}
      </Card>

      {/* Save Project Dialog (Real IndexedDB Persistence) */}
      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {loadedProject ? 'Update saved project' : 'Save project locally'}
            </DialogTitle>
            <DialogDescription>
              Stores video metadata, captured thumbnail, character, smoothing settings, and your{' '}
              {sequence?.frameCount ?? 0} real tracked pose frames in IndexedDB on this device.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-1">
            <Label htmlFor="studio-project-name">Project Name</Label>
            <Input
              id="studio-project-name"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g. Burpee Form Check"
              autoFocus
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              onClick={handleSaveProject}
              loading={savingProject}
              disabled={!projectName.trim()}
            >
              {!savingProject ? <Save className="h-4 w-4" aria-hidden="true" /> : null}
              {loadedProject ? 'Save Changes' : 'Save to IndexedDB'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Export Motion Dialog (JSON + Verified Animated GLB + H.264 MP4 Video) */}
      <Dialog
        open={exportDialogOpen}
        onOpenChange={(open) => {
          if (!open && exportingFormat === 'mp4') {
            mp4AbortRef.current?.abort();
          }
          setExportDialogOpen(open);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Export Motion</DialogTitle>
            <DialogDescription>
              Download versioned JSON motion data, a reload-verified animated GLB, or an H.264 MP4
              video rendered at your current 3D camera angle.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-1">
            {/* MP4 Video Export Card */}
            <div className="space-y-3 rounded-xl border border-border-accent bg-surface/60 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Film className="h-4 w-4 text-primary" aria-hidden="true" />
                    <p className="text-sm font-semibold text-foreground">MP4 Video</p>
                    <Badge variant="outline">30 FPS</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Renders{' '}
                    {selectedCharacter === 'robot'
                      ? 'Unit-M Robot'
                      : selectedCharacter === 'cartoon'
                        ? 'Shibu Cartoon'
                        : selectedCharacter === 'realistic'
                          ? 'Realistic Human'
                          : '3D Skeleton'}{' '}
                    at your current camera angle into an H.264 .mp4 file.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {exportingFormat === 'mp4' ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => mp4AbortRef.current?.abort()}
                      data-testid="cancel-mp4-btn"
                    >
                      Cancel
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={Boolean(exportingFormat)}
                      onClick={handleExportMp4}
                      data-testid="export-mp4-btn"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Export MP4
                    </Button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-muted-foreground">Resolution</span>
                <div
                  role="group"
                  aria-label="MP4 export resolution"
                  className="inline-flex items-center rounded-lg border border-border bg-white p-0.5"
                >
                  {(['720p', '1080p'] as const).map((res) => (
                    <button
                      key={res}
                      type="button"
                      disabled={Boolean(exportingFormat)}
                      onClick={() => setMp4Resolution(res)}
                      aria-pressed={mp4Resolution === res}
                      data-testid={`mp4-res-${res}`}
                      className={cn(
                        'rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors',
                        mp4Resolution === res
                          ? 'bg-primary text-white shadow-[var(--shadow-xs)]'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {res === '720p' ? '720p HD' : '1080p Full HD'}
                    </button>
                  ))}
                </div>
              </div>

              {exportingFormat === 'mp4' ? (
                <div className="space-y-1.5" data-testid="mp4-export-progress">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{mp4StatusText}</span>
                    <span className="tabular-nums">{mp4Progress}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white ring-1 ring-border">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-150"
                      style={{ width: `${mp4Progress}%` }}
                    />
                  </div>
                </div>
              ) : null}
            </div>

            {/* JSON Export Card */}
            <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface/40 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <FileJson className="h-4 w-4 text-primary" aria-hidden="true" />
                  <p className="text-sm font-semibold text-foreground">JSON Motion Data</p>
                  <Badge variant="outline">v{MOTION_EXPORT_SCHEMA_VERSION}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Timestamped 2D/3D landmarks, smoothing diagnostics, and computed quaternion joint
                  rotations ({sequence?.frameCount ?? 0} frames).
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                loading={exportingFormat === 'json'}
                disabled={Boolean(exportingFormat)}
                onClick={handleExportJson}
                data-testid="export-json-btn"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export JSON
              </Button>
            </div>

            {/* GLB Export Card */}
            <div className="space-y-3 rounded-xl border border-border bg-surface/40 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <FileCode2 className="h-4 w-4 text-primary" aria-hidden="true" />
                    <p className="text-sm font-semibold text-foreground">Animated GLB</p>
                    <Badge variant="outline">glTF 2.0</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Exports{' '}
                    {selectedCharacter === 'robot'
                      ? 'Unit-M Robot'
                      : selectedCharacter === 'cartoon'
                        ? 'Shibu Cartoon'
                        : selectedCharacter === 'realistic'
                          ? 'Realistic Human'
                          : 'compatible character rig'}{' '}
                    with embedded animation tracks and verifies via GLTFLoader reload.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  loading={exportingFormat === 'glb'}
                  disabled={Boolean(exportingFormat) || selectedCharacter === 'skeleton'}
                  onClick={handleExportGlb}
                  data-testid="export-glb-btn"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Export GLB
                </Button>
              </div>

              {selectedCharacter === 'skeleton' ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs text-muted-foreground">
                  <span>GLB export requires Unit-M Robot, Shibu Cartoon, or Realistic Human.</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-[11px]"
                      onClick={() => setSelectedCharacter('robot')}
                    >
                      Use Robot
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-[11px]"
                      onClick={() => setSelectedCharacter('cartoon')}
                    >
                      Use Cartoon
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-[11px]"
                      onClick={() => setSelectedCharacter('realistic')}
                    >
                      Use Realistic Human
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Real Export Verification Result or Error */}
            {exportError ? (
              <div
                role="alert"
                className="rounded-lg border border-destructive-border bg-destructive-surface px-3.5 py-2.5 text-xs text-destructive"
              >
                {exportError}
              </div>
            ) : null}

            {lastExportResult ? (
              <div
                className="space-y-1 rounded-lg border border-border-accent bg-surface px-3.5 py-3 text-xs"
                data-testid="export-verification-result"
              >
                <div className="flex items-center gap-1.5 font-semibold text-foreground">
                  <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                  <span>
                    {lastExportResult.format === 'mp4'
                      ? 'MP4 video verified & downloaded'
                      : lastExportResult.format === 'glb'
                        ? 'GLB verified & downloaded'
                        : 'JSON exported & downloaded'}
                  </span>
                </div>
                <p className="text-foreground">
                  {lastExportResult.fileName} · {formatBytes(lastExportResult.byteSize)}
                </p>
                <p className="text-[11px] text-muted-foreground">{lastExportResult.summary}</p>
                {!lastExportResult.blobStored ? (
                  <p className="text-[11px] text-warning">
                    File downloaded, but browser storage quota prevented caching a copy in Export
                    History.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <DialogFooter className="flex items-center justify-between gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to={ROUTES.exports} onClick={() => setExportDialogOpen(false)}>
                View Export History
              </Link>
            </Button>
            <DialogClose asChild>
              <Button variant="outline">Done</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isPlaying ? (
        <span className="sr-only" aria-live="polite">
          Playing at {playbackSpeed}× speed
        </span>
      ) : null}
    </PageTransition>
  );
}
