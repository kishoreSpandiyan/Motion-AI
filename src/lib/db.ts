import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { AppSettings, ExportRecord, MotionProject } from '@/types';
import { DEFAULT_SETTINGS } from './constants';

const DB_NAME = 'motioncraft-ai-db';
const DB_VERSION = 1;
const SETTINGS_KEY = 'app-settings';

interface MotionCraftDB extends DBSchema {
  projects: {
    key: string;
    value: MotionProject;
    indexes: { 'by-updated': string };
  };
  exports: {
    key: string;
    value: ExportRecord;
    indexes: { 'by-project': string; 'by-created': string };
  };
  settings: {
    key: string;
    value: AppSettings;
  };
}

let dbPromise: Promise<IDBPDatabase<MotionCraftDB>> | null = null;

export function getDatabase(): Promise<IDBPDatabase<MotionCraftDB>> {
  if (!dbPromise) {
    dbPromise = openDB<MotionCraftDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('projects')) {
          const projectStore = db.createObjectStore('projects', { keyPath: 'id' });
          projectStore.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('exports')) {
          const exportStore = db.createObjectStore('exports', { keyPath: 'id' });
          exportStore.createIndex('by-project', 'projectId');
          exportStore.createIndex('by-created', 'createdAt');
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings');
        }
      },
    });
  }
  return dbPromise;
}

export function isQuotaExceededError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { name?: string; code?: number };
  return (
    err.name === 'QuotaExceededError' ||
    err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.code === 22 ||
    err.code === 1014
  );
}

export async function getStorageCounts(): Promise<{
  projectCount: number;
  exportCount: number;
}> {
  const db = await getDatabase();
  const [projectCount, exportCount] = await Promise.all([
    db.count('projects'),
    db.count('exports'),
  ]);
  return { projectCount, exportCount };
}

export async function estimateLocalStorageUsage(): Promise<{
  usedBytes: number | null;
  quotaBytes: number | null;
}> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return { usedBytes: null, quotaBytes: null };
  }
  try {
    const est = await navigator.storage.estimate();
    return {
      usedBytes: typeof est.usage === 'number' ? est.usage : null,
      quotaBytes: typeof est.quota === 'number' ? est.quota : null,
    };
  } catch {
    return { usedBytes: null, quotaBytes: null };
  }
}

export interface DashboardOverviewData {
  totalProjects: number;
  completedProjects: number;
  totalExports: number;
  recentProjects: MotionProject[];
}

export async function loadDashboardOverview(recentLimit = 6): Promise<DashboardOverviewData> {
  const [projects, exportsList] = await Promise.all([loadAllProjects(), loadAllExports()]);
  const completedProjects = projects.filter(
    (project) => project.status === 'processed' || project.status === 'exported',
  ).length;

  return {
    totalProjects: projects.length,
    completedProjects,
    totalExports: exportsList.length,
    recentProjects: projects.slice(0, recentLimit),
  };
}

export async function loadAllProjects(): Promise<MotionProject[]> {
  const db = await getDatabase();
  const projects = await db.getAllFromIndex('projects', 'by-updated');
  return projects.reverse();
}

export async function getProjectById(id: string): Promise<MotionProject | undefined> {
  const db = await getDatabase();
  return db.get('projects', id);
}

export async function saveProject(project: MotionProject): Promise<MotionProject> {
  const db = await getDatabase();
  const record: MotionProject = {
    ...project,
    updatedAt: new Date().toISOString(),
  };
  await db.put('projects', record);
  return record;
}

export async function renameProject(id: string, name: string): Promise<MotionProject> {
  const db = await getDatabase();
  const existing = await db.get('projects', id);
  if (!existing) {
    throw new Error('Project not found in local storage.');
  }
  const updated: MotionProject = {
    ...existing,
    name: name.trim(),
    updatedAt: new Date().toISOString(),
  };
  await db.put('projects', updated);
  return updated;
}

export async function markProjectExported(id: string): Promise<MotionProject | undefined> {
  const db = await getDatabase();
  const existing = await db.get('projects', id);
  if (!existing) return undefined;
  const updated: MotionProject = {
    ...existing,
    status: 'exported',
    updatedAt: new Date().toISOString(),
  };
  await db.put('projects', updated);
  return updated;
}

export async function deleteProject(id: string): Promise<void> {
  const db = await getDatabase();
  await db.delete('projects', id);
}

export async function loadAllExports(): Promise<ExportRecord[]> {
  const db = await getDatabase();
  const exports = await db.getAllFromIndex('exports', 'by-created');
  return exports.reverse();
}

export async function getExportById(id: string): Promise<ExportRecord | undefined> {
  const db = await getDatabase();
  return db.get('exports', id);
}

export async function saveExportRecord(
  record: ExportRecord,
): Promise<{ saved: ExportRecord; blobStored: boolean }> {
  const db = await getDatabase();
  if (record.blob) {
    try {
      const withBlob: ExportRecord = { ...record, blobStored: true };
      await db.put('exports', withBlob);
      return { saved: withBlob, blobStored: true };
    } catch (error) {
      if (!isQuotaExceededError(error)) {
        throw error;
      }
      // Graceful quota fallback: keep export metadata even when blob is too large to persist
      const metadataOnly: ExportRecord = {
        ...record,
        blob: undefined,
        blobStored: false,
      };
      await db.put('exports', metadataOnly);
      return { saved: metadataOnly, blobStored: false };
    }
  }
  const metadataOnly: ExportRecord = {
    ...record,
    blobStored: false,
  };
  await db.put('exports', metadataOnly);
  return { saved: metadataOnly, blobStored: false };
}

export async function deleteExportRecord(id: string): Promise<void> {
  const db = await getDatabase();
  await db.delete('exports', id);
}

export async function clearAllExports(): Promise<void> {
  const db = await getDatabase();
  await db.clear('exports');
}

export async function clearAllProjects(): Promise<void> {
  const db = await getDatabase();
  await db.clear('projects');
}

export async function clearAllLocalData(): Promise<void> {
  const db = await getDatabase();
  await Promise.all([db.clear('projects'), db.clear('exports'), db.clear('settings')]);
}

export async function loadSettings(): Promise<AppSettings> {
  const db = await getDatabase();
  const stored = await db.get('settings', SETTINGS_KEY);
  if (!stored) return DEFAULT_SETTINGS;
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    defaultPlaybackSpeed: stored.defaultPlaybackSpeed ?? DEFAULT_SETTINGS.defaultPlaybackSpeed,
    defaultSmoothing: {
      ...DEFAULT_SETTINGS.defaultSmoothing,
      ...stored.defaultSmoothing,
    },
    performance: {
      ...DEFAULT_SETTINGS.performance,
      ...stored.performance,
    },
    assistant: {
      ...DEFAULT_SETTINGS.assistant,
      ...stored.assistant,
    },
  };
}

export async function saveSettings(settings: AppSettings): Promise<AppSettings> {
  const db = await getDatabase();
  const nextSettings: AppSettings = {
    ...settings,
    updatedAt: new Date().toISOString(),
  };
  await db.put('settings', nextSettings, SETTINGS_KEY);
  return nextSettings;
}
