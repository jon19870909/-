import type { Difficulty, GameMode, KillerCage, PuzzleRecord } from './types';

// Mulberry32 deterministic PRNG
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

// Generates a valid, randomized 9x9 solved Sudoku grid in O(1) time via band/stack permutations
// preserving all Sudoku constraints (every row, col, 3x3 box contains 1..9 exactly once).
export function generateSolvedGrid(rng: () => number): number[] {
  const basePattern = (r: number, c: number) => (r * 3 + Math.floor(r / 3) + c) % 9;
  const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);

  const rowGroups = shuffle([0, 1, 2], rng);
  const rows: number[] = [];
  for (const g of rowGroups) {
    const inner = shuffle([0, 1, 2], rng);
    for (const r of inner) rows.push(g * 3 + r);
  }

  const colGroups = shuffle([0, 1, 2], rng);
  const cols: number[] = [];
  for (const g of colGroups) {
    const inner = shuffle([0, 1, 2], rng);
    for (const c of inner) cols.push(g * 3 + c);
  }

  const transpose = rng() < 0.5;
  const grid = new Array<number>(81);
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const rr = transpose ? cols[c] : rows[r];
      const cc = transpose ? rows[r] : cols[c];
      grid[r * 9 + c] = digits[basePattern(rr, cc)];
    }
  }
  return grid;
}

export function isValidGrid(grid: number[]): boolean {
  if (grid.length !== 81) return false;
  for (let i = 0; i < 9; i++) {
    const rowSet = new Set<number>();
    const colSet = new Set<number>();
    const boxSet = new Set<number>();
    const br = Math.floor(i / 3) * 3;
    const bc = (i % 3) * 3;
    for (let j = 0; j < 9; j++) {
      const rv = grid[i * 9 + j];
      const cv = grid[j * 9 + i];
      const bv = grid[(br + Math.floor(j / 3)) * 9 + (bc + (j % 3))];
      if (rv < 1 || rv > 9 || cv < 1 || cv > 9 || bv < 1 || bv > 9) return false;
      if (rowSet.has(rv) || colSet.has(cv) || boxSet.has(bv)) return false;
      rowSet.add(rv);
      colSet.add(cv);
      boxSet.add(bv);
    }
  }
  return true;
}

// Fast bitmask solver counting solutions up to `limit` (used to preserve unique solvability)
export function countSolutions(puzzle: number[], limit = 2, maxSteps = 20000): number {
  const rowMask = new Int32Array(9);
  const colMask = new Int32Array(9);
  const boxMask = new Int32Array(9);
  const empties: number[] = [];

  for (let idx = 0; idx < 81; idx++) {
    const v = puzzle[idx];
    if (v === 0) {
      empties.push(idx);
    } else {
      const r = Math.floor(idx / 9);
      const c = idx % 9;
      const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
      const bit = 1 << v;
      if ((rowMask[r] & bit) || (colMask[c] & bit) || (boxMask[b] & bit)) {
        return 0;
      }
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
    }
  }

  let solutions = 0;
  let steps = 0;

  function dfs(filled: number): void {
    if (solutions >= limit || steps >= maxSteps) return;
    steps++;
    if (filled === empties.length) {
      solutions++;
      return;
    }

    // MRV heuristic: choose empty cell with fewest valid candidates
    let bestPos = -1;
    let bestCandidates = 0;
    let bestCount = 10;

    for (let i = filled; i < empties.length; i++) {
      const idx = empties[i];
      const r = Math.floor(idx / 9);
      const c = idx % 9;
      const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
      const used = rowMask[r] | colMask[c] | boxMask[b];
      const avail = 0x3fe & ~used;
      let cnt = 0;
      let tmp = avail;
      while (tmp) {
        tmp &= tmp - 1;
        cnt++;
      }
      if (cnt === 0) return;
      if (cnt < bestCount) {
        bestCount = cnt;
        bestPos = i;
        bestCandidates = avail;
        if (cnt === 1) break;
      }
    }

    const idx = empties[bestPos];
    empties[bestPos] = empties[filled];
    empties[filled] = idx;

    const r = Math.floor(idx / 9);
    const c = idx % 9;
    const b = Math.floor(r / 3) * 3 + Math.floor(c / 3);

    for (let d = 1; d <= 9; d++) {
      const bit = 1 << d;
      if ((bestCandidates & bit) === 0) continue;
      rowMask[r] |= bit;
      colMask[c] |= bit;
      boxMask[b] |= bit;
      dfs(filled + 1);
      rowMask[r] ^= bit;
      colMask[c] ^= bit;
      boxMask[b] ^= bit;
      if (solutions >= limit || steps >= maxSteps) break;
    }

    empties[filled] = empties[bestPos];
    empties[bestPos] = idx;
  }

  dfs(0);
  return solutions;
}

const CLASSIC_TARGET_CLUES: Record<Difficulty, [number, number]> = {
  easy: [40, 44],
  medium: [33, 37],
  hard: [28, 32],
  expert: [23, 27],
};

const KILLER_TARGET_CLUES: Record<Difficulty, [number, number]> = {
  easy: [26, 30],
  medium: [12, 16],
  hard: [4, 7],
  expert: [0, 2],
};

const KILLER_CAGE_SIZES: Record<Difficulty, number[]> = {
  easy: [2, 2, 2, 3, 3],
  medium: [2, 2, 3, 3, 4],
  hard: [2, 3, 3, 4, 4],
  expert: [2, 3, 4, 4, 5],
};

function carveClassicPuzzle(
  solution: number[],
  difficulty: Difficulty,
  rng: () => number
): number[] {
  const puzzle = solution.slice();
  const [minClues, maxClues] = CLASSIC_TARGET_CLUES[difficulty];
  const targetClues = minClues + Math.floor(rng() * (maxClues - minClues + 1));
  let currentClues = 81;

  // Build symmetric cell pairs so classic boards look balanced and editorial
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < 40; i++) {
    pairs.push([i, 80 - i]);
  }
  const orderedPairs = shuffle(pairs, rng);
  // Center cell can be removed independently
  const centerIdx = 40;

  if (rng() < 0.6 && currentClues - 1 >= targetClues) {
    const saved = puzzle[centerIdx];
    puzzle[centerIdx] = 0;
    if (countSolutions(puzzle, 2, 10000) === 1) {
      currentClues -= 1;
    } else {
      puzzle[centerIdx] = saved;
    }
  }

  for (const [a, b] of orderedPairs) {
    if (currentClues <= targetClues) break;
    const savedA = puzzle[a];
    const savedB = puzzle[b];
    puzzle[a] = 0;
    puzzle[b] = 0;

    if (countSolutions(puzzle, 2, 9000) === 1) {
      currentClues -= 2;
    } else {
      // Try removing just one side if pair breaks uniqueness
      puzzle[b] = savedB;
      if (currentClues > targetClues && countSolutions(puzzle, 2, 9000) === 1) {
        currentClues -= 1;
      } else {
        puzzle[a] = savedA;
      }
    }
  }

  // Final single-cell pass if still above targetClues + 2 for hard/expert
  if (currentClues > maxClues) {
    const remaining = shuffle(
      puzzle.map((v, i) => (v !== 0 ? i : -1)).filter((i) => i >= 0),
      rng
    );
    for (const idx of remaining) {
      if (currentClues <= targetClues) break;
      const saved = puzzle[idx];
      puzzle[idx] = 0;
      if (countSolutions(puzzle, 2, 9000) === 1) {
        currentClues -= 1;
      } else {
        puzzle[idx] = saved;
      }
    }
  }

  return puzzle;
}

function getOrthogonalNeighbors(idx: number): number[] {
  const r = Math.floor(idx / 9);
  const c = idx % 9;
  const out: number[] = [];
  if (r > 0) out.push((r - 1) * 9 + c);
  if (r < 8) out.push((r + 1) * 9 + c);
  if (c > 0) out.push(r * 9 + (c - 1));
  if (c < 8) out.push(r * 9 + (c + 1));
  return out;
}

// Partitions all 81 cells into orthogonally connected cages of unique solution digits
export function generateKillerCages(
  solution: number[],
  difficulty: Difficulty,
  rng: () => number
): KillerCage[] {
  const assigned = new Int32Array(81).fill(-1);
  const cages: KillerCage[] = [];
  const sizePool = KILLER_CAGE_SIZES[difficulty];
  const cellOrder = shuffle(
    Array.from({ length: 81 }, (_, i) => i),
    rng
  );

  for (const start of cellOrder) {
    if (assigned[start] !== -1) continue;

    const cageId = cages.length;
    const targetSize = sizePool[Math.floor(rng() * sizePool.length)];
    const cells = [start];
    const usedDigits = new Set<number>([solution[start]]);
    assigned[start] = cageId;

    while (cells.length < targetSize) {
      const frontier = new Set<number>();
      for (const cell of cells) {
        for (const nb of getOrthogonalNeighbors(cell)) {
          if (assigned[nb] === -1 && !usedDigits.has(solution[nb])) {
            frontier.add(nb);
          }
        }
      }
      if (frontier.size === 0) break;
      const options = Array.from(frontier);
      const next = options[Math.floor(rng() * options.length)];
      assigned[next] = cageId;
      usedDigits.add(solution[next]);
      cells.push(next);
    }

    const sortedCells = cells.sort((a, b) => a - b);
    const sum = sortedCells.reduce((acc, idx) => acc + solution[idx], 0);
    cages.push({ id: cageId, cells: sortedCells, sum });
  }

  // Merge isolated 1-cell cages into a valid adjacent cage whenever possible (max 5 cells, unique digits)
  const cageById = new Map<number, KillerCage>();
  for (const c of cages) cageById.set(c.id, c);

  for (const cage of cages) {
    if (cage.cells.length !== 1) continue;
    const cell = cage.cells[0];
    const cellVal = solution[cell];
    const neighbors = shuffle(getOrthogonalNeighbors(cell), rng);
    for (const nb of neighbors) {
      const nbCageId = assigned[nb];
      if (nbCageId === cage.id) continue;
      const nbCage = cageById.get(nbCageId);
      if (!nbCage || nbCage.cells.length >= 5) continue;
      const hasDup = nbCage.cells.some((idx) => solution[idx] === cellVal);
      if (hasDup) continue;
      // Merge single cell into neighbor cage
      nbCage.cells = [...nbCage.cells, cell].sort((a, b) => a - b);
      nbCage.sum += cellVal;
      assigned[cell] = nbCageId;
      cage.cells = [];
      break;
    }
  }

  const finalCages = cages
    .filter((c) => c.cells.length > 0)
    .map((c, idx) => ({
      id: idx,
      cells: c.cells,
      sum: c.sum,
    }));

  return finalCages;
}

export function getDailyDifficulty(dateStr: string): Difficulty {
  const parts = dateStr.split('-').map(Number);
  const dt = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
  const day = dt.getDay(); // 0 Sun .. 6 Sat
  if (day === 1 || day === 2) return 'easy';
  if (day === 3 || day === 4) return 'medium';
  if (day === 5) return 'hard';
  if (day === 6) return 'expert';
  return 'medium';
}

export function generatePuzzle(params: {
  mode: GameMode;
  difficulty: Difficulty;
  index?: number;
  date?: string;
  seedOffset?: number;
  bankVersion?: string;
}): PuzzleRecord {
  const {
    mode,
    difficulty,
    index = 1,
    date,
    seedOffset = 0,
    bankVersion = '2026.12.1',
  } = params;

  const id =
    mode === 'daily'
      ? `daily:${date}`
      : `${mode}:${difficulty}:${index}`;

  const seed = hashString(`inkpaper:${seedOffset}:${id}`);
  const rng = createRng(seed);
  const solution = generateSolvedGrid(rng);

  if (mode === 'killer') {
    const cages = generateKillerCages(solution, difficulty, rng);
    const [minClues, maxClues] = KILLER_TARGET_CLUES[difficulty];
    const cluesTarget = minClues + Math.floor(rng() * (maxClues - minClues + 1));
    const puzzle = new Array<number>(81).fill(0);
    if (cluesTarget > 0) {
      const picked = shuffle(
        Array.from({ length: 81 }, (_, i) => i),
        rng
      ).slice(0, cluesTarget);
      for (const idx of picked) {
        puzzle[idx] = solution[idx];
      }
    }
    return {
      id,
      mode,
      difficulty,
      index,
      puzzle,
      solution,
      cages,
      bankVersion,
      cluesCount: cluesTarget,
    };
  }

  const puzzle = carveClassicPuzzle(solution, difficulty, rng);
  const cluesCount = puzzle.reduce((acc, v) => acc + (v !== 0 ? 1 : 0), 0);

  return {
    id,
    mode,
    difficulty,
    index,
    date: mode === 'daily' ? date : undefined,
    puzzle,
    solution,
    bankVersion,
    cluesCount,
  };
}
