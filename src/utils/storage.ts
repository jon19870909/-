import {
  PUZZLES_PER_DIFFICULTY,
  type BankManifest,
  type ProgressEntry,
  type PuzzleRecord,
  type SavedGame,
  type UserSettings,
} from '../shared/types';

const STORAGE_KEYS = {
  settings: 'inkpaper_sudoku_settings_v1',
  saves: 'inkpaper_sudoku_saves_v1',
  progress: 'inkpaper_sudoku_progress_v1',
  manifest: 'inkpaper_sudoku_manifest_v1',
  reminderDismissedDate: 'inkpaper_sudoku_reminder_dismissed_v1',
  puzzleCache: 'inkpaper_sudoku_puzzle_cache_v1',
};

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'paper',
  highlightPeers: true,
  highlightSameNumber: true,
  liveConflictCheck: true,
  killerCageCheck: true,
  autoClearNotes: true,
  showRemainingCounts: true,
  mistakeLimit: 3,
  soundEnabled: true,
  dailyReminderEnabled: true,
  dailyReminderTime: '20:00',
};

export const DEFAULT_MANIFEST: BankManifest = {
  version: '2026.12.1',
  seedOffset: 0,
  updatedAt: new Date().toISOString(),
  releaseNotes: '已校准四档经典题库与杀手笼子分布，支持离线缓存畅玩。',
  counts: {
    classic: {
      easy: PUZZLES_PER_DIFFICULTY,
      medium: PUZZLES_PER_DIFFICULTY,
      hard: PUZZLES_PER_DIFFICULTY,
      expert: PUZZLES_PER_DIFFICULTY,
    },
    killer: {
      easy: PUZZLES_PER_DIFFICULTY,
      medium: PUZZLES_PER_DIFFICULTY,
      hard: PUZZLES_PER_DIFFICULTY,
      expert: PUZZLES_PER_DIFFICULTY,
    },
  },
  availableUpdate: null,
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function loadSettings(): UserSettings {
  const stored = safeReadJson<Partial<UserSettings>>(STORAGE_KEYS.settings, {});
  return { ...DEFAULT_SETTINGS, ...stored };
}

export function saveSettings(settings: UserSettings): void {
  safeWriteJson(STORAGE_KEYS.settings, settings);
}

export function loadSavedGames(): Record<string, SavedGame> {
  return safeReadJson<Record<string, SavedGame>>(STORAGE_KEYS.saves, {});
}

export function saveSavedGames(saves: Record<string, SavedGame>): void {
  safeWriteJson(STORAGE_KEYS.saves, saves);
}

export function loadProgressMap(): Record<string, ProgressEntry> {
  return safeReadJson<Record<string, ProgressEntry>>(STORAGE_KEYS.progress, {});
}

export function saveProgressMap(map: Record<string, ProgressEntry>): void {
  safeWriteJson(STORAGE_KEYS.progress, map);
}

export function loadCachedManifest(): BankManifest {
  return safeReadJson<BankManifest>(STORAGE_KEYS.manifest, DEFAULT_MANIFEST);
}

export function saveCachedManifest(manifest: BankManifest): void {
  safeWriteJson(STORAGE_KEYS.manifest, manifest);
}

export function loadDismissedReminderDate(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.reminderDismissedDate);
  } catch {
    return null;
  }
}

export function saveDismissedReminderDate(dateKey: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.reminderDismissedDate, dateKey);
  } catch {
    // Ignore
  }
}

export function loadCachedPuzzles(): Record<string, PuzzleRecord> {
  return safeReadJson<Record<string, PuzzleRecord>>(STORAGE_KEYS.puzzleCache, {});
}

export function cachePuzzleRecord(record: PuzzleRecord): void {
  const cache = loadCachedPuzzles();
  const keys = Object.keys(cache);
  if (keys.length >= 80 && !cache[record.id]) {
    delete cache[keys[0]];
  }
  cache[record.id] = record;
  safeWriteJson(STORAGE_KEYS.puzzleCache, cache);
}

export function clearAllLocalData(): void {
  try {
    for (const key of Object.values(STORAGE_KEYS)) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore
  }
}
