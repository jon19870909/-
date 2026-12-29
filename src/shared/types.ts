export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert';
export type GameMode = 'daily' | 'classic' | 'killer';
export type TabId = 'daily' | 'classic' | 'killer' | 'settings';
export type ThemeId = 'paper' | 'celadon' | 'wheat' | 'pure' | 'night';
export type MistakeLimit = 0 | 3 | 5;

export interface KillerCage {
  id: number;
  cells: number[]; // indices 0..80 sorted ascending
  sum: number;
}

export interface PuzzleRecord {
  id: string; // e.g. daily:2026-12-28 | classic:easy:1 | killer:expert:500
  mode: GameMode;
  difficulty: Difficulty;
  index?: number; // 1..500 for classic/killer
  date?: string; // YYYY-MM-DD for daily
  puzzle: number[]; // length 81, 0 for empty
  solution: number[]; // length 81, 1..9
  cages?: KillerCage[];
  bankVersion: string;
  cluesCount: number;
}

export interface BankManifest {
  version: string;
  seedOffset: number;
  updatedAt: string;
  releaseNotes: string;
  counts: {
    classic: Record<Difficulty, number>;
    killer: Record<Difficulty, number>;
  };
  availableUpdate?: {
    version: string;
    releaseNotes: string;
  } | null;
}

export interface HistoryEntry {
  board: number[];
  notes: number[][];
  mistakes: number;
}

export interface SavedGame {
  puzzleId: string;
  puzzleSnapshot: PuzzleRecord;
  board: number[];
  notes: number[][]; // 81 arrays of unique digits 1..9
  history: HistoryEntry[];
  elapsedSeconds: number;
  mistakes: number;
  hintsUsed: number;
  status: 'playing' | 'paused' | 'completed' | 'failed';
  ignoreMistakeLimit?: boolean;
  updatedAt: string;
}

export interface ProgressEntry {
  puzzleId: string;
  mode: GameMode;
  difficulty: Difficulty;
  date?: string;
  index?: number;
  status: 'in_progress' | 'completed';
  bestTimeSeconds?: number;
  mistakes?: number;
  hintsUsed?: number;
  completedAt?: string;
  filledCount?: number;
  totalEditable?: number;
}

export interface UserSettings {
  theme: ThemeId;
  highlightPeers: boolean;
  highlightSameNumber: boolean;
  liveConflictCheck: boolean;
  killerCageCheck: boolean;
  autoClearNotes: boolean;
  showRemainingCounts: boolean;
  mistakeLimit: MistakeLimit;
  soundEnabled: boolean;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string; // HH:mm
}

export interface CageValidationStatus {
  cageId: number;
  sum: number;
  currentSum: number;
  filledCount: number;
  totalCount: number;
  remainingSum: number;
  hasDuplicate: boolean;
  isOverflow: boolean;
  isMismatch: boolean;
  isCompleteValid: boolean;
  isError: boolean;
  duplicateCells: number[];
}

export interface HintResult {
  cellIndex: number;
  value: number;
  type: 'fix_wrong' | 'killer_single' | 'naked_single' | 'hidden_single' | 'reveal';
  title: string;
  reason: string;
  relatedCells: number[];
}

export const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'expert'];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: '简单',
  medium: '中等',
  hard: '困难',
  expert: '专家',
};

export const DIFFICULTY_DESCRIPTIONS: Record<Difficulty, string> = {
  easy: '轻松入门，适合热身',
  medium: '节奏舒缓，常用基础排除',
  hard: '逻辑进阶，考验候选梳理',
  expert: '烧脑挑战，需多层推导',
};

export const PUZZLES_PER_DIFFICULTY = 500;
