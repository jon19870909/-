import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Search,
  Play,
} from 'lucide-react';
import {
  DIFFICULTIES,
  DIFFICULTY_DESCRIPTIONS,
  DIFFICULTY_LABELS,
  PUZZLES_PER_DIFFICULTY,
  type Difficulty,
  type ProgressEntry,
  type SavedGame,
} from '../shared/types';
import { formatDuration } from '../shared/sudokuRules';
import { ConfirmModal } from './ConfirmModal';

type FilterMode = 'all' | 'todo' | 'in_progress' | 'completed';

interface LevelHubViewProps {
  mode: 'classic' | 'killer';
  progressMap: Record<string, ProgressEntry>;
  savedGames: Record<string, SavedGame>;
  bankVersion: string;
  onStartPuzzle: (mode: 'classic' | 'killer', difficulty: Difficulty, index: number, restart?: boolean) => void;
  onResumeSaved: (puzzleId: string) => void;
}

const RANGES = [
  { label: '1–100', start: 1, end: 100 },
  { label: '101–200', start: 101, end: 200 },
  { label: '201–300', start: 201, end: 300 },
  { label: '301–400', start: 301, end: 400 },
  { label: '401–500', start: 401, end: 500 },
];

export const LevelHubView: React.FC<LevelHubViewProps> = ({
  mode,
  progressMap,
  savedGames,
  bankVersion,
  onStartPuzzle,
  onResumeSaved,
}) => {
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('easy');
  const [rangeIdx, setRangeIdx] = useState(0);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [jumpInput, setJumpInput] = useState('');
  const [jumpError, setJumpError] = useState('');
  const [showKillerRules, setShowKillerRules] = useState(false);
  const [choiceModalPuzzle, setChoiceModalPuzzle] = useState<{
    difficulty: Difficulty;
    index: number;
    puzzleId: string;
    isCompleted: boolean;
    elapsedSeconds?: number;
  } | null>(null);

  const isKiller = mode === 'killer';
  const pageTitle = isKiller ? '杀手数独' : '等级挑战';
  const pageDesc = isKiller
    ? '虚线笼子内数字不可重复，且总和须等于左上角标注值。'
    : '经典九宫格四档进阶，从入门热身到专家逻辑推演。';

  const difficultyStats = useMemo(() => {
    const out: Record<
      Difficulty,
      { completed: number; inProgress: number; latestResumeId: string | null; latestResumeIndex: number | null }
    > = {
      easy: { completed: 0, inProgress: 0, latestResumeId: null, latestResumeIndex: null },
      medium: { completed: 0, inProgress: 0, latestResumeId: null, latestResumeIndex: null },
      hard: { completed: 0, inProgress: 0, latestResumeId: null, latestResumeIndex: null },
      expert: { completed: 0, inProgress: 0, latestResumeId: null, latestResumeIndex: null },
    };

    const latestTimes: Record<Difficulty, string> = {
      easy: '',
      medium: '',
      hard: '',
      expert: '',
    };

    for (const d of DIFFICULTIES) {
      for (const entry of Object.values(progressMap)) {
        if (entry.mode === mode && entry.difficulty === d && entry.status === 'completed') {
          out[d].completed++;
        }
      }
      for (const save of Object.values(savedGames)) {
        if (
          save.puzzleSnapshot.mode === mode &&
          save.puzzleSnapshot.difficulty === d &&
          save.status !== 'completed'
        ) {
          out[d].inProgress++;
          if (save.updatedAt > latestTimes[d]) {
            latestTimes[d] = save.updatedAt;
            out[d].latestResumeId = save.puzzleId;
            out[d].latestResumeIndex = save.puzzleSnapshot.index ?? 1;
          }
        }
      }
    }

    return out;
  }, [mode, progressMap, savedGames]);

  const currentRange = RANGES[rangeIdx];
  const visibleIndices = useMemo(() => {
    const list: number[] = [];
    for (let i = currentRange.start; i <= currentRange.end; i++) {
      const id = `${mode}:${selectedDifficulty}:${i}`;
      const isCompleted = progressMap[id]?.status === 'completed';
      const isInProgress = !isCompleted && Boolean(savedGames[id] && savedGames[id].status !== 'completed');

      if (filter === 'completed' && !isCompleted) continue;
      if (filter === 'in_progress' && !isInProgress) continue;
      if (filter === 'todo' && (isCompleted || isInProgress)) continue;
      list.push(i);
    }
    return list;
  }, [currentRange, mode, selectedDifficulty, filter, progressMap, savedGames]);

  const handleOpenPuzzle = (difficulty: Difficulty, index: number) => {
    const puzzleId = `${mode}:${difficulty}:${index}`;
    const isCompleted = progressMap[puzzleId]?.status === 'completed';
    const save = savedGames[puzzleId];
    const isInProgress = !isCompleted && Boolean(save && save.status !== 'completed');

    if (isInProgress) {
      setChoiceModalPuzzle({
        difficulty,
        index,
        puzzleId,
        isCompleted: false,
        elapsedSeconds: save?.elapsedSeconds ?? 0,
      });
      return;
    }

    onStartPuzzle(mode, difficulty, index, false);
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(jumpInput.trim());
    if (!Number.isInteger(num) || num < 1 || num > PUZZLES_PER_DIFFICULTY) {
      setJumpError(`请输入 1 到 ${PUZZLES_PER_DIFFICULTY} 之间的题号`);
      return;
    }
    setJumpError('');
    const targetRangeIdx = Math.floor((num - 1) / 100);
    setRangeIdx(targetRangeIdx);
    setFilter('all');
    handleOpenPuzzle(selectedDifficulty, num);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 pt-5 md:pt-8 pb-24 md:pb-12 animate-settle">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-6">
        <div>
          <h1
            className="text-2xl md:text-3xl font-semibold tracking-tight font-display"
            style={{ color: 'var(--text-ink)' }}
          >
            {pageTitle}
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
            {pageDesc}
            <span className="mx-2" aria-hidden="true">·</span>
            题库版本 <span className="tabular-nums">{bankVersion}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            共 <span className="tabular-nums">2000</span> 题
          </p>
        </div>

        {isKiller && (
          <button
            type="button"
            onClick={() => setShowKillerRules((prev) => !prev)}
            aria-expanded={showKillerRules}
            className="self-start md:self-auto min-h-[38px] px-3.5 py-1.5 rounded-lg text-sm font-medium border flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-ink)',
            }}
          >
            规则说明
            {showKillerRules ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        )}
      </div>

      {isKiller && showKillerRules && (
        <div
          className="mb-6 p-4 md:p-5 rounded-2xl border grid grid-cols-1 md:grid-cols-3 gap-4 text-sm animate-settle"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div>
            <p className="font-semibold" style={{ color: 'var(--text-ink)' }}>1. 经典九宫约束</p>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              每一行、每一列以及每个 3×3 粗线宫内，均须填入不重复的 1–9 数字。
            </p>
          </div>
          <div>
            <p className="font-semibold" style={{ color: 'var(--text-ink)' }}>2. 虚线笼子求和</p>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              同一虚线框内所有格子的数字之和必须等于左上角标注的目标总和，且笼内数字不可重复。
            </p>
          </div>
          <div>
            <p className="font-semibold" style={{ color: 'var(--text-ink)' }}>3. 实时校验提醒</p>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              选中任意笼子后，辅助栏会实时显示已填之和、剩余差值；一旦超出目标或重复会立即警示。
            </p>
          </div>
        </div>
      )}

      {/* 4 Difficulty Selector Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-7">
        {DIFFICULTIES.map((diff) => {
          const stat = difficultyStats[diff];
          const active = selectedDifficulty === diff;
          const pct = Math.round((stat.completed / PUZZLES_PER_DIFFICULTY) * 100);

          return (
            <div
              key={diff}
              className="rounded-2xl p-4 md:p-5 border transition-all flex flex-col justify-between"
              style={{
                backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                boxShadow: active ? 'none' : 'var(--shadow-soft)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedDifficulty(diff);
                  setFilter('all');
                }}
                aria-pressed={active}
                className="text-left w-full cursor-pointer"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className="text-lg font-semibold font-display"
                    style={{ color: active ? 'var(--accent)' : 'var(--text-ink)' }}
                  >
                    {DIFFICULTY_LABELS[diff]}
                  </span>
                  <span
                    className="text-xs font-mono-num"
                    style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
                  >
                    {stat.completed} / {PUZZLES_PER_DIFFICULTY}
                  </span>
                </div>
                <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                  {DIFFICULTY_DESCRIPTIONS[diff]}
                </p>
                <div
                  className="mt-3.5 h-1.5 w-full rounded-full overflow-hidden"
                  style={{
                    backgroundColor: active
                      ? 'color-mix(in srgb, var(--accent) 18%, transparent)'
                      : 'var(--bg-subtle)',
                  }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: 'var(--accent)',
                    }}
                  />
                </div>
              </button>

              {stat.latestResumeId && (
                <button
                  type="button"
                  onClick={() => onResumeSaved(stat.latestResumeId!)}
                  className="mt-3 pt-2.5 border-t text-xs font-medium flex items-center justify-between cursor-pointer"
                  style={{
                    borderColor: active
                      ? 'color-mix(in srgb, var(--accent) 20%, transparent)'
                      : 'var(--border-hairline)',
                    color: 'var(--accent)',
                  }}
                >
                  <span className="flex items-center gap-1">
                    <Play className="w-3 h-3 fill-current" />
                    继续 #{String(stat.latestResumeIndex ?? 1).padStart(3, '0')}
                  </span>
                  <span className="tabular-nums">{stat.inProgress} 局进行中</span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* 500-Puzzle Browser */}
      <section
        aria-label={`${DIFFICULTY_LABELS[selectedDifficulty]} 题库列表`}
        className="rounded-2xl p-4 md:p-6 border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          boxShadow: 'var(--shadow-soft)',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
          <div className="flex flex-wrap items-center gap-2">
            <h2
              className="text-lg font-semibold font-display mr-2"
              style={{ color: 'var(--text-ink)' }}
            >
              {DIFFICULTY_LABELS[selectedDifficulty]}题库
            </h2>
            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
              role="group"
              aria-label="筛选题目状态"
            >
              {(
                [
                  { id: 'all', label: '全部' },
                  { id: 'todo', label: '未开始' },
                  { id: 'in_progress', label: '进行中' },
                  { id: 'completed', label: '已完成' },
                ] as Array<{ id: FilterMode; label: string }>
              ).map((tab) => {
                const isActive = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    aria-pressed={isActive}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                    style={{
                      backgroundColor: isActive ? 'var(--bg-surface)' : 'transparent',
                      color: isActive ? 'var(--text-ink)' : 'var(--text-muted)',
                      boxShadow: isActive ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleJumpSubmit} className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-44">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--text-subtle)' }}
              />
              <input
                type="number"
                min={1}
                max={PUZZLES_PER_DIFFICULTY}
                value={jumpInput}
                onChange={(e) => {
                  setJumpInput(e.target.value);
                  if (jumpError) setJumpError('');
                }}
                placeholder="题号 1–500"
                aria-label="跳转题号"
                className="w-full min-h-[38px] pl-8 pr-3 rounded-lg text-sm border outline-none tabular-nums"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: jumpError ? 'var(--danger)' : 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              />
            </div>
            <button
              type="submit"
              className="min-h-[38px] px-3.5 rounded-lg text-xs font-medium border cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            >
              跳转
            </button>
          </form>
        </div>

        {jumpError && (
          <p className="mt-2 text-xs" style={{ color: 'var(--danger)' }}>
            {jumpError}
          </p>
        )}

        {/* Range Switcher */}
        <div className="mt-4 mb-5 flex items-center gap-1.5 overflow-x-auto pb-1">
          {RANGES.map((r, idx) => {
            const active = rangeIdx === idx;
            return (
              <button
                key={r.label}
                type="button"
                onClick={() => setRangeIdx(idx)}
                aria-pressed={active}
                className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium font-mono-num whitespace-nowrap shrink-0 border transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                  borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                  color: active ? 'var(--accent-fg)' : 'var(--text-muted)',
                }}
              >
                {r.label}
              </button>
            );
          })}
        </div>

        {/* Matrix Grid */}
        {visibleIndices.length === 0 ? (
          <div className="py-12 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            当前区间内暂无符合该筛选条件的题目，可切换区间或查看「全部」。
          </div>
        ) : (
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {visibleIndices.map((idx) => {
              const id = `${mode}:${selectedDifficulty}:${idx}`;
              const isCompleted = progressMap[id]?.status === 'completed';
              const isInProgress =
                !isCompleted && Boolean(savedGames[id] && savedGames[id].status !== 'completed');

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleOpenPuzzle(selectedDifficulty, idx)}
                  aria-label={`${isKiller ? '杀手数独' : '经典数独'} ${DIFFICULTY_LABELS[selectedDifficulty]} 第 ${idx} 题${isCompleted ? ' 已完成' : isInProgress ? ' 进行中' : ''}`}
                  className="min-h-[44px] rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer hover:opacity-85"
                  style={{
                    backgroundColor: isCompleted
                      ? 'var(--success-soft)'
                      : isInProgress
                        ? 'var(--hint-soft)'
                        : 'var(--bg-canvas)',
                    borderColor: isCompleted
                      ? 'color-mix(in srgb, var(--success) 40%, transparent)'
                      : isInProgress
                        ? 'color-mix(in srgb, var(--hint) 45%, transparent)'
                        : 'var(--border-hairline)',
                    color: isCompleted
                      ? 'var(--success)'
                      : isInProgress
                        ? 'var(--hint)'
                        : 'var(--text-ink)',
                  }}
                >
                  <span className="text-xs font-mono-num font-medium">
                    {String(idx).padStart(3, '0')}
                  </span>
                  {isCompleted ? (
                    <Check className="w-3 h-3 mt-0.5" aria-hidden="true" />
                  ) : isInProgress ? (
                    <span className="text-[9px] leading-none mt-0.5 font-medium">续</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmModal
        open={choiceModalPuzzle !== null}
        title={
          choiceModalPuzzle
            ? `${isKiller ? '杀手数独' : '经典数独'} · ${DIFFICULTY_LABELS[choiceModalPuzzle.difficulty]} #${String(choiceModalPuzzle.index).padStart(3, '0')}`
            : ''
        }
        description={
          choiceModalPuzzle
            ? `检测到未完成的对局（已用时 ${formatDuration(choiceModalPuzzle.elapsedSeconds ?? 0)}）。您可以继续当前进度，或放弃本局重新挑战。`
            : ''
        }
        primaryLabel="继续游戏"
        secondaryLabel="重新挑战"
        dangerSecondary
        onPrimary={() => {
          const target = choiceModalPuzzle;
          setChoiceModalPuzzle(null);
          if (target) onResumeSaved(target.puzzleId);
        }}
        onSecondary={() => {
          const target = choiceModalPuzzle;
          setChoiceModalPuzzle(null);
          if (target) onStartPuzzle(mode, target.difficulty, target.index, true);
        }}
        onClose={() => setChoiceModalPuzzle(null)}
      />
    </div>
  );
};
