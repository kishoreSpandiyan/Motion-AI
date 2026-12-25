import type { CharacterId } from './character';
import type { MotionSequence, VideoMetadata } from './motion';

export type ProjectStatus = 'draft' | 'processed' | 'exported';

export interface MotionProject {
  id: string;
  name: string;
  description?: string;
  status: ProjectStatus;
  selectedCharacter: CharacterId;
  videoMetadata?: VideoMetadata;
  motionSequence?: MotionSequence;
  thumbnailDataUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export type ExportFormat = 'json' | 'glb' | 'mp4';

export interface ExportRecord {
  id: string;
  projectId: string;
  projectName: string;
  format: ExportFormat;
  characterId: CharacterId;
  fileName: string;
  fileSizeBytes: number;
  frameCount: number;
  durationMs: number;
  schemaVersion?: string;
  verified?: boolean;
  verificationSummary?: string;
  /** Stored locally when storage quota permits so history downloads work offline. */
  blob?: Blob;
  blobStored?: boolean;
  createdAt: string;
}
