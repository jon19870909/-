import type {
  CageValidationStatus,
  HintResult,
  KillerCage,
  ProgressEntry,
  PuzzleRecord,
} from './types';

export function getRow(idx: number): number {
  return Math.floor(idx / 9);
}

export function getCol(idx: number): number {
  return idx % 9;
}

export function getBox(idx: number): number {
  return Math.floor(getRow(idx) / 3) * 3 + Math.floor(getCol(idx) / 3);
}

export function arePeers(a: number, b: number): boolean {
  if (a === b) return false;
  return getRow(a) === getRow(b) || getCol(a) === getCol(b) || getBox(a) === getBox(b);
}

export function getPeerIndices(idx: number): number[] {
  const r = getRow(idx);
  const c = getCol(idx);
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  const peers = new Set<number>();

  for (let i = 0; i < 9; i++) {
    peers.add(r * 9 + i);
    peers.add(i * 9 + c);
    peers.add((br + Math.floor(i / 3)) * 9 + (bc + (i % 3)));
  }
  peers.delete(idx);
  return Array.from(peers);
}

export function getConflictCells(board: number[]): Set<number> {
  const conflicts = new Set<number>();
  for (let i = 0; i < 81; i++) {
    const val = board[i];
    if (val === 0) continue;
    const peers = getPeerIndices(i);
    for (const p of peers) {
      if (board[p] === val) {
        conflicts.add(i);
        conflicts.add(p);
      }
    }
  }
  return conflicts;
}

export function validateKillerCages(
  board: number[],
  cages?: KillerCage[]
): Map<number, CageValidationStatus> {
  const result = new Map<number, CageValidationStatus>();
  if (!cages || cages.length === 0) return result;

  for (const cage of cages) {
    let currentSum = 0;
    let filledCount = 0;
    const seen = new Map<number, number[]>();

    for (const idx of cage.cells) {
      const val = board[idx];
      if (val !== 0) {
        filledCount++;
        currentSum += val;
        const list = seen.get(val) ?? [];
        list.push(idx);
        seen.set(val, list);
      }
    }

    const duplicateCells: number[] = [];
    for (const [, indices] of seen) {
      if (indices.length > 1) {
        duplicateCells.push(...indices);
      }
    }

    const hasDuplicate = duplicateCells.length > 0;
    const totalCount = cage.cells.length;
    const isOverflow = currentSum > cage.sum;
    const isMismatch = filledCount === totalCount && currentSum !== cage.sum;
    const isCompleteValid =
      filledCount === totalCount && currentSum === cage.sum && !hasDuplicate;
    const isError = hasDuplicate || isOverflow || isMismatch;

    result.set(cage.id, {
      cageId: cage.id,
      sum: cage.sum,
      currentSum,
      filledCount,
      totalCount,
      remainingSum: cage.sum - currentSum,
      hasDuplicate,
      isOverflow,
      isMismatch,
      isCompleteValid,
      isError,
      duplicateCells,
    });
  }

  return result;
}

export function buildCellToCageMap(cages?: KillerCage[]): Map<number, KillerCage> {
  const map = new Map<number, KillerCage>();
  if (!cages) return map;
  for (const cage of cages) {
    for (const idx of cage.cells) {
      map.set(idx, cage);
    }
  }
  return map;
}

export function autoClearPeerNotes(
  notes: number[][],
  cellIndex: number,
  digit: number
): number[][] {
  const peerSet = new Set(getPeerIndices(cellIndex));
  return notes.map((cellNotes, idx) => {
    if (idx === cellIndex) return [];
    if (!peerSet.has(idx) || cellNotes.length === 0) return cellNotes;
    return cellNotes.filter((n) => n !== digit);
  });
}

export function getRemainingDigitCounts(board: number[]): Record<number, number> {
  const counts: Record<number, number> = {
    1: 9,
    2: 9,
    3: 9,
    4: 9,
    5: 9,
    6: 9,
    7: 9,
    8: 9,
    9: 9,
  };
  for (const v of board) {
    if (v >= 1 && v <= 9) {
      counts[v] = Math.max(0, counts[v] - 1);
    }
  }
  return counts;
}

export function isBoardCompleteAndValid(board: number[], solution: number[]): boolean {
  if (board.length !== 81 || solution.length !== 81) return false;
  for (let i = 0; i < 81; i++) {
    if (board[i] === 0 || board[i] !== solution[i]) return false;
  }
  return true;
}

function getValidCandidatesForCell(board: number[], idx: number): number[] {
  if (board[idx] !== 0) return [];
  const used = new Set<number>();
  for (const p of getPeerIndices(idx)) {
    if (board[p] !== 0) used.add(board[p]);
  }
  const cands: number[] = [];
  for (let d = 1; d <= 9; d++) {
    if (!used.has(d)) cands.push(d);
  }
  return cands;
}

function coordLabel(idx: number): string {
  return `第 ${getRow(idx) + 1} 行第 ${getCol(idx) + 1} 列`;
}

export function computeSmartHint(
  puzzle: PuzzleRecord,
  board: number[],
  selectedCell: number | null
): HintResult | null {
  // 1. Check wrong user-filled digits first
  for (let i = 0; i < 81; i++) {
    if (puzzle.puzzle[i] === 0 && board[i] !== 0 && board[i] !== puzzle.solution[i]) {
      return {
        cellIndex: i,
        value: puzzle.solution[i],
        type: 'fix_wrong',
        title: '修正冲突填数',
        reason: `${coordLabel(i)} 当前填入的 ${board[i]} 与正解不符，建议改为 ${puzzle.solution[i]}。`,
        relatedCells: getPeerIndices(i).filter((p) => board[p] === board[i]),
      };
    }
  }

  // 2. Killer Sudoku: cage with exactly 1 empty cell
  if (puzzle.mode === 'killer' && puzzle.cages) {
    for (const cage of puzzle.cages) {
      const empties = cage.cells.filter((idx) => board[idx] === 0);
      if (empties.length === 1) {
        const target = empties[0];
        const filledSum = cage.cells
          .filter((idx) => idx !== target)
          .reduce((acc, idx) => acc + board[idx], 0);
        const answer = cage.sum - filledSum;
        if (answer === puzzle.solution[target]) {
          return {
            cellIndex: target,
            value: answer,
            type: 'killer_single',
            title: '笼子求和定值',
            reason: `目标和为 ${cage.sum} 的笼子仅剩 ${coordLabel(target)} 未填，扣除已填之和 ${filledSum} 后必为 ${answer}。`,
            relatedCells: cage.cells.filter((idx) => idx !== target),
          };
        }
      }
    }
  }

  // 3. Naked single
  for (let i = 0; i < 81; i++) {
    if (board[i] !== 0) continue;
    const cands = getValidCandidatesForCell(board, i);
    if (cands.length === 1 && cands[0] === puzzle.solution[i]) {
      return {
        cellIndex: i,
        value: cands[0],
        type: 'naked_single',
        title: '唯余法定位',
        reason: `受同行、同列与同宫已填数字排除，${coordLabel(i)} 仅剩唯一候选数 ${cands[0]}。`,
        relatedCells: getPeerIndices(i).filter((p) => board[p] !== 0),
      };
    }
  }

  // 4. Hidden single in row, column, or 3x3 box
  for (let r = 0; r < 9; r++) {
    const unit = Array.from({ length: 9 }, (_, c) => r * 9 + c);
    for (let d = 1; d <= 9; d++) {
      if (unit.some((i) => board[i] === d)) continue;
      const spots = unit.filter((i) => getValidCandidatesForCell(board, i).includes(d));
      if (spots.length === 1 && puzzle.solution[spots[0]] === d) {
        return {
          cellIndex: spots[0],
          value: d,
          type: 'hidden_single',
          title: '行内唯一占位',
          reason: `第 ${r + 1} 行中，只有 ${coordLabel(spots[0])} 可以合法填入数字 ${d}。`,
          relatedCells: unit.filter((i) => i !== spots[0]),
        };
      }
    }
  }

  for (let c = 0; c < 9; c++) {
    const unit = Array.from({ length: 9 }, (_, r) => r * 9 + c);
    for (let d = 1; d <= 9; d++) {
      if (unit.some((i) => board[i] === d)) continue;
      const spots = unit.filter((i) => getValidCandidatesForCell(board, i).includes(d));
      if (spots.length === 1 && puzzle.solution[spots[0]] === d) {
        return {
          cellIndex: spots[0],
          value: d,
          type: 'hidden_single',
          title: '列内唯一占位',
          reason: `第 ${c + 1} 列中，只有 ${coordLabel(spots[0])} 可以合法填入数字 ${d}。`,
          relatedCells: unit.filter((i) => i !== spots[0]),
        };
      }
    }
  }

  for (let b = 0; b < 9; b++) {
    const br = Math.floor(b / 3) * 3;
    const bc = (b % 3) * 3;
    const unit = Array.from({ length: 9 }, (_, i) => (br + Math.floor(i / 3)) * 9 + (bc + (i % 3)));
    for (let d = 1; d <= 9; d++) {
      if (unit.some((i) => board[i] === d)) continue;
      const spots = unit.filter((i) => getValidCandidatesForCell(board, i).includes(d));
      if (spots.length === 1 && puzzle.solution[spots[0]] === d) {
        return {
          cellIndex: spots[0],
          value: d,
          type: 'hidden_single',
          title: '宫内唯一占位',
          reason: `第 ${b + 1} 宫中，只有 ${coordLabel(spots[0])} 可以合法填入数字 ${d}。`,
          relatedCells: unit.filter((i) => i !== spots[0]),
        };
      }
    }
  }

  // 5. Fallback reveal: prefer selected empty cell, else first empty cell
  let fallback =
    selectedCell !== null && board[selectedCell] === 0
      ? selectedCell
      : board.findIndex((v) => v === 0);

  if (fallback === -1) return null;

  return {
    cellIndex: fallback,
    value: puzzle.solution[fallback],
    type: 'reveal',
    title: '关键格提示',
    reason: `当前盘面需结合多步候选推理，已为您揭晓 ${coordLabel(fallback)} 的正解 ${puzzle.solution[fallback]}。`,
    relatedCells: [],
  };
}

// Date helpers (local timezone YYYY-MM-DD)
export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return formatDateKey(new Date());
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function calculateDailyStreaks(
  progressMap: Record<string, ProgressEntry>,
  todayKey: string
): { currentStreak: number; bestStreak: number; totalCompletedDaily: number } {
  const completedDates = new Set<string>();
  for (const entry of Object.values(progressMap)) {
    if (entry.mode === 'daily' && entry.status === 'completed' && entry.date) {
      completedDates.add(entry.date);
    }
  }

  const totalCompletedDaily = completedDates.size;
  if (totalCompletedDaily === 0) {
    return { currentStreak: 0, bestStreak: 0, totalCompletedDaily: 0 };
  }

  // Current streak: start from today if completed, else yesterday
  let currentStreak = 0;
  const cursor = parseDateKey(todayKey);
  if (!completedDates.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (completedDates.has(formatDateKey(cursor))) {
    currentStreak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Best streak
  const sorted = Array.from(completedDates).sort();
  let bestStreak = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = parseDateKey(sorted[i - 1]);
    prev.setDate(prev.getDate() + 1);
    if (formatDateKey(prev) === sorted[i]) {
      run++;
      if (run > bestStreak) bestStreak = run;
    } else {
      run = 1;
    }
  }

  return { currentStreak, bestStreak, totalCompletedDaily };
}

export function isReminderDue(
  enabled: boolean,
  timeStr: string,
  todayCompleted: boolean,
  now: Date = new Date()
): boolean {
  if (!enabled || todayCompleted) return false;
  const [hStr, mStr] = timeStr.split(':');
  const targetH = Number(hStr);
  const targetM = Number(mStr);
  if (Number.isNaN(targetH) || Number.isNaN(targetM)) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = targetH * 60 + targetM;
  return nowMinutes >= targetMinutes;
}
