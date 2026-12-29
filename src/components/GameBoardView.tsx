import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eraser,
  Lightbulb,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Undo2,
  X,
} from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  PUZZLES_PER_DIFFICULTY,
  type HintResult,
  type KillerCage,
  type SavedGame,
  type UserSettings,
} from '../shared/types';
import {
  arePeers,
  autoClearPeerNotes,
  buildCellToCageMap,
  computeSmartHint,
  formatDuration,
  getConflictCells,
  getRemainingDigitCounts,
  isBoardCompleteAndValid,
  validateKillerCages,
} from '../shared/sudokuRules';
import {
  playEraseSound,
  playErrorSound,
  playHintSound,
  playNoteSound,
  playPlaceSound,
  playTapSound,
  playVictorySound,
} from '../utils/audio';
import { ConfirmModal } from './ConfirmModal';

interface GameBoardViewProps {
  session: SavedGame;
  settings: UserSettings;
  onUpdateSession: (next: SavedGame) => void;
  onCompleteSession: (completed: SavedGame) => void;
  onRestartSession: () => void;
  onNextPuzzle?: () => void;
  onBack: () => void;
  streakAfterComplete?: number;
}

interface CageSvgProps {
  cages: KillerCage[];
  cageStatuses: ReturnType<typeof validateKillerCages>;
  selectedCageId: number | null;
  checkEnabled: boolean;
}

const KillerCageOverlay: React.FC<CageSvgProps> = ({
  cages,
  cageStatuses,
  selectedCageId,
  checkEnabled,
}) => {
  const segments = useMemo(() => {
    const pad = 7;
    const out: Array<{
      cageId: number;
      d: string;
      isError: boolean;
      isSelected: boolean;
      isCompleteValid: boolean;
    }> = [];

    for (const cage of cages) {
      const memberSet = new Set(cage.cells);
      const parts: string[] = [];

      for (const idx of cage.cells) {
        const r = Math.floor(idx / 9);
        const c = idx % 9;
        const x0 = c * 100;
        const y0 = r * 100;

        const hasTop = r > 0 && memberSet.has((r - 1) * 9 + c);
        const hasBottom = r < 8 && memberSet.has((r + 1) * 9 + c);
        const hasLeft = c > 0 && memberSet.has(r * 9 + (c - 1));
        const hasRight = c < 8 && memberSet.has(r * 9 + (c + 1));

        const hasTopLeft = r > 0 && c > 0 && memberSet.has((r - 1) * 9 + (c - 1));
        const hasTopRight = r > 0 && c < 8 && memberSet.has((r - 1) * 9 + (c + 1));
        const hasBottomLeft = r < 8 && c > 0 && memberSet.has((r + 1) * 9 + (c - 1));
        const hasBottomRight = r < 8 && c < 8 && memberSet.has((r + 1) * 9 + (c + 1));

        if (!hasTop) {
          const sx = hasLeft ? x0 : x0 + pad;
          const ex = hasRight ? x0 + 100 : x0 + 100 - pad;
          parts.push(`M ${sx} ${y0 + pad} L ${ex} ${y0 + pad}`);
        }
        if (!hasBottom) {
          const sx = hasLeft ? x0 : x0 + pad;
          const ex = hasRight ? x0 + 100 : x0 + 100 - pad;
          parts.push(`M ${sx} ${y0 + 100 - pad} L ${ex} ${y0 + 100 - pad}`);
        }
        if (!hasLeft) {
          const sy = hasTop ? y0 : y0 + pad;
          const ey = hasBottom ? y0 + 100 : y0 + 100 - pad;
          parts.push(`M ${x0 + pad} ${sy} L ${x0 + pad} ${ey}`);
        }
        if (!hasRight) {
          const sy = hasTop ? y0 : y0 + pad;
          const ey = hasBottom ? y0 + 100 : y0 + 100 - pad;
          parts.push(`M ${x0 + 100 - pad} ${sy} L ${x0 + 100 - pad} ${ey}`);
        }

        // Concave inner corner bridges
        if (hasTop && hasLeft && !hasTopLeft) {
          parts.push(`M ${x0} ${y0 + pad} L ${x0 + pad} ${y0 + pad} L ${x0 + pad} ${y0}`);
        }
        if (hasTop && hasRight && !hasTopRight) {
          parts.push(`M ${x0 + 100} ${y0 + pad} L ${x0 + 100 - pad} ${y0 + pad} L ${x0 + 100 - pad} ${y0}`);
        }
        if (hasBottom && hasLeft && !hasBottomLeft) {
          parts.push(`M ${x0} ${y0 + 100 - pad} L ${x0 + pad} ${y0 + 100 - pad} L ${x0 + pad} ${y0 + 100}`);
        }
        if (hasBottom && hasRight && !hasBottomRight) {
          parts.push(`M ${x0 + 100} ${y0 + 100 - pad} L ${x0 + 100 - pad} ${y0 + 100 - pad} L ${x0 + 100 - pad} ${y0 + 100}`);
        }
      }

      const status = cageStatuses.get(cage.id);
      out.push({
        cageId: cage.id,
        d: parts.join(' '),
        isError: checkEnabled && Boolean(status?.isError),
        isSelected: selectedCageId === cage.id,
        isCompleteValid: checkEnabled && Boolean(status?.isCompleteValid),
      });
    }

    return out;
  }, [cages, cageStatuses, selectedCageId, checkEnabled]);

  return (
    <svg
      viewBox="0 0 900 900"
      className="absolute inset-0 w-full h-full pointer-events-none z-10"
      aria-hidden="true"
    >
      {segments.map((seg) => (
        <path
          key={seg.cageId}
          d={seg.d}
          fill="none"
          stroke={
            seg.isError
              ? 'var(--cage-error)'
              : seg.isSelected
                ? 'var(--accent)'
                : seg.isCompleteValid
                  ? 'var(--success)'
                  : 'var(--cage-line)'
          }
          strokeWidth={seg.isError || seg.isSelected ? 4.2 : 3}
          strokeDasharray="10 7"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={seg.isError || seg.isSelected ? 0.95 : 0.72}
        />
      ))}
    </svg>
  );
};

export const GameBoardView: React.FC<GameBoardViewProps> = ({
  session,
  settings,
  onUpdateSession,
  onCompleteSession,
  onRestartSession,
  onNextPuzzle,
  onBack,
  streakAfterComplete,
}) => {
  const puzzle = session.puzzleSnapshot;
  const isKiller = puzzle.mode === 'killer';

  const [selectedCell, setSelectedCell] = useState<number | null>(() => {
    const firstEmpty = session.board.findIndex((v) => v === 0);
    return firstEmpty >= 0 ? firstEmpty : 0;
  });
  const [notesMode, setNotesMode] = useState(false);
  const [activeHint, setActiveHint] = useState<HintResult | null>(null);
  const [confirmRestartOpen, setConfirmRestartOpen] = useState(false);
  const [localPaused, setLocalPaused] = useState(session.status === 'paused');

  const sessionRef = useRef(session);
  sessionRef.current = session;

  // Keep timer ticking smoothly while actively playing
  useEffect(() => {
    if (session.status !== 'playing' || localPaused) return;
    const timer = window.setInterval(() => {
      const cur = sessionRef.current;
      if (cur.status !== 'playing') return;
      onUpdateSession({
        ...cur,
        elapsedSeconds: cur.elapsedSeconds + 1,
        updatedAt: new Date().toISOString(),
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session.status, localPaused, onUpdateSession]);

  const conflicts = useMemo(
    () => (settings.liveConflictCheck ? getConflictCells(session.board) : new Set<number>()),
    [session.board, settings.liveConflictCheck]
  );

  const cellToCage = useMemo(() => buildCellToCageMap(puzzle.cages), [puzzle.cages]);

  const cageStatuses = useMemo(
    () => validateKillerCages(session.board, puzzle.cages),
    [session.board, puzzle.cages]
  );

  const remainingCounts = useMemo(
    () => getRemainingDigitCounts(session.board),
    [session.board]
  );

  const selectedCage = selectedCell !== null ? cellToCage.get(selectedCell) ?? null : null;
  const selectedCageStatus = selectedCage ? cageStatuses.get(selectedCage.id) ?? null : null;
  const selectedValue = selectedCell !== null ? session.board[selectedCell] : 0;

  const isLocked = session.status === 'completed' || session.status === 'failed' || localPaused;

  const titleText = useMemo(() => {
    if (puzzle.mode === 'daily') {
      return `每日一练 · ${puzzle.date}`;
    }
    const modeLabel = puzzle.mode === 'killer' ? '杀手数独' : '经典数独';
    return `${modeLabel} · ${DIFFICULTY_LABELS[puzzle.difficulty]} · #${String(puzzle.index ?? 1).padStart(3, '0')}`;
  }, [puzzle]);

  const pushInputDigit = useCallback(
    (digit: number) => {
      if (selectedCell === null || isLocked) return;
      if (puzzle.puzzle[selectedCell] !== 0) return;

      const cur = sessionRef.current;
      const nextHistory = [
        ...cur.history.slice(-49),
        {
          board: cur.board.slice(),
          notes: cur.notes.map((arr) => arr.slice()),
          mistakes: cur.mistakes,
        },
      ];

      if (notesMode) {
        if (cur.board[selectedCell] !== 0) return;
        const currentNotes = cur.notes[selectedCell] ?? [];
        const exists = currentNotes.includes(digit);
        const updatedCellNotes = exists
          ? currentNotes.filter((n) => n !== digit)
          : [...currentNotes, digit].sort((a, b) => a - b);
        const nextNotes = cur.notes.map((arr, idx) => (idx === selectedCell ? updatedCellNotes : arr));
        playNoteSound(settings.soundEnabled);
        onUpdateSession({
          ...cur,
          notes: nextNotes,
          history: nextHistory,
          updatedAt: new Date().toISOString(),
        });
        return;
      }

      // Placing a digit
      if (cur.board[selectedCell] === digit) return;
      const nextBoard = cur.board.slice();
      nextBoard[selectedCell] = digit;

      let nextNotes = cur.notes.map((arr, idx) => (idx === selectedCell ? [] : arr));
      const isCorrectDigit = puzzle.solution[selectedCell] === digit;
      let nextMistakes = cur.mistakes;

      if (!isCorrectDigit && settings.liveConflictCheck) {
        nextMistakes += 1;
        playErrorSound(settings.soundEnabled);
      } else {
        playPlaceSound(settings.soundEnabled);
        if (settings.autoClearNotes) {
          nextNotes = autoClearPeerNotes(nextNotes, selectedCell, digit);
        }
      }

      if (activeHint && activeHint.cellIndex === selectedCell && isCorrectDigit) {
        setActiveHint(null);
      }

      const nextStatus: SavedGame['status'] =
        isBoardCompleteAndValid(nextBoard, puzzle.solution)
          ? 'completed'
          : settings.mistakeLimit > 0 &&
              !cur.ignoreMistakeLimit &&
              nextMistakes >= settings.mistakeLimit
            ? 'failed'
            : 'playing';

      const updated: SavedGame = {
        ...cur,
        board: nextBoard,
        notes: nextNotes,
        history: nextHistory,
        mistakes: nextMistakes,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };

      if (nextStatus === 'completed') {
        playVictorySound(settings.soundEnabled);
        onCompleteSession(updated);
      } else {
        onUpdateSession(updated);
      }
    },
    [
      selectedCell,
      isLocked,
      puzzle,
      notesMode,
      settings,
      activeHint,
      onUpdateSession,
      onCompleteSession,
    ]
  );

  const handleErase = useCallback(() => {
    if (selectedCell === null || isLocked) return;
    if (puzzle.puzzle[selectedCell] !== 0) return;

    const cur = sessionRef.current;
    if (cur.board[selectedCell] === 0 && (cur.notes[selectedCell]?.length ?? 0) === 0) return;

    const nextHistory = [
      ...cur.history.slice(-49),
      {
        board: cur.board.slice(),
        notes: cur.notes.map((arr) => arr.slice()),
        mistakes: cur.mistakes,
      },
    ];
    const nextBoard = cur.board.slice();
    nextBoard[selectedCell] = 0;
    const nextNotes = cur.notes.map((arr, idx) => (idx === selectedCell ? [] : arr));

    playEraseSound(settings.soundEnabled);
    onUpdateSession({
      ...cur,
      board: nextBoard,
      notes: nextNotes,
      history: nextHistory,
      updatedAt: new Date().toISOString(),
    });
  }, [selectedCell, isLocked, puzzle, settings.soundEnabled, onUpdateSession]);

  const handleUndo = useCallback(() => {
    if (isLocked) return;
    const cur = sessionRef.current;
    if (cur.history.length === 0) return;
    const last = cur.history[cur.history.length - 1];
    playTapSound(settings.soundEnabled);
    onUpdateSession({
      ...cur,
      board: last.board,
      notes: last.notes,
      mistakes: cur.mistakes, // keep mistake counter honest
      history: cur.history.slice(0, -1),
      updatedAt: new Date().toISOString(),
    });
  }, [isLocked, settings.soundEnabled, onUpdateSession]);

  const handleSmartHint = useCallback(() => {
    if (isLocked) return;
    const cur = sessionRef.current;
    const hint = computeSmartHint(puzzle, cur.board, selectedCell);
    if (!hint) return;

    playHintSound(settings.soundEnabled);
    setSelectedCell(hint.cellIndex);
    setActiveHint(hint);

    // Also fill the hinted cell gently if it fixes or solves the step
    const nextHistory = [
      ...cur.history.slice(-49),
      {
        board: cur.board.slice(),
        notes: cur.notes.map((arr) => arr.slice()),
        mistakes: cur.mistakes,
      },
    ];
    const nextBoard = cur.board.slice();
    nextBoard[hint.cellIndex] = hint.value;
    let nextNotes = cur.notes.map((arr, idx) => (idx === hint.cellIndex ? [] : arr));
    if (settings.autoClearNotes) {
      nextNotes = autoClearPeerNotes(nextNotes, hint.cellIndex, hint.value);
    }

    const completed = isBoardCompleteAndValid(nextBoard, puzzle.solution);
    const updated: SavedGame = {
      ...cur,
      board: nextBoard,
      notes: nextNotes,
      history: nextHistory,
      hintsUsed: cur.hintsUsed + 1,
      status: completed ? 'completed' : 'playing',
      updatedAt: new Date().toISOString(),
    };

    if (completed) {
      playVictorySound(settings.soundEnabled);
      onCompleteSession(updated);
    } else {
      onUpdateSession(updated);
    }
  }, [
    isLocked,
    puzzle,
    selectedCell,
    settings.soundEnabled,
    settings.autoClearNotes,
    onUpdateSession,
    onCompleteSession,
  ]);

  const handleTogglePause = useCallback(() => {
    if (session.status === 'completed' || session.status === 'failed') return;
    setLocalPaused((prev) => {
      const next = !prev;
      onUpdateSession({
        ...sessionRef.current,
        status: next ? 'paused' : 'playing',
        updatedAt: new Date().toISOString(),
      });
      return next;
    });
  }, [session.status, onUpdateSession]);

  // Keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (confirmRestartOpen) return;

      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        pushInputDigit(Number(e.key));
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        handleErase();
        return;
      }
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setNotesMode((prev) => !prev);
        return;
      }
      if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey || !e.shiftKey)) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        handleSmartHint();
        return;
      }
      if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        handleTogglePause();
        return;
      }
      if (
        selectedCell !== null &&
        (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      ) {
        e.preventDefault();
        const r = Math.floor(selectedCell / 9);
        const c = selectedCell % 9;
        if (e.key === 'ArrowUp') setSelectedCell(((r + 8) % 9) * 9 + c);
        if (e.key === 'ArrowDown') setSelectedCell(((r + 1) % 9) * 9 + c);
        if (e.key === 'ArrowLeft') setSelectedCell(r * 9 + ((c + 8) % 9));
        if (e.key === 'ArrowRight') setSelectedCell(r * 9 + ((c + 1) % 9));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedCell,
    confirmRestartOpen,
    pushInputDigit,
    handleErase,
    handleUndo,
    handleSmartHint,
    handleTogglePause,
  ]);

  const canGoNext =
    puzzle.mode !== 'daily' &&
    typeof puzzle.index === 'number' &&
    puzzle.index < PUZZLES_PER_DIFFICULTY &&
    Boolean(onNextPuzzle);

  const errorCageCount = useMemo(() => {
    if (!isKiller || !settings.killerCageCheck) return 0;
    let cnt = 0;
    for (const [, st] of cageStatuses) {
      if (st.isError) cnt++;
    }
    return cnt;
  }, [isKiller, settings.killerCageCheck, cageStatuses]);

  return (
    <div className="min-h-[100dvh] flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      {/* Compact Game Top Bar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 92%, transparent)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="max-w-5xl mx-auto px-3 md:px-6 h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-2.5 -ml-1 rounded-lg flex items-center gap-1.5 text-sm font-medium transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            style={{ color: 'var(--text-ink)' }}
          >
            <ArrowLeft className="w-4 h-4" />
            返回
          </button>

          <div className="min-w-0 text-center">
            <h1
              className="text-sm md:text-base font-semibold truncate font-display"
              style={{ color: 'var(--text-ink)' }}
            >
              {titleText}
            </h1>
            <p className="text-[11px] leading-tight tabular-nums" style={{ color: 'var(--text-subtle)' }}>
              {puzzle.mode === 'daily'
                ? `${DIFFICULTY_LABELS[puzzle.difficulty]} · `
                : ''}
              用时 {formatDuration(session.elapsedSeconds)}
              {settings.mistakeLimit > 0 && !session.ignoreMistakeLimit
                ? ` · 错误 ${session.mistakes}/${settings.mistakeLimit}`
                : ` · 错误 ${session.mistakes}`}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleTogglePause}
              aria-label={localPaused ? '继续计时' : '暂停对局'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg cursor-pointer"
              style={{ color: 'var(--text-ink)' }}
            >
              {localPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setConfirmRestartOpen(true)}
              aria-label="重新挑战本局"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg cursor-pointer"
              style={{ color: 'var(--text-ink)' }}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Play Area */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-6 py-4 md:py-7 flex flex-col lg:flex-row gap-5 lg:gap-8 items-center lg:items-start justify-center">
        {/* Left: 9x9 Board */}
        <div className="w-full max-w-[440px] lg:max-w-[520px] shrink-0">
          <div
            className="relative w-full aspect-square rounded-xl overflow-hidden select-none"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '2.5px solid var(--border-strong)',
              boxShadow: 'var(--shadow-soft)',
            }}
            data-testid="sudoku-board"
          >
            {/* Killer Dashed Cage Overlay */}
            {isKiller && puzzle.cages && !localPaused && (
              <KillerCageOverlay
                cages={puzzle.cages}
                cageStatuses={cageStatuses}
                selectedCageId={selectedCage?.id ?? null}
                checkEnabled={settings.killerCageCheck}
              />
            )}

            {/* 81 Cells */}
            <div className="grid grid-cols-9 grid-rows-9 w-full h-full">
              {session.board.map((val, idx) => {
                const r = Math.floor(idx / 9);
                const c = idx % 9;
                const isGiven = puzzle.puzzle[idx] !== 0;
                const isSelected = selectedCell === idx;
                const isPeer =
                  settings.highlightPeers &&
                  selectedCell !== null &&
                  !isSelected &&
                  arePeers(selectedCell, idx);
                const isSameVal =
                  settings.highlightSameNumber &&
                  selectedValue !== 0 &&
                  val === selectedValue &&
                  !isSelected;
                const isWrong =
                  settings.liveConflictCheck && !isGiven && val !== 0 && val !== puzzle.solution[idx];
                const isConflict = conflicts.has(idx);
                const isHintTarget = activeHint?.cellIndex === idx;
                const isHintRelated = Boolean(activeHint?.relatedCells.includes(idx));

                const cage = cellToCage.get(idx);
                const cageStatus = cage ? cageStatuses.get(cage.id) : undefined;
                const isCageTopLeft = Boolean(cage && cage.cells[0] === idx);
                const isCageError =
                  isKiller &&
                  settings.killerCageCheck &&
                  Boolean(
                    cageStatus?.isError &&
                      (cageStatus.duplicateCells.includes(idx) ||
                        cageStatus.isOverflow ||
                        cageStatus.isMismatch)
                  );
                const isSelectedCageMember = Boolean(
                  isKiller && selectedCage && cage?.id === selectedCage.id && !isSelected
                );

                // Background precedence
                let bgColor = 'var(--bg-surface)';
                if (isHintRelated) bgColor = 'color-mix(in srgb, var(--hint-soft) 55%, var(--bg-surface))';
                if (isPeer) bgColor = 'var(--accent-peer)';
                if (isSelectedCageMember) {
                  bgColor = 'color-mix(in srgb, var(--accent-soft) 45%, var(--bg-surface))';
                }
                if (isSameVal) bgColor = 'var(--accent-same)';
                if ((isConflict || isWrong || isCageError) && !isGiven) {
                  bgColor = 'var(--danger-soft)';
                }
                if (isHintTarget) bgColor = 'var(--hint-soft)';
                if (isSelected) bgColor = 'var(--accent-soft)';

                const borderRight =
                  c === 8
                    ? 'none'
                    : c === 2 || c === 5
                      ? '2px solid var(--border-strong)'
                      : '1px solid var(--border-cell)';
                const borderBottom =
                  r === 8
                    ? 'none'
                    : r === 2 || r === 5
                      ? '2px solid var(--border-strong)'
                      : '1px solid var(--border-cell)';

                const cellNotes = session.notes[idx] ?? [];

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={localPaused}
                    onClick={() => {
                      setSelectedCell(idx);
                      playTapSound(settings.soundEnabled);
                    }}
                    aria-label={`第${r + 1}行第${c + 1}列${
                      isKiller && cage ? `，笼子目标和${cage.sum}` : ''
                    }${val !== 0 ? `，数字${val}${isGiven ? '（预设）' : ''}` : '，空格'}${
                      isWrong || isConflict || isCageError ? '，存在冲突' : ''
                    }`}
                    aria-pressed={isSelected}
                    className="relative flex items-center justify-center outline-none transition-colors duration-100 cursor-pointer focus-visible:z-20 focus-visible:ring-2 focus-visible:ring-inset"
                    style={{
                      backgroundColor: bgColor,
                      borderRight,
                      borderBottom,
                      boxShadow: isSelected ? 'inset 0 0 0 2px var(--accent)' : 'none',
                    }}
                  >
                    {/* Killer cage sum badge in top-left of anchor cell */}
                    {isKiller && isCageTopLeft && cage && !localPaused && (
                      <span
                        className="absolute top-[1px] left-[2px] z-20 px-[3px] py-[1px] text-[10px] sm:text-[11px] leading-none font-mono-num font-semibold rounded-[3px]"
                        style={{
                          backgroundColor: bgColor,
                          color:
                            settings.killerCageCheck && cageStatus?.isError
                              ? 'var(--danger)'
                              : settings.killerCageCheck && cageStatus?.isCompleteValid
                                ? 'var(--success)'
                                : 'var(--text-ink)',
                        }}
                      >
                        {cage.sum}
                      </span>
                    )}

                    {/* Subtle non-hue error corner marker */}
                    {!localPaused && (isWrong || (isConflict && !isGiven)) && (
                      <span
                        className="absolute top-[2px] right-[3px] text-[9px] leading-none font-bold z-20"
                        style={{ color: 'var(--danger)' }}
                        aria-hidden="true"
                      >
                        !
                      </span>
                    )}

                    {!localPaused && val !== 0 ? (
                      <span
                        className={`font-mono-num leading-none ${
                          isKiller
                            ? 'text-[19px] sm:text-[23px] mt-1'
                            : 'text-[22px] sm:text-[27px]'
                        } ${isGiven ? 'font-semibold' : 'font-medium'}`}
                        style={{
                          color:
                            (isWrong || isConflict || isCageError) && !isGiven
                              ? 'var(--danger)'
                              : isGiven
                                ? 'var(--text-ink)'
                                : 'var(--accent)',
                        }}
                      >
                        {val}
                      </span>
                    ) : !localPaused && cellNotes.length > 0 ? (
                      <div
                        className={`grid grid-cols-3 grid-rows-3 w-full h-full pointer-events-none ${
                          isKiller ? 'pt-3 px-1 pb-0.5' : 'p-0.5'
                        }`}
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                          <span
                            key={n}
                            className="flex items-center justify-center text-[8px] sm:text-[9px] leading-none font-mono-num"
                            style={{
                              color: cellNotes.includes(n)
                                ? n === selectedValue && settings.highlightSameNumber
                                  ? 'var(--accent)'
                                  : 'var(--text-muted)'
                                : 'transparent',
                              fontWeight: n === selectedValue ? 700 : 500,
                            }}
                          >
                            {n}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Pause Curtain */}
            {localPaused && (
              <div
                className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 backdrop-blur-sm"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--bg-surface) 94%, transparent)',
                }}
              >
                <p className="text-lg font-display font-semibold" style={{ color: 'var(--text-ink)' }}>
                  对局已暂停
                </p>
                <p className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  已用时 {formatDuration(session.elapsedSeconds)}
                </p>
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  <Play className="w-4 h-4 fill-current" />
                  继续对局
                </button>
              </div>
            )}
          </div>

          {/* Killer Cage Real-Time Sum Helper Bar */}
          {isKiller && settings.killerCageCheck && selectedCage && selectedCageStatus && (
            <div
              className="mt-3 px-4 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs"
              style={{
                backgroundColor: selectedCageStatus.isError
                  ? 'var(--danger-soft)'
                  : selectedCageStatus.isCompleteValid
                    ? 'var(--success-soft)'
                    : 'var(--bg-surface)',
                borderColor: selectedCageStatus.isError
                  ? 'var(--danger)'
                  : selectedCageStatus.isCompleteValid
                    ? 'var(--success)'
                    : 'var(--border-hairline)',
                color: selectedCageStatus.isError
                  ? 'var(--danger)'
                  : selectedCageStatus.isCompleteValid
                    ? 'var(--success)'
                    : 'var(--text-ink)',
              }}
            >
              <div className="flex items-center gap-1.5 font-medium">
                {selectedCageStatus.isError ? (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                ) : selectedCageStatus.isCompleteValid ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : null}
                <span>
                  当前笼子目标 <strong className="font-mono-num">{selectedCageStatus.sum}</strong>
                  <span className="mx-1.5">·</span>
                  已填 <strong className="font-mono-num">{selectedCageStatus.currentSum}</strong>
                  {selectedCageStatus.filledCount < selectedCageStatus.totalCount &&
                    !selectedCageStatus.isOverflow && (
                      <>
                        <span className="mx-1.5">·</span>
                        尚差 <strong className="font-mono-num">{selectedCageStatus.remainingSum}</strong>
                      </>
                    )}
                </span>
              </div>
              <span className="font-medium">
                {selectedCageStatus.hasDuplicate
                  ? '警告：笼内数字重复'
                  : selectedCageStatus.isOverflow
                    ? '警告：总和已超出目标'
                    : selectedCageStatus.isMismatch
                      ? '警告：总和与目标不符'
                      : selectedCageStatus.isCompleteValid
                        ? '校验通过'
                        : `${selectedCageStatus.filledCount}/${selectedCageStatus.totalCount} 格`}
              </span>
            </div>
          )}

          {isKiller && settings.killerCageCheck && errorCageCount > 0 && !selectedCageStatus?.isError && (
            <div
              className="mt-2 px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--danger-soft)',
                color: 'var(--danger)',
              }}
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              盘面共有 {errorCageCount} 个笼子存在求和或重复异常，请留意红色虚线标记。
            </div>
          )}
        </div>

        {/* Right: Controls, Hint Explanation & Numpad */}
        <div className="w-full max-w-[440px] lg:max-w-[340px] flex flex-col gap-4">
          {/* Smart Hint Card */}
          {activeHint && (
            <div
              className="p-3.5 rounded-xl border animate-settle"
              style={{
                backgroundColor: 'var(--hint-soft)',
                borderColor: 'color-mix(in srgb, var(--hint) 40%, transparent)',
                color: 'var(--text-ink)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--hint)' }}>
                  <Lightbulb className="w-3.5 h-3.5" />
                  {activeHint.title}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveHint(null)}
                  aria-label="关闭提示说明"
                  className="p-0.5 rounded cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-ink)' }}>
                {activeHint.reason}
              </p>
            </div>
          )}

          {/* Action Toolbar */}
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={isLocked || session.history.length === 0}
              className="min-h-[58px] rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            >
              <Undo2 className="w-4 h-4" />
              撤销
            </button>

            <button
              type="button"
              onClick={handleErase}
              disabled={isLocked || selectedCell === null || puzzle.puzzle[selectedCell] !== 0}
              className="min-h-[58px] rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            >
              <Eraser className="w-4 h-4" />
              擦除
            </button>

            <button
              type="button"
              onClick={() => setNotesMode((prev) => !prev)}
              aria-pressed={notesMode}
              disabled={isLocked}
              className="min-h-[58px] rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40"
              style={{
                backgroundColor: notesMode ? 'var(--accent)' : 'var(--bg-surface)',
                borderColor: notesMode ? 'var(--accent)' : 'var(--border-hairline)',
                color: notesMode ? 'var(--accent-fg)' : 'var(--text-ink)',
              }}
            >
              <Pencil className="w-4 h-4" />
              {notesMode ? '笔记开' : '笔记'}
            </button>

            <button
              type="button"
              onClick={handleSmartHint}
              disabled={isLocked}
              className="min-h-[58px] rounded-xl border flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            >
              <Lightbulb className="w-4 h-4" style={{ color: 'var(--hint)' }} />
              提示
            </button>
          </div>

          {/* 1-9 Keypad */}
          <div className="grid grid-cols-9 lg:grid-cols-3 gap-1.5 sm:gap-2.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
              const rem = remainingCounts[num];
              const isDone = rem === 0;
              return (
                <button
                  key={num}
                  type="button"
                  disabled={isLocked}
                  onClick={() => pushInputDigit(num)}
                  aria-label={`填入数字 ${num}${settings.showRemainingCounts ? `，剩余 ${rem} 个` : ''}`}
                  className="min-h-[52px] lg:min-h-[64px] rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer active:scale-[0.96] disabled:opacity-40"
                  style={{
                    backgroundColor: isDone && !notesMode ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                    borderColor:
                      selectedValue === num && settings.highlightSameNumber
                        ? 'var(--accent)'
                        : 'var(--border-hairline)',
                    color: isDone && !notesMode ? 'var(--text-subtle)' : 'var(--text-ink)',
                    boxShadow: isDone ? 'none' : 'var(--shadow-soft)',
                  }}
                >
                  <span className="text-xl lg:text-2xl font-semibold font-mono-num leading-none">
                    {num}
                  </span>
                  {settings.showRemainingCounts && (
                    <span
                      className="text-[10px] mt-1 leading-none font-mono-num"
                      style={{ color: isDone ? 'var(--text-subtle)' : 'var(--text-muted)' }}
                    >
                      {rem}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Subtle keyboard shortcut legend (desktop only) */}
          <p className="hidden lg:block text-xs leading-relaxed pt-1" style={{ color: 'var(--text-subtle)' }}>
            快捷键：方向键移动 · 1–9 填数 · Backspace 擦除 · N 笔记 · Z 撤销 · H 提示 · P 暂停
          </p>

          {/* Extra Desktop Session Actions */}
          <div
            className="hidden lg:flex items-center justify-between pt-3 border-t text-xs"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-muted)',
            }}
          >
            <span>已用提示 {session.hintsUsed} 次</span>
            <span>题库 {puzzle.bankVersion}</span>
          </div>
        </div>
      </main>

      {/* Victory Modal */}
      {session.status === 'completed' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="victory-title"
        >
          <div
            className="w-full max-w-sm rounded-2xl p-6 md:p-7 border text-center animate-pop"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              boxShadow: '0 22px 48px rgba(0, 0, 0, 0.2)',
            }}
          >
            <div className="flex justify-center mb-4">
              <div className="seal-stamp animate-stamp px-4 py-1.5 rounded text-lg font-bold tracking-[0.25em]">
                圆满完成
              </div>
            </div>
            <h2
              id="victory-title"
              className="text-xl font-semibold font-display"
              style={{ color: 'var(--text-ink)' }}
            >
              {titleText}
            </h2>
            {typeof streakAfterComplete === 'number' && puzzle.mode === 'daily' && (
              <p className="mt-1.5 text-sm" style={{ color: 'var(--accent)' }}>
                今日已打卡 · 当前连续 {streakAfterComplete} 天
              </p>
            )}

            <div
              className="mt-6 py-4 border-y grid grid-cols-3 gap-3"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div>
                <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>用时</p>
                <p className="mt-1 text-lg font-semibold font-mono-num" style={{ color: 'var(--text-ink)' }}>
                  {formatDuration(session.elapsedSeconds)}
                </p>
              </div>
              <div>
                <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>错误</p>
                <p className="mt-1 text-lg font-semibold font-mono-num" style={{ color: 'var(--text-ink)' }}>
                  {session.mistakes}
                </p>
              </div>
              <div>
                <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>提示</p>
                <p className="mt-1 text-lg font-semibold font-mono-num" style={{ color: 'var(--text-ink)' }}>
                  {session.hintsUsed}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              {canGoNext && (
                <button
                  type="button"
                  onClick={onNextPuzzle}
                  className="w-full min-h-[46px] rounded-xl text-sm font-medium cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  挑战下一题（#{String((puzzle.index ?? 1) + 1).padStart(3, '0')}）
                </button>
              )}
              <button
                type="button"
                onClick={onBack}
                className="w-full min-h-[44px] rounded-xl text-sm font-medium border cursor-pointer"
                style={{
                  backgroundColor: canGoNext ? 'var(--bg-canvas)' : 'var(--accent)',
                  borderColor: canGoNext ? 'var(--border-hairline)' : 'var(--accent)',
                  color: canGoNext ? 'var(--text-ink)' : 'var(--accent-fg)',
                }}
              >
                {puzzle.mode === 'daily' ? '返回每日日历' : '返回题库列表'}
              </button>
              <button
                type="button"
                onClick={() => onRestartSession()}
                className="w-full min-h-[40px] rounded-xl text-sm font-medium cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                再玩一次
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mistake Limit Failed Modal */}
      {session.status === 'failed' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="failed-title"
        >
          <div
            className="w-full max-w-sm rounded-2xl p-6 border text-center animate-pop"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              boxShadow: '0 22px 48px rgba(0, 0, 0, 0.2)',
            }}
          >
            <AlertCircle className="w-10 h-10 mx-auto mb-3" style={{ color: 'var(--danger)' }} />
            <h2
              id="failed-title"
              className="text-xl font-semibold font-display"
              style={{ color: 'var(--text-ink)' }}
            >
              已达错误次数上限
            </h2>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              本局错误已达到 {settings.mistakeLimit} 次。您可以重新挑战本局，或临时解除限制继续作答。
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onRestartSession()}
                className="w-full min-h-[46px] rounded-xl text-sm font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                重新挑战
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateSession({
                    ...session,
                    status: 'playing',
                    ignoreMistakeLimit: true,
                    updatedAt: new Date().toISOString(),
                  })
                }
                className="w-full min-h-[44px] rounded-xl text-sm font-medium border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                继续作答（忽略上限）
              </button>
              <button
                type="button"
                onClick={onBack}
                className="w-full min-h-[40px] rounded-xl text-sm font-medium cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                先退出休息
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmRestartOpen}
        title="放弃当前进度并重新挑战？"
        description="重新挑战会清空本局已填数字、笔记与计时，恢复到最初开局状态。"
        primaryLabel="确认重新挑战"
        dangerPrimary
        onPrimary={() => {
          setConfirmRestartOpen(false);
          setActiveHint(null);
          setLocalPaused(false);
          onRestartSession();
        }}
        onClose={() => setConfirmRestartOpen(false)}
      />
    </div>
  );
};
