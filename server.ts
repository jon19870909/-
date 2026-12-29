import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { generatePuzzle, getDailyDifficulty } from './src/shared/sudokuEngine';
import {
  PUZZLES_PER_DIFFICULTY,
  type BankManifest,
  type Difficulty,
  type GameMode,
  type PuzzleRecord,
} from './src/shared/types';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const MANIFEST_PATH = path.join(DATA_DIR, 'bank-manifest.json');

const VALID_DIFFICULTIES = new Set<Difficulty>(['easy', 'medium', 'hard', 'expert']);
const VALID_MODES = new Set<GameMode>(['classic', 'killer']);

const RELEASE_NOTES_POOL = [
  '已校准四档经典题库与杀手笼子分布，每日挑战与进阶题库同步就绪。',
  '已更新冬季题库批次：优化困难与专家档的对称开局与笼子组合平衡。',
  '已同步新一期题库种子：新增更丰富的杀手数独 3–5 格连通笼子变化。',
  '已刷新全库编排：增强每日一练周度难度曲线与经典题库多样性。',
];

function createDefaultManifest(): BankManifest {
  const nowIso = new Date().toISOString();
  return {
    version: '2026.12.1',
    seedOffset: 0,
    updatedAt: nowIso,
    releaseNotes: RELEASE_NOTES_POOL[0],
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
    availableUpdate: {
      version: '2026.12.2',
      releaseNotes: RELEASE_NOTES_POOL[1],
    },
  };
}

function loadManifest(): BankManifest {
  try {
    if (fs.existsSync(MANIFEST_PATH)) {
      const raw = fs.readFileSync(MANIFEST_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as BankManifest;
      if (parsed && parsed.version && parsed.counts) {
        return parsed;
      }
    }
  } catch {
    // fall back to default manifest
  }
  return createDefaultManifest();
}

function saveManifest(manifest: BankManifest): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist bank manifest:', err);
  }
}

function bumpVersion(version: string): string {
  const parts = version.split('.').map((n) => Number(n));
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
  }
  return '2026.12.2';
}

let manifest = loadManifest();
const puzzleCache = new Map<string, PuzzleRecord>();
const MAX_CACHE_ENTRIES = 300;

function getCachedOrGenerate(params: {
  mode: GameMode;
  difficulty: Difficulty;
  index?: number;
  date?: string;
}): PuzzleRecord {
  const key =
    params.mode === 'daily'
      ? `${manifest.seedOffset}:daily:${params.date}`
      : `${manifest.seedOffset}:${params.mode}:${params.difficulty}:${params.index}`;

  const cached = puzzleCache.get(key);
  if (cached) return cached;

  const record = generatePuzzle({
    ...params,
    seedOffset: manifest.seedOffset,
    bankVersion: manifest.version,
  });

  if (puzzleCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = puzzleCache.keys().next().value;
    if (oldestKey) puzzleCache.delete(oldestKey);
  }
  puzzleCache.set(key, record);
  return record;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/bank/status', (_req, res) => {
    res.json({
      manifest,
      serverTime: new Date().toISOString(),
    });
  });

  app.post('/api/bank/update', (req, res) => {
    const force = Boolean(req.body?.force);
    const clientVersion = typeof req.body?.clientVersion === 'string' ? req.body.clientVersion : '';

    // Apply pending update if available, or generate a new revision when forced from UI
    if (manifest.availableUpdate || force) {
      const nextSeed = manifest.seedOffset + 1;
      const nextVersion = manifest.availableUpdate
        ? manifest.availableUpdate.version
        : bumpVersion(manifest.version);
      const nextNotes = manifest.availableUpdate
        ? manifest.availableUpdate.releaseNotes
        : RELEASE_NOTES_POOL[nextSeed % RELEASE_NOTES_POOL.length];

      manifest = {
        ...manifest,
        version: nextVersion,
        seedOffset: nextSeed,
        updatedAt: new Date().toISOString(),
        releaseNotes: nextNotes,
        availableUpdate: null,
      };
      puzzleCache.clear();
      saveManifest(manifest);

      res.json({
        updated: true,
        message: `题库已同步至最新版本 ${manifest.version}`,
        manifest,
      });
      return;
    }

    if (clientVersion && clientVersion !== manifest.version) {
      res.json({
        updated: true,
        message: `已拉取服务端最新题库 ${manifest.version}`,
        manifest,
      });
      return;
    }

    res.json({
      updated: false,
      message: `当前题库 ${manifest.version} 已是最新版本`,
      manifest,
    });
  });

  app.get('/api/puzzles/daily', (req, res) => {
    const rawDate = typeof req.query.date === 'string' ? req.query.date : '';
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    const today = new Date();
    const fallbackDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const dateStr = dateRegex.test(rawDate) ? rawDate : fallbackDate;

    const difficulty = getDailyDifficulty(dateStr);
    const puzzle = getCachedOrGenerate({
      mode: 'daily',
      difficulty,
      date: dateStr,
    });

    res.json({
      puzzle,
      manifestVersion: manifest.version,
    });
  });

  app.get('/api/puzzles/:mode/:difficulty/:index', (req, res) => {
    const mode = req.params.mode as GameMode;
    const difficulty = req.params.difficulty as Difficulty;
    const index = Number(req.params.index);

    if (!VALID_MODES.has(mode)) {
      res.status(400).json({ error: 'Invalid mode' });
      return;
    }
    if (!VALID_DIFFICULTIES.has(difficulty)) {
      res.status(400).json({ error: 'Invalid difficulty' });
      return;
    }
    if (!Number.isInteger(index) || index < 1 || index > PUZZLES_PER_DIFFICULTY) {
      res.status(400).json({ error: `Index must be between 1 and ${PUZZLES_PER_DIFFICULTY}` });
      return;
    }

    const puzzle = getCachedOrGenerate({ mode, difficulty, index });
    res.json({
      puzzle,
      manifestVersion: manifest.version,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ink & Paper Sudoku server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
