import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  FolderKanban,
  FolderOpen,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  deleteProject,
  isQuotaExceededError,
  loadAllProjects,
  loadSettings,
  renameProject,
  saveProject,
} from '@/lib/db';
import { CHARACTERS, DEFAULT_SETTINGS, ROUTES } from '@/lib/constants';
import { formatDate, formatDuration } from '@/lib/utils';
import type { CharacterId, MotionProject, ProjectStatus } from '@/types';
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
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  useToast,
} from '@/components/ui';

function getCharacterName(id: CharacterId): string {
  return CHARACTERS.find((c) => c.id === id)?.name ?? id;
}

function getStatusVariant(status: ProjectStatus): 'outline' | 'secondary' | 'success' {
  if (status === 'exported') return 'success';
  if (status === 'processed') return 'secondary';
  return 'outline';
}

function getStatusLabel(status: ProjectStatus): string {
  if (status === 'exported') return 'Exported';
  if (status === 'processed') return 'Completed';
  return 'Draft';
}

export function ProjectsPage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [projects, setProjects] = useState<MotionProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Create Project Dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createCharacter, setCreateCharacter] = useState<CharacterId>('skeleton');
  const [creating, setCreating] = useState(false);

  // Rename Project Dialog
  const [renameTarget, setRenameTarget] = useState<MotionProject | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renaming, setRenaming] = useState(false);

  // Delete Confirmation Dialog
  const [deleteTarget, setDeleteTarget] = useState<MotionProject | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchProjects = useCallback(() => {
    setLoading(true);
    setError(null);
    loadAllProjects()
      .then((items) => {
        setProjects(items);
        setLoading(false);
      })
      .catch(() => {
        setError('Unable to access local IndexedDB storage.');
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchProjects();
    loadSettings()
      .then((stored) => setCreateCharacter(stored.defaultCharacter))
      .catch(() => {
        // Keep default character if settings unavailable
      });
  }, [fetchProjects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((project) => {
      const charName = getCharacterName(project.selectedCharacter).toLowerCase();
      return (
        project.name.toLowerCase().includes(q) ||
        (project.description ?? '').toLowerCase().includes(q) ||
        (project.videoMetadata?.fileName ?? '').toLowerCase().includes(q) ||
        project.status.toLowerCase().includes(q) ||
        charName.includes(q)
      );
    });
  }, [projects, searchQuery]);

  async function handleCreateProject() {
    const trimmed = createName.trim();
    if (!trimmed) return;
    setCreating(true);
    try {
      const storedSettings = await loadSettings().catch(() => DEFAULT_SETTINGS);
      const now = new Date().toISOString();
      const newProject: MotionProject = {
        id: crypto.randomUUID(),
        name: trimmed,
        description: 'Draft project ready for video capture in Motion Studio.',
        status: 'draft',
        selectedCharacter: createCharacter,
        createdAt: now,
        updatedAt: now,
        motionSequence: undefined,
      };
      // Persist user's chosen smoothing profile inside description/metadata? Better: open directly with character!
      void storedSettings;
      const saved = await saveProject(newProject);
      setProjects((prev) => [saved, ...prev]);
      setCreateOpen(false);
      setCreateName('');
      toast({
        title: 'Project created',
        description: `"${saved.name}" is saved locally in IndexedDB.`,
        variant: 'success',
      });
      navigate(`${ROUTES.studio}?project=${encodeURIComponent(saved.id)}`);
    } catch (err) {
      toast({
        title: 'Could not create project',
        description: isQuotaExceededError(err)
          ? 'Browser storage quota is full. Delete old projects or exports first.'
          : 'IndexedDB storage failed. Check browser permissions.',
        variant: 'error',
      });
    } finally {
      setCreating(false);
    }
  }

  function openRenameDialog(project: MotionProject) {
    setRenameTarget(project);
    setRenameValue(project.name);
  }

  async function handleConfirmRename() {
    if (!renameTarget) return;
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    setRenaming(true);
    try {
      const updated = await renameProject(renameTarget.id, trimmed);
      setProjects((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      setRenameTarget(null);
      toast({
        title: 'Project renamed',
        description: `Renamed to "${updated.name}".`,
        variant: 'success',
      });
    } catch {
      toast({
        title: 'Rename failed',
        description: 'Unable to update this project in IndexedDB.',
        variant: 'error',
      });
    } finally {
      setRenaming(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteProject(deleteTarget.id);
      setProjects((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      toast({
        title: 'Project deleted',
        description: `"${deleteTarget.name}" was removed from local storage.`,
        variant: 'default',
      });
      setDeleteTarget(null);
    } catch {
      toast({
        title: 'Delete failed',
        description: 'Unable to delete this project from IndexedDB.',
        variant: 'error',
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <PageTransition className="space-y-6">
      <PageHeader
        title="My Projects"
        description="Create, open, rename, search, and manage motion capture projects stored locally in IndexedDB."
        badge={<Badge variant="outline">{projects.length} saved</Badge>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Project
            </Button>
            <Button asChild>
              <Link to={ROUTES.studio}>
                Open Motion Studio
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        }
      />

      {/* Real-time Search Toolbar */}
      {projects.length > 0 ? (
        <div className="relative max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects by name, video, status, or character…"
            aria-label="Search projects"
            data-testid="projects-search-input"
            className="pl-9"
          />
        </div>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" aria-label="Loading projects">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : error ? (
        <ErrorState
          title="Local storage unavailable"
          description={error}
          onRetry={fetchProjects}
        />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects saved yet"
          description="Create a project or save a processed video capture from Motion Studio. Everything stays stored locally inside IndexedDB."
          action={
            <>
              <Button type="button" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create Project
              </Button>
              <Button asChild variant="secondary">
                <Link to={ROUTES.studio}>
                  Go to Motion Studio
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </>
          }
        />
      ) : filteredProjects.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching projects"
          description={`No projects matched "${searchQuery}". Try a different keyword.`}
          action={
            <Button type="button" variant="outline" onClick={() => setSearchQuery('')}>
              Clear Search
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map((project) => (
            <Card
              key={project.id}
              className="flex flex-col overflow-hidden"
              data-testid={`project-card-${project.id}`}
            >
              {/* Real Captured Thumbnail or Honest Placeholder */}
              <Link
                to={`${ROUTES.studio}?project=${encodeURIComponent(project.id)}`}
                className="relative block aspect-video w-full overflow-hidden border-b border-border bg-surface/60"
              >
                {project.thumbnailDataUrl ? (
                  <img
                    src={project.thumbnailDataUrl}
                    alt={`Thumbnail for ${project.name}`}
                    className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-muted-foreground">
                    <FolderKanban className="h-6 w-6 text-primary/70" aria-hidden="true" />
                    <span className="text-[11px] font-medium">
                      {project.motionSequence ? 'Motion sequence saved' : 'No video captured yet'}
                    </span>
                  </div>
                )}
              </Link>

              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={getStatusVariant(project.status)}>
                    {getStatusLabel(project.status)}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">
                    Created {formatDate(project.createdAt)}
                  </span>
                </div>
                <CardTitle className="pt-1.5 text-base">{project.name}</CardTitle>
                {project.description ? (
                  <CardDescription className="line-clamp-2 text-xs">
                    {project.description}
                  </CardDescription>
                ) : null}
              </CardHeader>

              <CardContent className="mt-auto space-y-3 pt-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>{getCharacterName(project.selectedCharacter)}</span>
                  <span className="tabular-nums">
                    {project.motionSequence
                      ? `${project.motionSequence.frameCount} frames · ${formatDuration(project.motionSequence.durationMs)}`
                      : 'Draft'}
                  </span>
                </div>

                {project.motionSequence?.smoothing ? (
                  <p className="text-[11px] text-muted-foreground">
                    Smoothing:{' '}
                    {project.motionSequence.smoothing.enabled
                      ? `On (${project.motionSequence.smoothing.windowSize}f window)`
                      : 'Off'}
                  </p>
                ) : null}

                <div className="flex items-center gap-2 border-t border-border pt-3">
                  <Button asChild size="sm" className="flex-1">
                    <Link to={`${ROUTES.studio}?project=${encodeURIComponent(project.id)}`}>
                      <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      Open
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="h-8.5 w-8.5"
                    aria-label={`Rename ${project.name}`}
                    onClick={() => openRenameDialog(project)}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="h-8.5 w-8.5 text-destructive hover:border-destructive-border hover:bg-destructive-surface"
                    aria-label={`Delete ${project.name}`}
                    onClick={() => setDeleteTarget(project)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Project Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create new project</DialogTitle>
            <DialogDescription>
              Creates a local draft project in IndexedDB and opens it in Motion Studio.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="create-project-name">Project Name</Label>
              <Input
                id="create-project-name"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder="e.g. Walking Cycle Test"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && createName.trim()) {
                    void handleCreateProject();
                  }
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="create-project-character">Default Character</Label>
              <Select
                id="create-project-character"
                value={createCharacter}
                onChange={(e) => setCreateCharacter(e.target.value as CharacterId)}
              >
                {CHARACTERS.map((char) => (
                  <option key={char.id} value={char.id}>
                    {char.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              onClick={handleCreateProject}
              loading={creating}
              disabled={!createName.trim()}
            >
              Create &amp; Open
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rename Project Dialog */}
      <Dialog open={Boolean(renameTarget)} onOpenChange={(open) => !open && setRenameTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename project</DialogTitle>
            <DialogDescription>
              Update the display name stored locally in IndexedDB.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-1">
            <Label htmlFor="rename-project-input">Project Name</Label>
            <Input
              id="rename-project-input"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter' && renameValue.trim()) {
                  void handleConfirmRename();
                }
              }}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              onClick={handleConfirmRename}
              loading={renaming}
              disabled={!renameValue.trim()}
            >
              Save Name
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Project Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete project?</DialogTitle>
            <DialogDescription>
              This permanently removes <strong>{deleteTarget?.name}</strong> and its saved motion
              sequence from your browser&apos;s IndexedDB storage. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={handleConfirmDelete}
              loading={deleting}
            >
              Delete Project
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageTransition>
  );
}
