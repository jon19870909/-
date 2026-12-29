import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Bell,
  X,
  RotateCcw,
  Play,
  Check,
  Clock,
} from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  type ProgressEntry,
  type SavedGame,
} from '../shared/types';
import { getDailyDifficulty } from '../shared/sudokuEngine';
import {
  calculateDailyStreaks,
  formatDateKey,
  formatDuration,
  getTodayKey,
  parseDateKey,
} from '../shared/sudokuRules';
import { ConfirmModal } from './ConfirmModal';

interface DailyViewProps {
  progressMap: Record<string, ProgressEntry>;
  savedGames: Record<string, SavedGame>;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onStartDaily: (dateKey: string, restart?: boolean) => void;
  onResumeSaved: (puzzleId: string) => void;
  showReminderBanner: boolean;
  reminderTime: string;
  onDismissReminder: () => void;
  onGoToTodayAndStart: () => void;
  bankVersion: string;
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

export const DailyView: React.FC<DailyViewProps> = ({
  progressMap,
  savedGames,
  selectedDate,
  onSelectDate,
  onStartDaily,
  onResumeSaved,
  showReminderBanner,
  reminderTime,
  onDismissReminder,
  onGoToTodayAndStart,
  bankVersion,
}) => {
  const todayKey = getTodayKey();
  const initialDate = parseDateKey(selectedDate);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth()); // 0..11
  const [confirmRestartDate, setConfirmRestartDate] = useState<string | null>(null);

  const todayDateObj = parseDateKey(todayKey);
  const isCurrentOrFutureMonth =
    viewYear > todayDateObj.getFullYear() ||
    (viewYear === todayDateObj.getFullYear() && viewMonth >= todayDateObj.getMonth());

  const streaks = useMemo(
    () => calculateDailyStreaks(progressMap, todayKey),
    [progressMap, todayKey]
  );

  const calendarData = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Monday = 0 .. Sunday = 6
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{
      dateKey: string;
      day: number;
      isFuture: boolean;
      isToday: boolean;
      isCompleted: boolean;
      isInProgress: boolean;
      isMissed: boolean;
    } | null> = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push(null);
    }

    let completedCount = 0;
    let eligibleDays = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = formatDateKey(new Date(viewYear, viewMonth, d));
      const puzzleId = `daily:${dateKey}`;
      const isFuture = dateKey > todayKey;
      const isToday = dateKey === todayKey;
      const entry = progressMap[puzzleId];
      const save = savedGames[puzzleId];
      const isCompleted = entry?.status === 'completed';
      const isInProgress = !isCompleted && Boolean(save && save.status !== 'completed');
      const isMissed = !isFuture && !isToday && !isCompleted && !isInProgress;

      if (isCompleted) completedCount++;
      if (!isFuture) eligibleDays++;

      cells.push({
        dateKey,
        day: d,
        isFuture,
        isToday,
        isCompleted,
        isInProgress,
        isMissed,
      });
    }

    return {
      cells,
      daysInMonth,
      completedCount,
      eligibleDays,
    };
  }, [viewYear, viewMonth, progressMap, savedGames, todayKey]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (isCurrentOrFutureMonth) return;
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectedPuzzleId = `daily:${selectedDate}`;
  const selectedProgress = progressMap[selectedPuzzleId];
  const selectedSave = savedGames[selectedPuzzleId];
  const selectedIsCompleted = selectedProgress?.status === 'completed';
  const selectedHasInProgress =
    !selectedIsCompleted && Boolean(selectedSave && selectedSave.status !== 'completed');
  const selectedDifficulty = getDailyDifficulty(selectedDate);
  const selectedIsToday = selectedDate === todayKey;

  const selectedDateObj = parseDateKey(selectedDate);
  const selectedDateLabel = `${selectedDateObj.getMonth() + 1} 月 ${selectedDateObj.getDate()} 日`;
  const weekdayLabel = `星期${['日', '一', '二', '三', '四', '五', '六'][selectedDateObj.getDay()]}`;

  const selectedFilledStats = useMemo(() => {
    if (!selectedSave) return null;
    const totalEditable = selectedSave.puzzleSnapshot.puzzle.filter((v) => v === 0).length;
    const filledEditable = selectedSave.board.filter(
      (v, idx) => selectedSave.puzzleSnapshot.puzzle[idx] === 0 && v !== 0
    ).length;
    return {
      filledEditable,
      totalEditable,
      percent: totalEditable > 0 ? Math.round((filledEditable / totalEditable) * 100) : 0,
    };
  }, [selectedSave]);

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 pt-5 md:pt-8 pb-24 md:pb-12 animate-settle">
      {showReminderBanner && (
        <div
          className="mb-5 px-4 py-3 rounded-xl border flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          <div className="flex items-center gap-2.5 text-sm" style={{ color: 'var(--text-ink)' }}>
            <Bell className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>
              已过每日提醒时间（<span className="tabular-nums">{reminderTime}</span>），今天的每日一练尚未打卡。
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onGoToTodayAndStart}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
              }}
            >
              立即打卡
            </button>
            <button
              type="button"
              onClick={onDismissReminder}
              aria-label="忽略今日提醒"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="mb-5 md:mb-7">
        <div className="flex items-center justify-between gap-3">
          <h1
            className="text-2xl md:text-3xl font-semibold tracking-tight font-display whitespace-nowrap"
            style={{ color: 'var(--text-ink)' }}
          >
            每日一练
          </h1>

          <button
            type="button"
            onClick={() => {
              onSelectDate(todayKey);
              setViewYear(todayDateObj.getFullYear());
              setViewMonth(todayDateObj.getMonth());
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-sm font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-ink)',
            }}
          >
            回到今日
          </button>
        </div>
        <p className="mt-1.5 text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
          <span className="tabular-nums">{todayKey}</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          题库 <span className="tabular-nums">{bankVersion}</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span>点击往日补练遗漏题目</span>
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Monthly Calendar */}
        <section
          aria-label="月度练习日历"
          className="lg:col-span-7 rounded-2xl p-5 md:p-6 border flex flex-col"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2
                className="text-lg md:text-xl font-semibold font-display tabular-nums"
                style={{ color: 'var(--text-ink)' }}
              >
                {viewYear} 年 {viewMonth + 1} 月
              </h2>
              <p className="text-xs mt-1 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                本月已完成 {calendarData.completedCount} / {calendarData.daysInMonth} 天
                {streaks.currentStreak > 0 && (
                  <>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    当前连续 {streaks.currentStreak} 天
                  </>
                )}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="上一个月"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border transition-colors cursor-pointer"
                style={{
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                disabled={isCurrentOrFutureMonth}
                aria-label="下一个月"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                style={{
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                  backgroundColor: 'var(--bg-canvas)',
                }}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-2">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="text-center text-xs font-medium py-1"
                style={{ color: 'var(--text-subtle)' }}
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 md:gap-2 flex-1">
            {calendarData.cells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} aria-hidden="true" />;
              }

              const isSelected = cell.dateKey === selectedDate;
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  disabled={cell.isFuture}
                  onClick={() => onSelectDate(cell.dateKey)}
                  aria-label={`${cell.dateKey}${cell.isCompleted ? ' 已完成' : cell.isInProgress ? ' 进行中' : cell.isFuture ? ' 未开放' : ' 未完成可补练'}`}
                  aria-pressed={isSelected}
                  className="relative min-h-[46px] md:min-h-[54px] rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-35"
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--accent-soft)'
                      : cell.isCompleted
                        ? 'color-mix(in srgb, var(--danger-soft) 55%, var(--bg-surface))'
                        : cell.isInProgress
                          ? 'color-mix(in srgb, var(--hint-soft) 50%, var(--bg-surface))'
                          : 'transparent',
                    border: isSelected
                      ? '1.5px solid var(--accent)'
                      : cell.isToday
                        ? '1px solid var(--border-strong)'
                        : '1px solid transparent',
                    color: cell.isCompleted
                      ? 'var(--danger)'
                      : isSelected
                        ? 'var(--accent)'
                        : 'var(--text-ink)',
                  }}
                >
                  <span
                    className={`text-sm tabular-nums ${
                      cell.isToday || isSelected ? 'font-semibold' : 'font-normal'
                    }`}
                  >
                    {cell.day}
                  </span>

                  <span className="h-3 mt-0.5 flex items-center justify-center text-[10px] leading-none font-medium">
                    {cell.isCompleted ? (
                      <Check className="w-3 h-3" style={{ color: 'var(--danger)' }} aria-hidden="true" />
                    ) : cell.isInProgress ? (
                      <span style={{ color: 'var(--hint)' }}>续</span>
                    ) : cell.isToday ? (
                      <span style={{ color: 'var(--accent)' }}>今</span>
                    ) : cell.isMissed ? (
                      <span style={{ color: 'var(--text-subtle)' }}>·</span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className="mt-5 pt-4 border-t flex flex-wrap items-center gap-x-5 gap-y-2 text-xs"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-muted)',
            }}
          >
            <span className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" style={{ color: 'var(--danger)' }} />
              已打卡
            </span>
            <span className="flex items-center gap-1.5">
              <span className="font-semibold" style={{ color: 'var(--hint)' }}>续</span>
              进行中
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded border" style={{ borderColor: 'var(--border-strong)' }} />
              今日
            </span>
            <span className="flex items-center gap-1.5">
              <span>·</span>
              可补练
            </span>
          </div>
        </section>

        {/* Right: Selected Day Action Card */}
        <section
          aria-label="选中日期挑战详情"
          className="lg:col-span-5 rounded-2xl p-6 md:p-7 border flex flex-col justify-between"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium" style={{ color: 'var(--text-subtle)' }}>
                  {selectedIsToday ? '今日挑战' : '往日补练'}
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  {weekdayLabel}
                </p>
                <h2
                  className="mt-1.5 text-3xl font-semibold font-display tabular-nums"
                  style={{ color: 'var(--text-ink)' }}
                >
                  {selectedDateLabel}
                </h2>
                <p className="mt-2 text-sm" style={{ color: 'var(--text-muted)' }}>
                  经典数独
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  难度：{DIFFICULTY_LABELS[selectedDifficulty]}
                </p>
              </div>

              {selectedIsCompleted && (
                <div
                  className="seal-stamp px-2.5 py-1 rounded text-xs font-semibold tracking-widest rotate-[-6deg] shrink-0"
                >
                  已印
                </div>
              )}
            </div>

            <div
              className="mt-6 pt-5 border-t"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {selectedIsCompleted ? (
                <div className="space-y-2.5">
                  <p className="text-sm font-medium" style={{ color: 'var(--success)' }}>
                    该日挑战已圆满完成
                  </p>
                  <div className="grid grid-cols-3 gap-4 pt-2">
                    <div>
                      <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>最佳用时</p>
                      <p className="mt-1 text-lg font-semibold font-mono-num" style={{ color: 'var(--text-ink)' }}>
                        {formatDuration(selectedProgress?.bestTimeSeconds ?? 0)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>错误次数</p>
                      <p className="mt-1 text-lg font-semibold font-mono-num" style={{ color: 'var(--text-ink)' }}>
                        {selectedProgress?.mistakes ?? 0}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>使用提示</p>
                      <p className="mt-1 text-lg font-semibold font-mono-num" style={{ color: 'var(--text-ink)' }}>
                        {selectedProgress?.hintsUsed ?? 0}
                      </p>
                    </div>
                  </div>
                </div>
              ) : selectedHasInProgress && selectedSave && selectedFilledStats ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium" style={{ color: 'var(--hint)' }}>
                      存在未完成进度
                    </span>
                    <span className="flex items-center gap-1 tabular-nums text-xs" style={{ color: 'var(--text-muted)' }}>
                      <Clock className="w-3.5 h-3.5" />
                      {formatDuration(selectedSave.elapsedSeconds)}
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>
                      <span>已填格数</span>
                      <span className="tabular-nums">
                        {selectedFilledStats.filledEditable} / {selectedFilledStats.totalEditable}（{selectedFilledStats.percent}%）
                      </span>
                    </div>
                    <div
                      className="h-1.5 w-full rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--bg-subtle)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${selectedFilledStats.percent}%`,
                          backgroundColor: 'var(--accent)',
                        }}
                      />
                    </div>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
                    当前错误 {selectedSave.mistakes} 次 · 提示 {selectedSave.hintsUsed} 次
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    {selectedIsToday
                      ? '今日盘面已备好。静心执笔推演，完成后即可点亮本日打卡印记。'
                      : '这一天的练习尚有空缺。补练完成后，同样会记入月度日历与连胜统计。'}
                  </p>

                  <div
                    className="pt-4 border-t"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <p className="text-xs mb-2.5" style={{ color: 'var(--text-subtle)' }}>
                      每日难度排期
                    </p>
                    <div className="grid grid-cols-7 gap-1.5 text-center">
                      {[
                        { label: '一', diff: 'easy', short: '简' },
                        { label: '二', diff: 'easy', short: '简' },
                        { label: '三', diff: 'medium', short: '中' },
                        { label: '四', diff: 'medium', short: '中' },
                        { label: '五', diff: 'hard', short: '难' },
                        { label: '六', diff: 'expert', short: '专' },
                        { label: '日', diff: 'medium', short: '中' },
                      ].map((item, idx) => {
                        const jsDay = (idx + 1) % 7;
                        const isCurDay = selectedDateObj.getDay() === jsDay;
                        return (
                          <div
                            key={item.label}
                            className="py-2 rounded-lg border"
                            style={{
                              backgroundColor: isCurDay ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                              borderColor: isCurDay ? 'var(--accent)' : 'var(--border-hairline)',
                              color: isCurDay ? 'var(--accent)' : 'var(--text-muted)',
                            }}
                          >
                            <div className="text-[10px] leading-none">{item.label}</div>
                            <div className="text-xs font-semibold mt-1 leading-none">{item.short}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-2.5">
            {selectedHasInProgress ? (
              <>
                <button
                  type="button"
                  onClick={() => onResumeSaved(selectedPuzzleId)}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  <Play className="w-4 h-4 fill-current" />
                  继续游戏
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRestartDate(selectedDate)}
                  className="w-full min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium border flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-ink)',
                  }}
                >
                  <RotateCcw className="w-4 h-4" />
                  重新挑战
                </button>
              </>
            ) : selectedIsCompleted ? (
              <button
                type="button"
                onClick={() => setConfirmRestartDate(selectedDate)}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-medium border flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-ink)',
                }}
              >
                <RotateCcw className="w-4 h-4" />
                重新挑战
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onStartDaily(selectedDate, false)}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <Play className="w-4 h-4 fill-current" />
                {selectedIsToday ? '开始游戏' : '开始补练'}
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Quiet unboxed streak strip below */}
      <div
        className="mt-8 pt-6 border-t grid grid-cols-2 md:grid-cols-4 gap-6"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>当前连胜</p>
          <p className="mt-1 text-2xl font-semibold font-display tabular-nums" style={{ color: 'var(--text-ink)' }}>
            {streaks.currentStreak} 天
          </p>
        </div>
        <div>
          <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>历史最长连胜</p>
          <p className="mt-1 text-2xl font-semibold font-display tabular-nums" style={{ color: 'var(--text-ink)' }}>
            {streaks.bestStreak} 天
          </p>
        </div>
        <div>
          <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>累计完成打卡</p>
          <p className="mt-1 text-2xl font-semibold font-display tabular-nums" style={{ color: 'var(--text-ink)' }}>
            {streaks.totalCompletedDaily} 题
          </p>
        </div>
        <div>
          <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>本月打卡率</p>
          <p className="mt-1 text-2xl font-semibold font-display tabular-nums" style={{ color: 'var(--text-ink)' }}>
            {calendarData.eligibleDays > 0
              ? `${Math.round((calendarData.completedCount / calendarData.eligibleDays) * 100)}%`
              : '0%'}
          </p>
        </div>
      </div>

      <ConfirmModal
        open={confirmRestartDate !== null}
        title="放弃当前进度并重新挑战？"
        description={
          selectedIsCompleted
            ? '将保留您的历史完成记录，并为您开启一局全新的计时重玩。'
            : '重新挑战会清空本局已填数字、笔记与计时，从初始盘面重新开始。'
        }
        primaryLabel="确认重新挑战"
        dangerPrimary={!selectedIsCompleted}
        onPrimary={() => {
          const target = confirmRestartDate;
          setConfirmRestartDate(null);
          if (target) onStartDaily(target, true);
        }}
        onClose={() => setConfirmRestartDate(null)}
      />
    </div>
  );
};
