import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { PoseFrame } from '@/types';
import { cn } from '@/lib/utils';
import { KEY_INSPECTOR_INDICES, POSE_LANDMARK_NAMES } from './constants';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface LandmarkInspectorProps {
  frame: PoseFrame | null;
}

type CoordinateSpace = 'image' | 'world';

function formatCoord(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return '—';
  return value.toFixed(3);
}

function formatConfidence(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(0)}%`;
}

export function LandmarkInspector({ frame }: LandmarkInspectorProps) {
  const [space, setSpace] = useState<CoordinateSpace>('image');
  const [showAll, setShowAll] = useState(false);

  if (!frame) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface/40 px-4 py-8 text-center text-xs text-muted-foreground">
        Run pose detection on a video to inspect real 2D and 3D world landmark coordinates.
      </div>
    );
  }

  const sourceList = space === 'image' ? frame.landmarks : frame.worldLandmarks;
  const indices = showAll
    ? Array.from({ length: 33 }, (_, i) => i)
    : [...KEY_INSPECTOR_INDICES];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge
            variant={
              frame.interpolated
                ? 'secondary'
                : frame.detected
                  ? 'success'
                  : 'warning'
            }
          >
            {frame.interpolated ? (
              <>
                <Eye className="h-3 w-3" aria-hidden="true" />
                Interpolated gap
              </>
            ) : frame.detected ? (
              <>
                <Eye className="h-3 w-3" aria-hidden="true" />
                Pose detected
              </>
            ) : (
              <>
                <EyeOff className="h-3 w-3" aria-hidden="true" />
                Tracking lost
              </>
            )}
          </Badge>
          <span className="tabular-nums text-muted-foreground">
            Frame #{frame.frameIndex} · Video {frame.timestampMs} ms · Proc{' '}
            {frame.processingTimestampMs} ms
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={space === 'image' ? 'secondary' : 'outline'}
            onClick={() => setSpace('image')}
          >
            2D Image (33)
          </Button>
          <Button
            type="button"
            size="sm"
            variant={space === 'world' ? 'secondary' : 'outline'}
            onClick={() => setSpace('world')}
          >
            3D World (33)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setShowAll((prev) => !prev)}
          >
            {showAll ? 'Key 13' : 'All 33'}
          </Button>
        </div>
      </div>

      {!frame.detected ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-800">
          MediaPipe did not detect a human pose on this frame. No placeholder coordinates are
          generated.
        </div>
      ) : sourceList.length !== 33 ? (
        <div className="rounded-lg border border-border bg-surface/50 px-3.5 py-3 text-xs text-muted-foreground">
          {space === 'world'
            ? '3D world landmarks were not returned for this frame.'
            : 'Landmark array unavailable for this frame.'}
        </div>
      ) : (
        <div className="max-h-64 overflow-auto rounded-lg border border-border">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-surface text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Landmark</th>
                <th className="px-3 py-2 text-right">X</th>
                <th className="px-3 py-2 text-right">Y</th>
                <th className="px-3 py-2 text-right">Z</th>
                <th className="px-3 py-2 text-right">Vis</th>
                <th className="px-3 py-2 text-right">Pres</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-mono text-[11px]">
              {indices.map((idx) => {
                const lm = sourceList[idx];
                const name = POSE_LANDMARK_NAMES[idx] ?? `landmark_${idx}`;
                const vis = lm?.visibility ?? 0;
                return (
                  <tr key={idx} className="hover:bg-surface/40">
                    <td className="px-3 py-1.5 text-muted-foreground">{idx}</td>
                    <td className="px-3 py-1.5 font-sans font-medium text-foreground">{name}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{formatCoord(lm?.x)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{formatCoord(lm?.y)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{formatCoord(lm?.z)}</td>
                    <td
                      className={cn(
                        'px-3 py-1.5 text-right tabular-nums',
                        vis >= 0.65
                          ? 'text-emerald-700'
                          : vis >= 0.35
                            ? 'text-amber-700'
                            : 'text-muted-foreground',
                      )}
                    >
                      {formatConfidence(lm?.visibility)}
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums text-muted-foreground">
                      {formatConfidence(lm?.presence)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
