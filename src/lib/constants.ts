import type { AppSettings, CharacterDefinition, WorkflowStage } from '@/types';

export const APP_NAME = 'MotionCraft AI';
export const APP_VERSION = '1.0.0';
export const APP_PHASE = 'Local-First Studio';

export const ROUTES = {
  landing: '/',
  dashboard: '/dashboard',
  studio: '/studio',
  projects: '/projects',
  exports: '/exports',
  settings: '/settings',
  help: '/help',
} as const;

export const VIDEO_CONSTRAINTS = {
  acceptedMimeTypes: ['video/mp4', 'video/webm'] as const,
  acceptedExtensions: ['.mp4', '.webm'] as const,
  maxFileSizeBytes: 150 * 1024 * 1024, // 150 MB practical browser limit for i5 laptops
  maxDurationSeconds: 120,
} as const;

export const WORKFLOW_STAGES: WorkflowStage[] = [
  {
    id: 'upload',
    label: 'Upload Video',
    shortLabel: 'Upload',
    description: 'Validate MP4, WebM, or MOV video locally inside the browser.',
  },
  {
    id: 'extract',
    label: 'Extract Frames',
    shortLabel: 'Extract',
    description: 'Sample frames at a laptop-friendly FPS without server uploads.',
  },
  {
    id: 'detect',
    label: 'Detect Human Pose',
    shortLabel: 'Detect',
    description: 'Run pretrained MediaPipe Pose Landmarker on each frame.',
  },
  {
    id: 'track',
    label: 'Track Body Keypoints',
    shortLabel: 'Track',
    description: 'Capture 33 2D/3D body landmarks with visibility confidence.',
  },
  {
    id: 'smooth',
    label: 'Smooth Motion',
    shortLabel: 'Smooth',
    description: 'Reduce jitter using configurable temporal filtering.',
  },
  {
    id: 'retarget',
    label: 'Retarget Motion',
    shortLabel: 'Retarget',
    description: 'Map tracked joint rotations onto procedural character rigs.',
  },
  {
    id: 'preview',
    label: 'Preview 3D Animation',
    shortLabel: 'Preview',
    description: 'Inspect synchronized video and interactive 3D playback.',
  },
  {
    id: 'export',
    label: 'Export',
    shortLabel: 'Export',
    description: 'Download structured JSON motion data or verified GLB clips.',
  },
];

export const CHARACTERS: CharacterDefinition[] = [
  {
    id: 'skeleton',
    name: '3D Skeleton',
    subtitle: 'Diagnostic Rig',
    description: 'Clean articulated landmark skeleton for verifying pose accuracy and joint alignment.',
    rigType: 'procedural',
    availableInPhase: 'Active',
    supportsGlbExport: false,
  },
  {
    id: 'robot',
    name: 'Unit-M Robot',
    subtitle: 'Procedural Mech',
    description: 'Original articulated robot rig driven by quaternion-retargeted MediaPipe landmarks.',
    rigType: 'procedural',
    availableInPhase: 'Active',
    supportsGlbExport: true,
  },
  {
    id: 'cartoon',
    name: 'Shibu Cartoon',
    subtitle: 'Stylized 3D Cartoon',
    description:
      'CC0-licensed rigged, textured, and skinned stylized 3D cartoon humanoid (Sendagaya Shibu, 54 bones) driven by real captured motion.',
    rigType: 'glb',
    availableInPhase: 'Active',
    supportsGlbExport: true,
  },
  {
    id: 'realistic',
    name: 'Realistic Human',
    subtitle: 'Skinned Athletic Human',
    description:
      'MIT-licensed realistic rigged, textured, and skinned 3D humanoid (Microsoft Rocketbox, 80-bone Biped rig, 917 KB) driven by real captured motion.',
    rigType: 'glb',
    availableInPhase: 'Active',
    supportsGlbExport: true,
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  defaultCharacter: 'skeleton',
  defaultPlaybackSpeed: 1,
  defaultSmoothing: {
    enabled: true,
    windowSize: 5,
    minVisibility: 0.5,
    maxGapFrames: 3,
  },
  performance: {
    targetExtractionFps: 15,
    maxProcessingWidth: 480,
    modelComplexity: 'lite',
    preferCpuFallback: true,
    pixelRatioCap: 1.5,
  },
  assistant: {
    enabled: false,
    backendEndpoint: '',
  },
  updatedAt: new Date(0).toISOString(),
};
