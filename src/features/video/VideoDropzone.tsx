import { useRef, useState, type DragEvent } from 'react';
import { AlertCircle, Film, Trash2, Upload } from 'lucide-react';
import { VIDEO_CONSTRAINTS } from '@/lib/constants';
import { cn, formatBytes, formatDuration } from '@/lib/utils';
import type { VideoMetadata } from '@/types';
import { Button } from '@/components/ui/button';

interface VideoDropzoneProps {
  metadata: VideoMetadata | null;
  error: string | null;
  disabled?: boolean;
  validating?: boolean;
  onFileSelected: (file: File) => void;
  onClear: () => void;
}

export function VideoDropzone({
  metadata,
  error,
  disabled = false,
  validating = false,
  onFileSelected,
  onClear,
}: VideoDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleOpenPicker = () => {
    if (disabled || validating) return;
    inputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      onFileSelected(file);
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!disabled && !validating) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (disabled || validating) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/webm,.mp4,.webm"
        onChange={handleFileChange}
        className="sr-only"
        aria-label="Upload MP4 or WebM video file"
        data-testid="video-file-input"
      />

      {!metadata ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={cn(
            'flex flex-col items-center justify-center rounded-xl border border-dashed px-5 py-9 text-center transition-colors',
            isDragging
              ? 'border-primary bg-surface'
              : 'border-border-accent bg-surface/55 hover:border-primary/60',
            (disabled || validating) && 'opacity-70',
          )}
        >
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-primary ring-1 ring-border-accent">
            <Upload className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-foreground">
            {validating ? 'Validating video locally…' : 'Drop an MP4 or WebM video here'}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Max {formatBytes(VIDEO_CONSTRAINTS.maxFileSizeBytes)} · Max{' '}
            {VIDEO_CONSTRAINTS.maxDurationSeconds}s · Never leaves your browser.
          </p>
          <Button
            type="button"
            size="sm"
            className="mt-4"
            disabled={disabled || validating}
            onClick={handleOpenPicker}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {validating ? 'Checking Video…' : 'Select Video File'}
          </Button>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-surface/40 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-primary ring-1 ring-border-accent">
                <Film className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground" title={metadata.fileName}>
                  {metadata.fileName}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                  {metadata.width}×{metadata.height} · {formatDuration(metadata.durationMs)} ·{' '}
                  {formatBytes(metadata.fileSize)}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                onClick={handleOpenPicker}
              >
                Replace
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                disabled={disabled}
                onClick={onClear}
                aria-label="Remove video"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );
}
