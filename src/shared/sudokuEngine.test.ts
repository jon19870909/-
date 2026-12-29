import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countSolutions,
  generatePuzzle,
  isValidGrid,
} from './sudokuEngine';
import {
  autoClearPeerNotes,
  calculateDailyStreaks,
  computeSmartHint,
  getConflictCells,
  getRemainingDigitCounts,
  isBoardCompleteAndValid,
  isReminderDue,
  validateKillerCages,
} from './sudokuRules';
import type { Difficulty, ProgressEntry } from './types';

test('classic puzzles are deterministic, valid, and uniquely solvable', () => {
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard', 'expert'];
  for (const difficulty of difficulties) {
    const p1 = generatePuzzle({ mode: 'classic', difficulty, index: 12, seedOffset: 0 });
    const p2 = generatePuzzle({ mode: 'classic', difficulty, index: 12, seedOffset: 0 });
    const p3 = generatePuzzle({ mode: 'classic', difficulty, index: 13, seedOffset: 0 });

    assert.deepEqual(p1.puzzle, p2.puzzle);
    assert.deepEqual(p1.solution, p2.solution);
    assert.notDeepEqual(p1.solution, p3.solution);
    assert.equal(isValidGrid(p1.solution), true);
    assert.equal(countSolutions(p1.puzzle, 2), 1);

    for (let i = 0; i < 81; i++) {
      if (p1.puzzle[i] !== 0) {
        assert.equal(p1.puzzle[i], p1.solution[i]);
      }
    }
  }
});

test('killer puzzles partition all 81 cells into contiguous unique-digit cages with exact sums', () => {
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard', 'expert'];
  for (const difficulty of difficulties) {
    const p = generatePuzzle({ mode: 'killer', difficulty, index: 42, seedOffset: 0 });
    assert.equal(isValidGrid(p.solution), true);
    assert.ok(p.cages && p.cages.length > 0);

    const seen = new Set<number>();
    for (const cage of p.cages!) {
      assert.ok(cage.cells.length >= 1 && cage.cells.length <= 5);
      const digitSet = new Set<number>();
      let sum = 0;
      for (const idx of cage.cells) {
        assert.equal(seen.has(idx), false);
        seen.add(idx);
        const val = p.solution[idx];
        assert.equal(digitSet.has(val), false);
        digitSet.add(val);
        sum += val;
      }
      assert.equal(sum, cage.sum);

      // Check orthogonal contiguity via BFS
      if (cage.cells.length > 1) {
        const memberSet = new Set(cage.cells);
        const visited = new Set<number>([cage.cells[0]]);
        const queue = [cage.cells[0]];
        while (queue.length > 0) {
          const cur = queue.shift()!;
          const r = Math.floor(cur / 9);
          const c = cur % 9;
          const neighbors = [
            r > 0 ? (r - 1) * 9 + c : -1,
            r < 8 ? (r + 1) * 9 + c : -1,
            c > 0 ? r * 9 + (c - 1) : -1,
            c < 8 ? r * 9 + (c + 1) : -1,
          ];
          for (const nb of neighbors) {
            if (nb >= 0 && memberSet.has(nb) && !visited.has(nb)) {
              visited.add(nb);
              queue.push(nb);
            }
          }
        }
        assert.equal(visited.size, cage.cells.length);
      }
    }
    assert.equal(seen.size, 81);
  }
});

test('conflict detection and killer cage validation catch duplicates, overflow, and mismatch', () => {
  const p = generatePuzzle({ mode: 'killer', difficulty: 'easy', index: 5 });
  const multiCage = p.cages!.find((c) => c.cells.length >= 2)!;
  const board = new Array<number>(81).fill(0);

  // Duplicate digit inside cage
  board[multiCage.cells[0]] = 5;
  board[multiCage.cells[1]] = 5;
  const dupStatus = validateKillerCages(board, p.cages).get(multiCage.id)!;
  assert.equal(dupStatus.hasDuplicate, true);
  assert.equal(dupStatus.isError, true);

  // Classic conflict detection catches duplicates in same row
  const rowBoard = new Array<number>(81).fill(0);
  rowBoard[0] = 7;
  rowBoard[4] = 7;
  const conflicts = getConflictCells(rowBoard);
  assert.equal(conflicts.has(0), true);
  assert.equal(conflicts.has(4), true);

  // Overflow check
  const overflowBoard = new Array<number>(81).fill(0);
  for (let i = 0; i < multiCage.cells.length; i++) {
    overflowBoard[multiCage.cells[i]] = 9 - i;
  }
  if (multiCage.sum < overflowBoard.reduce((a, b) => a + b, 0)) {
    const ov = validateKillerCages(overflowBoard, p.cages).get(multiCage.id)!;
    assert.equal(ov.isOverflow, true);
    assert.equal(ov.isError, true);
  }

  // Exact full valid check
  const validStatus = validateKillerCages(p.solution, p.cages);
  for (const [, st] of validStatus) {
    assert.equal(st.isCompleteValid, true);
    assert.equal(st.isError, false);
  }
  assert.equal(isBoardCompleteAndValid(p.solution, p.solution), true);
});

test('autoClearPeerNotes removes digit from peers and keeps target empty', () => {
  const notes = Array.from({ length: 81 }, () => [1, 2, 3, 4]);
  const updated = autoClearPeerNotes(notes, 0, 3);
  assert.deepEqual(updated[0], []);
  assert.equal(updated[1].includes(3), false); // same row
  assert.equal(updated[9].includes(3), false); // same col
  assert.equal(updated[10].includes(3), false); // same box
  assert.equal(updated[80].includes(3), true); // unrelated cell
});

test('smart hint prioritizes wrong entries and killer 1-cell cages', () => {
  const killer = generatePuzzle({ mode: 'killer', difficulty: 'easy', index: 7 });
  const wrongBoard = killer.solution.slice();
  const wrongIdx = killer.puzzle.findIndex((v) => v === 0);
  wrongBoard[wrongIdx] = (killer.solution[wrongIdx] % 9) + 1;
  const fixHint = computeSmartHint(killer, wrongBoard, null);
  assert.ok(fixHint);
  assert.equal(fixHint!.type, 'fix_wrong');
  assert.equal(fixHint!.cellIndex, wrongIdx);
  assert.equal(fixHint!.value, killer.solution[wrongIdx]);

  const multiCage = killer.cages!.find((c) => c.cells.length >= 2)!;
  const oneLeftBoard = killer.solution.slice();
  const missingIdx = multiCage.cells[0];
  oneLeftBoard[missingIdx] = 0;
  const cageHint = computeSmartHint(killer, oneLeftBoard, null);
  assert.ok(cageHint);
  assert.equal(cageHint!.type, 'killer_single');
  assert.equal(cageHint!.cellIndex, missingIdx);
  assert.equal(cageHint!.value, killer.solution[missingIdx]);

  const remaining = getRemainingDigitCounts(oneLeftBoard);
  assert.equal(remaining[killer.solution[missingIdx]], 1);
});

test('daily streaks and reminder due calculation work accurately', () => {
  const progress: Record<string, ProgressEntry> = {
    'daily:2026-12-26': { puzzleId: 'daily:2026-12-26', mode: 'daily', difficulty: 'easy', date: '2026-12-26', status: 'completed' },
    'daily:2026-12-27': { puzzleId: 'daily:2026-12-27', mode: 'daily', difficulty: 'medium', date: '2026-12-27', status: 'completed' },
    'daily:2026-12-28': { puzzleId: 'daily:2026-12-28', mode: 'daily', difficulty: 'easy', date: '2026-12-28', status: 'completed' },
    'daily:2026-12-20': { puzzleId: 'daily:2026-12-20', mode: 'daily', difficulty: 'easy', date: '2026-12-20', status: 'completed' },
  };
  const streaks = calculateDailyStreaks(progress, '2026-12-28');
  assert.equal(streaks.currentStreak, 3);
  assert.equal(streaks.bestStreak, 3);
  assert.equal(streaks.totalCompletedDaily, 4);

  const due = isReminderDue(true, '09:00', false, new Date(2026, 11, 28, 10, 30));
  const notDueYet = isReminderDue(true, '21:00', false, new Date(2026, 11, 28, 10, 30));
  const doneToday = isReminderDue(true, '09:00', true, new Date(2026, 11, 28, 10, 30));
  assert.equal(due, true);
  assert.equal(notDueYet, false);
  assert.equal(doneToday, false);
});
