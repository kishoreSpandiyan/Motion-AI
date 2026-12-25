import { useCallback, useEffect, useState } from 'react';
import { HardDrive, Lock, RotateCcw, Save, Trash2 } from 'lucide-react';
import { CHARACTERS, DEFAULT_SETTINGS } from '@/lib/constants';
import {
  clearAllExports,
  clearAllLocalData,
  estimateLocalStorageUsage,
  getStorageCounts,
  loadSettings,
  saveSettings,
} from '@/lib/db';
import { formatBytes } from '@/lib/utils';
import { PLAYBACK_SPEED_OPTIONS, type PlaybackSpeed } from '@/features/viewer3d/playbackClock';
import type { AppSettings, CharacterId, PerformanceSettings } from '@/types';
import { PageHeader } from '@/components/layout';
import { ErrorState, PageTransition } from '@/components/common';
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
  DialogTrigger,
  Input,
  Label,
  Select,
  Skeleton,
  Switch,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  useToast,
} from '@/components/ui';

export function SettingsPage() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  // Local data management state
  const [storageCounts, setStorageCounts] = useState({ projectCount: 0, exportCount: 0 });
  const [storageUsage, setStorageUsage] = useState<{ usedBytes: number | null; quotaBytes: number | null }>({
    usedBytes: null,
    quotaBytes: null,
  });
  const [clearExportsOpen, setClearExportsOpen] = useState(false);
  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const { toast } = useToast();

  const refreshStorageStats = useCallback(async () => {
    try {
      const [counts, usage] = await Promise.all([
        getStorageCounts(),
        estimateLocalStorageUsage(),
      ]);
      setStorageCounts(counts);
      setStorageUsage(usage);
    } catch {
      // Keep zero values if storage APIs unavailable
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadSettings()
      .then((stored) => {
        if (!cancelled) {
          setSettings(stored);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError('Could not load saved settings from IndexedDB. Showing defaults.');
          setLoading(false);
        }
      });

    void refreshStorageStats();

    return () => {
      cancelled = true;
    };
  }, [refreshStorageStats]);

  async function handleSave() {
    setSaving(true);
    try {
      const saved = await saveSettings(settings);
      setSettings(saved);
      setLoadError(null);
      toast({
        title: 'Settings saved',
        description: 'Your defaults are stored locally in IndexedDB.',
        variant: 'success',
      });
    } catch {
      toast({
        title: 'Could not save settings',
        description: 'Check browser storage permissions and try again.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  function handleConfirmReset() {
    setSettings({ ...DEFAULT_SETTINGS });
    setResetDialogOpen(false);
    toast({
      title: 'Defaults restored',
      description: 'Click Save Changes to persist these defaults locally.',
      variant: 'default',
    });
  }

  async function handleClearExports() {
    setClearing(true);
    try {
      await clearAllExports();
      await refreshStorageStats();
      setClearExportsOpen(false);
      toast({
        title: 'Export history cleared',
        description: 'All cached export records were removed from IndexedDB.',
        variant: 'success',
      });
    } catch {
      toast({
        title: 'Could not clear exports',
        description: 'IndexedDB operation failed.',
        variant: 'error',
      });
    } finally {
      setClearing(false);
    }
  }

  async function handleClearAllData() {
    setClearing(true);
    try {
      await clearAllLocalData();
      setSettings({ ...DEFAULT_SETTINGS });
      await refreshStorageStats();
      setClearAllOpen(false);
      toast({
        title: 'Local data cleared',
        description: 'All projects, exports, and saved settings were wiped.',
        variant: 'success',
      });
    } catch {
      toast({
        title: 'Could not clear local data',
        description: 'IndexedDB operation failed.',
        variant: 'error',
      });
    } finally {
      setClearing(false);
    }
  }

  return (
    <PageTransition className="space-y-8">
      <PageHeader
        title="Settings"
        description="Configure defaults for processing quality, playback speed, motion smoothing, and local IndexedDB data management."
        actions={
          <div className="flex items-center gap-2.5">
            <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm" disabled={loading || saving}>
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Reset Defaults
                    </Button>
                  </DialogTrigger>
                </TooltipTrigger>
                <TooltipContent>Restore recommended laptop settings</TooltipContent>
              </Tooltip>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Reset settings to defaults?</DialogTitle>
                  <DialogDescription>
                    This restores the recommended Intel i5 performance profile, smoothing settings,
                    playback speed, and default character. Click Save Changes afterward to persist.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">Cancel</Button>
                  </DialogClose>
                  <Button variant="destructive" onClick={handleConfirmReset}>
                    Restore Defaults
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Button size="sm" onClick={handleSave} loading={saving} disabled={loading}>
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              {saving ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        }
      />

      {loadError ? (
        <ErrorState
          title="Loaded default preferences"
          description={loadError}
          className="py-8"
        />
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Default Character, Playback Speed & Smoothing */}
        <Card>
          <CardHeader>
            <CardTitle>Studio &amp; Motion Defaults</CardTitle>
            <CardDescription>
              Applied automatically when opening new captures in Motion Studio.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {loading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-10 w-full rounded-lg" />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="default-character">Default Character Rig</Label>
                    <Select
                      id="default-character"
                      value={settings.defaultCharacter}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          defaultCharacter: e.target.value as CharacterId,
                        }))
                      }
                    >
                      {CHARACTERS.map((character) => (
                        <option key={character.id} value={character.id}>
                          {character.name}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="default-playback-speed">Default Playback Speed</Label>
                    <Select
                      id="default-playback-speed"
                      value={settings.defaultPlaybackSpeed ?? 1}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          defaultPlaybackSpeed: Number(e.target.value) as PlaybackSpeed,
                        }))
                      }
                    >
                      {PLAYBACK_SPEED_OPTIONS.map((rate) => (
                        <option key={rate} value={rate}>
                          {rate}×
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface/55 p-3.5">
                  <div>
                    <p className="text-sm font-medium text-foreground">Enable Temporal Smoothing</p>
                    <p className="text-xs text-muted-foreground">
                      Reduces frame-to-frame pose jitter using a Gaussian confidence-weighted filter.
                    </p>
                  </div>
                  <Switch
                    checked={settings.defaultSmoothing.enabled}
                    onCheckedChange={(checked) =>
                      setSettings((prev) => ({
                        ...prev,
                        defaultSmoothing: { ...prev.defaultSmoothing, enabled: checked },
                      }))
                    }
                    aria-label="Enable temporal smoothing"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="smoothing-window">Window (frames)</Label>
                    <Input
                      id="smoothing-window"
                      type="number"
                      min={1}
                      max={15}
                      step={2}
                      disabled={!settings.defaultSmoothing.enabled}
                      value={settings.defaultSmoothing.windowSize}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          defaultSmoothing: {
                            ...prev.defaultSmoothing,
                            windowSize: Math.max(1, Math.min(15, Number(e.target.value) || 1)),
                          },
                        }))
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="min-visibility">Min Visibility</Label>
                    <Input
                      id="min-visibility"
                      type="number"
                      min={0.1}
                      max={0.95}
                      step={0.05}
                      value={settings.defaultSmoothing.minVisibility}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          defaultSmoothing: {
                            ...prev.defaultSmoothing,
                            minVisibility: Math.max(
                              0.1,
                              Math.min(0.95, Number(e.target.value) || 0.5),
                            ),
                          },
                        }))
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="max-gap-frames">Gap Fill</Label>
                    <Select
                      id="max-gap-frames"
                      disabled={!settings.defaultSmoothing.enabled}
                      value={settings.defaultSmoothing.maxGapFrames ?? 3}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          defaultSmoothing: {
                            ...prev.defaultSmoothing,
                            maxGapFrames: Number(e.target.value),
                          },
                        }))
                      }
                    >
                      <option value={0}>Off (0)</option>
                      <option value={2}>2 frames</option>
                      <option value={3}>3 frames</option>
                      <option value={5}>5 frames</option>
                    </Select>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Processing Quality & Performance Profile */}
        <Card>
          <CardHeader>
            <CardTitle>Processing Quality</CardTitle>
            <CardDescription>
              Conservative defaults tuned for smooth execution on ordinary Intel i5 laptops.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {loading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full rounded-lg" />
                <Skeleton className="h-10 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="extraction-fps">Extraction FPS</Label>
                    <Select
                      id="extraction-fps"
                      value={settings.performance.targetExtractionFps}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          performance: {
                            ...prev.performance,
                            targetExtractionFps: Number(
                              e.target.value,
                            ) as PerformanceSettings['targetExtractionFps'],
                          },
                        }))
                      }
                    >
                      <option value={12}>12 FPS (Fastest)</option>
                      <option value={15}>15 FPS (Recommended)</option>
                      <option value={24}>24 FPS (Smooth)</option>
                      <option value={30}>30 FPS (Heavy)</option>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="processing-width">Max Processing Width</Label>
                    <Select
                      id="processing-width"
                      value={settings.performance.maxProcessingWidth}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          performance: {
                            ...prev.performance,
                            maxProcessingWidth: Number(
                              e.target.value,
                            ) as PerformanceSettings['maxProcessingWidth'],
                          },
                        }))
                      }
                    >
                      <option value={320}>320 px (Low memory)</option>
                      <option value={480}>480 px (Balanced)</option>
                      <option value={640}>640 px (Detailed)</option>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="model-complexity">Pose Model Variant</Label>
                    <Select
                      id="model-complexity"
                      value={settings.performance.modelComplexity}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          performance: {
                            ...prev.performance,
                            modelComplexity: e.target
                              .value as PerformanceSettings['modelComplexity'],
                          },
                        }))
                      }
                    >
                      <option value="lite">Lite (Recommended)</option>
                      <option value="full">Full (Higher accuracy)</option>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="dpr-cap">3D Pixel Ratio Cap</Label>
                    <Select
                      id="dpr-cap"
                      value={settings.performance.pixelRatioCap}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          performance: {
                            ...prev.performance,
                            pixelRatioCap: Number(
                              e.target.value,
                            ) as PerformanceSettings['pixelRatioCap'],
                          },
                        }))
                      }
                    >
                      <option value={1}>1.0× (Battery saver)</option>
                      <option value={1.5}>1.5× (Balanced)</option>
                      <option value={2}>2.0× (Sharp)</option>
                    </Select>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-surface/55 p-3.5">
                  <div>
                    <p className="text-sm font-medium text-foreground">Allow CPU Fallback</p>
                    <p className="text-xs text-muted-foreground">
                      Falls back cleanly to WASM CPU execution if WebGL delegate fails.
                    </p>
                  </div>
                  <Switch
                    checked={settings.performance.preferCpuFallback}
                    onCheckedChange={(checked) =>
                      setSettings((prev) => ({
                        ...prev,
                        performance: { ...prev.performance, preferCpuFallback: checked },
                      }))
                    }
                    aria-label="Allow CPU fallback"
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Local Data Management */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-primary" aria-hidden="true" />
                Local Data Management
              </CardTitle>
              <Badge variant="outline">Stored strictly in browser IndexedDB</Badge>
            </div>
            <CardDescription>
              Inspect local storage usage and clear cached exports or all projects on this device.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-surface/40 p-3.5">
                <dt className="text-xs text-muted-foreground">Saved Projects</dt>
                <dd
                  className="mt-1 text-xl font-semibold tabular-nums text-foreground"
                  data-testid="settings-project-count"
                >
                  {storageCounts.projectCount}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-surface/40 p-3.5">
                <dt className="text-xs text-muted-foreground">Export Records</dt>
                <dd
                  className="mt-1 text-xl font-semibold tabular-nums text-foreground"
                  data-testid="settings-export-count"
                >
                  {storageCounts.exportCount}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-surface/40 p-3.5">
                <dt className="text-xs text-muted-foreground">Estimated Browser Usage</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">
                  {storageUsage.usedBytes !== null
                    ? formatBytes(storageUsage.usedBytes)
                    : 'Unavailable'}
                </dd>
                {storageUsage.quotaBytes !== null ? (
                  <p className="text-[11px] text-muted-foreground">
                    of {formatBytes(storageUsage.quotaBytes)} quota
                  </p>
                ) : null}
              </div>
            </dl>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Dialog open={clearExportsOpen} onOpenChange={setClearExportsOpen}>
                <DialogTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={storageCounts.exportCount === 0 || clearing}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear Export History
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Clear all export history?</DialogTitle>
                    <DialogDescription>
                      Removes all {storageCounts.exportCount} cached export records from IndexedDB.
                      Your saved projects will remain intact.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline">Cancel</Button>
                    </DialogClose>
                    <Button
                      variant="destructive"
                      loading={clearing}
                      onClick={handleClearExports}
                    >
                      Clear Exports
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Dialog open={clearAllOpen} onOpenChange={setClearAllOpen}>
                <DialogTrigger asChild>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={clearing}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Clear All Local Data
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Clear all local data?</DialogTitle>
                    <DialogDescription>
                      Permanently deletes all saved projects, export history, cached files, and
                      saved settings from IndexedDB. This cannot be undone.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline">Cancel</Button>
                    </DialogClose>
                    <Button
                      variant="destructive"
                      loading={clearing}
                      onClick={handleClearAllData}
                    >
                      Clear Everything
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </CardContent>
        </Card>

        {/* Optional Groq Assistant Backend */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
                Optional AI Assistant Backend
              </CardTitle>
              <Badge variant="outline">API keys never stored in frontend</Badge>
            </div>
            <CardDescription>
              Motion Assistant works immediately in Local FAQ fallback mode. To enable AI-powered
              Groq answers locally, run <code className="font-mono text-xs">npm run assistant-server</code>{' '}
              with <code className="font-mono text-xs">GROQ_API_KEY</code> set in your server
              environment (see <code className="font-mono text-xs">.env.example</code>).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Label htmlFor="backend-endpoint">Secure Backend Endpoint URL</Label>
            <Input
              id="backend-endpoint"
              type="url"
              disabled={loading}
              placeholder="/api/assistant (default local proxy)"
              value={settings.assistant.backendEndpoint}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  assistant: { ...prev.assistant, backendEndpoint: e.target.value },
                }))
              }
            />
            <p className="text-xs text-muted-foreground">
              Leave blank to use the default <code>/api/assistant</code> proxy with automatic Local
              FAQ fallback. Private user videos are never sent to the assistant.
            </p>
          </CardContent>
        </Card>
      </div>
    </PageTransition>
  );
}
