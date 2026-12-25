import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Film,
  FolderKanban,
  Plus,
} from 'lucide-react';
import { loadDashboardOverview, type DashboardOverviewData } from '@/lib/db';
import { CHARACTERS, ROUTES } from '@/lib/constants';
import { formatDate, formatDuration } from '@/lib/utils';
import type { MotionProject, ProjectStatus } from '@/types';
import { PageHeader } from '@/components/layout';
import { EmptyState, ErrorState, PageTransition } from '@/components/common';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardSkeleton,
  CardTitle,
  StatCardSkeleton,
} from '@/components/ui';

function getCharacterName(characterId: MotionProject['selectedCharacter']): string {
  return CHARACTERS.find((item) => item.id === characterId)?.name ?? characterId;
}

function getStatusBadgeVariant(
  status: ProjectStatus,
): 'secondary' | 'success' | 'outline' {
  if (status === 'exported') return 'success';
  if (status === 'processed') return 'secondary';
  return 'outline';
}

function getStatusLabel(status: ProjectStatus): string {
  if (status === 'exported') return 'Exported';
  if (status === 'processed') return 'Completed';
  return 'Draft';
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchOverview = useCallback(() => {
    setLoading(true);
    setError(false);
    loadDashboardOverview(6)
      .then((overview) => {
        setData(overview);
        setLoading(false);
      })
      .catch(() => {
        setError(true);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  return (
    <PageTransition className="space-y-8">
      <PageHeader
        title="Welcome back"
        description="Track your local motion capture projects, completed animations, and exports stored in IndexedDB."
        actions={
          <Button asChild>
            <Link to={ROUTES.studio}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Project
            </Link>
          </Button>
        }
      />

      {/* Accurate Real IndexedDB Stats (Zero Fake Analytics) */}
      {loading ? (
        <section
          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          aria-label="Loading overview metrics"
        >
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </section>
      ) : error ? (
        <ErrorState
          title="Local storage unavailable"
          description="Could not read your IndexedDB workspace. Verify browser storage permissions and try again."
          onRetry={fetchOverview}
        />
      ) : (
        <section
          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          aria-label="Overview metrics"
        >
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider">
                <FolderKanban className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Total Projects
              </CardDescription>
              <CardTitle
                className="pt-1 text-3xl font-semibold tabular-nums"
                data-testid="metric-total-projects"
              >
                {data?.totalProjects ?? 0}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">Stored locally on this device.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider">
                <CheckCircle2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Completed Projects
              </CardDescription>
              <CardTitle
                className="pt-1 text-3xl font-semibold tabular-nums"
                data-testid="metric-completed-projects"
              >
                {data?.completedProjects ?? 0}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Processed or exported motion sequences.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider">
                <Download className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Total Exports
              </CardDescription>
              <CardTitle
                className="pt-1 text-3xl font-semibold tabular-nums"
                data-testid="metric-total-exports"
              >
                {data?.totalExports ?? 0}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                JSON motion and verified GLB records.
              </p>
            </CardContent>
          </Card>
        </section>
      )}

      {/* Recent Projects / Meaningful Empty State */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-foreground">Recent Projects</h2>
          {data && data.totalProjects > 0 ? (
            <Button asChild variant="ghost" size="sm">
              <Link to={ROUTES.projects}>
                View all
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          ) : null}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </div>
        ) : error ? null : !data || data.recentProjects.length === 0 ? (
          <EmptyState
            icon={Film}
            title="No projects yet"
            description="Start your first capture by uploading an MP4 or WebM video in Motion Studio. Your processed sequences and projects stay stored locally in your browser."
            action={
              <>
                <Button asChild>
                  <Link to={ROUTES.studio}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    New Project
                  </Link>
                </Button>
                <Button asChild variant="outline" className="bg-white">
                  <Link to={ROUTES.help}>View Guide</Link>
                </Button>
              </>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.recentProjects.map((project) => (
              <Link
                key={project.id}
                to={`${ROUTES.studio}?project=${encodeURIComponent(project.id)}`}
                className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <Card interactive className="h-full overflow-hidden">
                  <div className="aspect-video w-full overflow-hidden border-b border-border bg-surface/60">
                    {project.thumbnailDataUrl ? (
                      <img
                        src={project.thumbnailDataUrl}
                        alt={`Thumbnail for ${project.name}`}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-primary/60">
                        <FolderKanban className="h-6 w-6" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={getStatusBadgeVariant(project.status)}>
                        {getStatusLabel(project.status)}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground">
                        {formatDate(project.createdAt)}
                      </span>
                    </div>
                    <CardTitle className="pt-1.5 text-base transition-colors group-hover:text-primary">
                      {project.name}
                    </CardTitle>
                    {project.description ? (
                      <CardDescription className="line-clamp-2 text-xs">
                        {project.description}
                      </CardDescription>
                    ) : null}
                  </CardHeader>
                  <CardContent className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>{getCharacterName(project.selectedCharacter)}</span>
                    <span className="tabular-nums">
                      {project.motionSequence
                        ? formatDuration(project.motionSequence.durationMs)
                        : 'Draft'}
                    </span>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </PageTransition>
  );
}
