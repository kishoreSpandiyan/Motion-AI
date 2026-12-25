import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileCode2,
  FileJson,
  Film,
  Trash2,
} from 'lucide-react';
import { deleteExportRecord, loadAllExports } from '@/lib/db';
import { CHARACTERS, ROUTES } from '@/lib/constants';
import { formatBytes, formatDate, formatDuration } from '@/lib/utils';
import { triggerBlobDownload } from '@/features/export';
import type { CharacterId, ExportRecord } from '@/types';
import { PageHeader } from '@/components/layout';
import { EmptyState, ErrorState, PageTransition } from '@/components/common';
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
  ListRowSkeleton,
  useToast,
} from '@/components/ui';

function getCharacterName(id: CharacterId): string {
  return CHARACTERS.find((c) => c.id === id)?.name ?? id;
}

export function ExportsPage() {
  const { toast } = useToast();
  const [exportsList, setExportsList] = useState<ExportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExportRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchExports = useCallback(() => {
    setLoading(true);
    setError(null);
    loadAllExports()
      .then((items) => {
        setExportsList(items);
        setLoading(false);
      })
      .catch(() => {
        setError('Unable to access local IndexedDB export history.');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchExports();
  }, [fetchExports]);

  function handleDownload(record: ExportRecord) {
    if (!record.blob) {
      toast({
        title: 'File not cached locally',
        description:
          'This export record exceeded browser storage quota and was logged as metadata only. Re-export it from Motion Studio.',
        variant: 'warning',
      });
      return;
    }
    try {
      triggerBlobDownload(record.blob, record.fileName);
      toast({
        title: 'Download started',
        description: record.fileName,
        variant: 'success',
      });
    } catch {
      toast({
        title: 'Download failed',
        description: 'Could not prepare the exported file for download.',
        variant: 'error',
      });
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteExportRecord(deleteTarget.id);
      setExportsList((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      toast({
        title: 'Export removed',
        description: `Removed "${deleteTarget.fileName}" from local history.`,
      });
      setDeleteTarget(null);
    } catch {
      toast({
        title: 'Delete failed',
        description: 'Could not remove this export record from IndexedDB.',
        variant: 'error',
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <PageTransition className="space-y-8">
      <PageHeader
        title="Exports"
        description="Local history of versioned JSON motion sequences, reload-verified animated GLB rigs, and H.264 MP4 videos."
        badge={<Badge variant="outline">{exportsList.length} records</Badge>}
      />

      {/* Supported Export Formats */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <div className="mb-1 flex h-9 w-9 items-center justify-center rounded-lg bg-surface text-primary ring-1 ring-border-accent">
              <Film className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle>MP4 Video</CardTitle>
            <CardDescription>
              Browser-encoded H.264 .mp4 video at 720p or 1080p (30 FPS) preserving exact timing
              and your chosen 3D camera angle.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <div className="mb-1 flex h-9 w-9 items-center justify-center rounded-lg bg-surface text-primary ring-1 ring-border-accent">
              <FileJson className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle>JSON Motion Data</CardTitle>
            <CardDescription>
              Versioned schema containing timestamped 2D/3D landmarks, smoothing diagnostics, and
              computed quaternion joint rotations.
            </CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <div className="mb-1 flex h-9 w-9 items-center justify-center rounded-lg bg-surface text-primary ring-1 ring-border-accent">
              <FileCode2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle>Animated GLB</CardTitle>
            <CardDescription>
              Binary glTF animation clips for supported rigs (Unit-M Robot, Shibu Cartoon, and
              Realistic Human), verified via GLTFLoader reload before download.
            </CardDescription>
          </CardHeader>
        </Card>
      </section>

      {loading ? (
        <div className="space-y-3" aria-label="Loading export history">
          <ListRowSkeleton />
          <ListRowSkeleton />
        </div>
      ) : error ? (
        <ErrorState
          title="Export history unavailable"
          description={error}
          onRetry={fetchExports}
        />
      ) : exportsList.length === 0 ? (
        <EmptyState
          icon={Download}
          title="No exports yet"
          description="Generate motion in Motion Studio and click Export Motion to download JSON or verified animated GLB files."
          action={
            <Button asChild variant="secondary">
              <Link to={ROUTES.studio}>
                Visit Motion Studio
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          }
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Export History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {exportsList.map((record) => (
              <div
                key={record.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-center"
                data-testid={`export-row-${record.id}`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-medium text-foreground">
                      {record.fileName}
                    </p>
                    <Badge variant="secondary" className="uppercase">
                      {record.format}
                    </Badge>
                    {record.verified ? (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Verified
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {record.projectName} · {getCharacterName(record.characterId)} ·{' '}
                    {record.frameCount} frames · {formatDuration(record.durationMs)} ·{' '}
                    {formatBytes(record.fileSizeBytes)} · {formatDate(record.createdAt)}
                  </p>
                  {record.verificationSummary ? (
                    <p className="text-[11px] text-muted-foreground">
                      {record.verificationSummary}
                    </p>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={record.blob ? 'outline' : 'ghost'}
                    disabled={!record.blob}
                    onClick={() => handleDownload(record)}
                    aria-label={`Download ${record.fileName}`}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    {record.blob ? 'Download' : 'Not cached'}
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="h-8.5 w-8.5 text-destructive hover:border-destructive-border hover:bg-destructive-surface"
                    aria-label={`Delete ${record.fileName}`}
                    onClick={() => setDeleteTarget(record)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Delete Export Confirmation */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete export record?</DialogTitle>
            <DialogDescription>
              This removes <strong>{deleteTarget?.fileName}</strong> from your local IndexedDB
              export history.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button variant="destructive" onClick={handleConfirmDelete} loading={deleting}>
              Delete Export
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageTransition>
  );
}
