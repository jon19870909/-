import { generatePuzzle, getDailyDifficulty } from '../shared/sudokuEngine';
import type { BankManifest, Difficulty, GameMode, PuzzleRecord } from '../shared/types';
import { cachePuzzleRecord, loadCachedPuzzles, saveCachedManifest } from './storage';

export interface BankStatusResponse {
  manifest: BankManifest;
  online: boolean;
}

export interface BankUpdateResponse {
  updated: boolean;
  message: string;
  manifest: BankManifest;
  online: boolean;
}

export async function fetchBankStatus(fallbackManifest: BankManifest): Promise<BankStatusResponse> {
  try {
    const res = await fetch('/api/bank/status', {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error('Bank status request failed');
    const data = (await res.json()) as { manifest: BankManifest };
    saveCachedManifest(data.manifest);
    return { manifest: data.manifest, online: true };
  } catch {
    return { manifest: fallbackManifest, online: false };
  }
}

export async function triggerBankUpdate(
  currentManifest: BankManifest,
  force = false
): Promise<BankUpdateResponse> {
  try {
    const res = await fetch('/api/bank/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        clientVersion: currentManifest.version,
        force,
      }),
    });
    if (!res.ok) throw new Error('Update request failed');
    const data = (await res.json()) as {
      updated: boolean;
      message: string;
      manifest: BankManifest;
    };
    saveCachedManifest(data.manifest);
    return { ...data, online: true };
  } catch {
    return {
      updated: false,
      message: '当前处于离线模式，已继续使用本地缓存题库。',
      manifest: currentManifest,
      online: false,
    };
  }
}

export async function fetchDailyPuzzle(
  dateStr: string,
  manifest: BankManifest
): Promise<{ puzzle: PuzzleRecord; fromServer: boolean }> {
  const id = `daily:${dateStr}`;
  try {
    const res = await fetch(`/api/puzzles/daily?date=${encodeURIComponent(dateStr)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error('Daily puzzle request failed');
    const data = (await res.json()) as { puzzle: PuzzleRecord };
    cachePuzzleRecord(data.puzzle);
    return { puzzle: data.puzzle, fromServer: true };
  } catch {
    const cached = loadCachedPuzzles()[id];
    if (cached) return { puzzle: cached, fromServer: false };
    const difficulty = getDailyDifficulty(dateStr);
    const localPuzzle = generatePuzzle({
      mode: 'daily',
      difficulty,
      date: dateStr,
      seedOffset: manifest.seedOffset,
      bankVersion: manifest.version,
    });
    cachePuzzleRecord(localPuzzle);
    return { puzzle: localPuzzle, fromServer: false };
  }
}

export async function fetchLibraryPuzzle(
  mode: Exclude<GameMode, 'daily'>,
  difficulty: Difficulty,
  index: number,
  manifest: BankManifest
): Promise<{ puzzle: PuzzleRecord; fromServer: boolean }> {
  const id = `${mode}:${difficulty}:${index}`;
  try {
    const res = await fetch(`/api/puzzles/${mode}/${difficulty}/${index}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error('Library puzzle request failed');
    const data = (await res.json()) as { puzzle: PuzzleRecord };
    cachePuzzleRecord(data.puzzle);
    return { puzzle: data.puzzle, fromServer: true };
  } catch {
    const cached = loadCachedPuzzles()[id];
    if (cached) return { puzzle: cached, fromServer: false };
    const localPuzzle = generatePuzzle({
      mode,
      difficulty,
      index,
      seedOffset: manifest.seedOffset,
      bankVersion: manifest.version,
    });
    cachePuzzleRecord(localPuzzle);
    return { puzzle: localPuzzle, fromServer: false };
  }
}
