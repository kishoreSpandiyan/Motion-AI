import type { CharacterId } from './character';
import type { SmoothingConfig } from './motion';

export interface PerformanceSettings {
  targetExtractionFps: 12 | 15 | 24 | 30;
  maxProcessingWidth: 320 | 480 | 640;
  modelComplexity: 'lite' | 'full';
  preferCpuFallback: boolean;
  pixelRatioCap: 1 | 1.5 | 2;
}

export interface AssistantSettings {
  enabled: boolean;
  /** Secure backend proxy endpoint URL (API keys are never stored in the frontend). */
  backendEndpoint: string;
}

export interface AppSettings {
  defaultCharacter: CharacterId;
  defaultPlaybackSpeed?: 0.5 | 1 | 1.5 | 2;
  defaultSmoothing: SmoothingConfig;
  performance: PerformanceSettings;
  assistant: AssistantSettings;
  updatedAt: string;
}
