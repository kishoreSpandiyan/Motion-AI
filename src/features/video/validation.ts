import { VIDEO_CONSTRAINTS } from '@/lib/constants';
import { formatBytes } from '@/lib/utils';
import type { VideoMetadata } from '@/types';

export interface ValidatedVideo {
  file: File;
  objectUrl: string;
  metadata: VideoMetadata;
}

export class VideoValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VideoValidationError';
  }
}

const MIME_BY_EXTENSION: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

function getFileExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.');
  return dotIndex >= 0 ? fileName.slice(dotIndex).toLowerCase() : '';
}

function resolveVideoMimeType(file: File): string {
  const normalizedMime = file.type.toLowerCase().trim();
  if (
    (VIDEO_CONSTRAINTS.acceptedMimeTypes as readonly string[]).includes(normalizedMime)
  ) {
    return normalizedMime;
  }

  const ext = getFileExtension(file.name);
  if (ext in MIME_BY_EXTENSION) {
    return MIME_BY_EXTENSION[ext];
  }

  return '';
}

export function canBrowserPlayMime(mimeType: string): boolean {
  if (typeof document === 'undefined') return false;
  const probe = document.createElement('video');
  const support = probe.canPlayType(mimeType);
  return support === 'probably' || support === 'maybe';
}

export async function validateAndLoadVideo(
  file: File,
  timeoutMs = 15000,
): Promise<ValidatedVideo> {
  if (file.size === 0) {
    throw new VideoValidationError('The selected file is empty.');
  }

  if (file.size > VIDEO_CONSTRAINTS.maxFileSizeBytes) {
    throw new VideoValidationError(
      `File size (${formatBytes(file.size)}) exceeds the ${formatBytes(
        VIDEO_CONSTRAINTS.maxFileSizeBytes,
      )} browser processing limit.`,
    );
  }

  const mimeType = resolveVideoMimeType(file);
  if (!mimeType) {
    throw new VideoValidationError(
      `Unsupported video format. Please upload a browser-supported ${VIDEO_CONSTRAINTS.acceptedExtensions
        .join(' or ')
        .toUpperCase()} file.`,
    );
  }

  if (!canBrowserPlayMime(mimeType)) {
    throw new VideoValidationError(
      `This browser cannot decode ${mimeType} videos. Try converting the clip to H.264 MP4 or VP9 WebM.`,
    );
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const metadata = await new Promise<VideoMetadata>((resolve, reject) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;

      let settled = false;
      const cleanup = () => {
        window.clearTimeout(timer);
        video.removeEventListener('loadedmetadata', handleLoaded);
        video.removeEventListener('error', handleError);
        video.src = '';
        video.load();
      };

      const fail = (message: string) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new VideoValidationError(message));
      };

      const timer = window.setTimeout(() => {
        fail('Timed out reading video metadata. The file may be corrupted or use an unsupported codec.');
      }, timeoutMs);

      const handleLoaded = () => {
        if (settled) return;
        const durationSec = video.duration;
        const width = video.videoWidth;
        const height = video.videoHeight;

        if (!Number.isFinite(durationSec) || durationSec <= 0) {
          fail('Could not determine video duration. Please choose a valid MP4 or WebM clip.');
          return;
        }

        if (durationSec > VIDEO_CONSTRAINTS.maxDurationSeconds) {
          fail(
            `Video duration (${Math.ceil(durationSec)}s) exceeds the ${
              VIDEO_CONSTRAINTS.maxDurationSeconds
            }s limit for browser-side processing.`,
          );
          return;
        }

        if (width <= 0 || height <= 0) {
          fail('No valid video track was found in this file (missing frame dimensions).');
          return;
        }

        settled = true;
        cleanup();
        resolve({
          fileName: file.name,
          fileSize: file.size,
          mimeType,
          durationMs: Math.round(durationSec * 1000),
          width,
          height,
          estimatedFps: 30, // Browser APIs do not expose native container FPS before decoding
        });
      };

      const handleError = () => {
        fail(
          'Unable to decode this video in your browser. Verify it uses a standard codec such as H.264 (MP4) or VP8/VP9 (WebM).',
        );
      };

      video.addEventListener('loadedmetadata', handleLoaded);
      video.addEventListener('error', handleError);
      video.src = objectUrl;
    });

    return { file, objectUrl, metadata };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}
