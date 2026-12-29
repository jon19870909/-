import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type BankManifest,
  type Difficulty,
  type ProgressEntry,
  type PuzzleRecord,
  type SavedGame,
  type TabId,
  type UserSettings,
} from './shared/types';
import {
  calculateDailyStreaks,
  getTodayKey,
  isReminderDue,
} from './shared/sudokuRules';
import {
  clearAllLocalData,
  DEFAULT_SETTINGS,
  loadCachedManifest,
  loadDismissedReminderDate,
  loadProgressMap,
  loadSavedGames,
  loadSettings,
  saveDismissedReminderDate,
  saveProgressMap,
  saveSavedGames,
  saveSettings,
} from './utils/storage';
import {
  fetchBankStatus,
  fetchDailyPuzzle,
  fetchLibraryPuzzle,
  triggerBankUpdate,
} from './utils/api';
import { BottomMobileNav, TopDesktopBar } from './components/Navigation';
import { DailyView } from './components/DailyView';
import { LevelHubView } from './components/LevelHubView';
import { SettingsView } from './components/SettingsView';
import { GameBoardView } from './components/GameBoardView';
import { BOARD_THEMES } from './utils/themes';
import { useOnlineStatus } from './utils/usePWAInstall';

function createFreshSession(puzzle: PuzzleRecord): SavedGame {
  return {
    puzzleId: puzzle.id,
    puzzleSnapshot: puzzle,
    board: puzzle.puzzle.slice(),
    notes: Array.from({ length: 81 }, () => []),
    history: [],
    elapsedSeconds: 0,
    mistakes: 0,
    hintsUsed: 0,
    status: 'playing',
    ignoreMistakeLimit: false,
    updatedAt: new Date().toISOString(),
  };
}

export default function App() {
  const todayKey = getTodayKey();
  const [activeTab, setActiveTab] = useState<TabId>('daily');
  const [selectedDailyDate, setSelectedDailyDate] = useState<string>(todayKey);
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [savedGames, setSavedGames] = useState<Record<string, SavedGame>>(() => loadSavedGames());
  const [progressMap, setProgressMap] = useState<Record<string, ProgressEntry>>(() => loadProgressMap());
  const [manifest, setManifest] = useState<BankManifest>(() => loadCachedManifest());
  const [bankOnline, setBankOnline] = useState(true);
  const [isUpdatingBank, setIsUpdatingBank] = useState(false);
  const [bankUpdateMessage, setBankUpdateMessage] = useState<string | null>(null);
  const [dismissedReminderDate, setDismissedReminderDate] = useState<string | null>(() =>
    loadDismissedReminderDate()
  );

  const activeGameIdState = useState<string | null>(null);
  const activeGameId = activeGameIdState[0];
  const setActiveGameId = activeGameIdState[1];
  const isOnline = useOnlineStatus();
  const [isLoadingPuzzle, setIsLoadingPuzzle] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const autostartHandledRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2600);
  }, []);

  // Apply board color theme, Tailwind dark class & Android status bar theme-color
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    if (settings.theme === 'night') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const themeObj = BOARD_THEMES.find((t) => t.id === settings.theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme && themeObj) {
      metaTheme.setAttribute('content', themeObj.swatches.canvas);
    }
  }, [settings.theme]);

  // Persist changes
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveSavedGames(savedGames);
  }, [savedGames]);

  useEffect(() => {
    saveProgressMap(progressMap);
  }, [progressMap]);

  // Sync bank manifest on mount
  useEffect(() => {
    let active = true;
    fetchBankStatus(manifest).then((res) => {
      if (!active) return;
      setManifest(res.manifest);
      setBankOnline(res.online);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpdateSettings = useCallback((partial: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleStartDaily = useCallback(
    async (dateKey: string, restart = false) => {
      const id = `daily:${dateKey}`;
      const existing = savedGames[id];
      if (!restart && existing && existing.status !== 'completed') {
        setActiveGameId(id);
        return;
      }

      setIsLoadingPuzzle(true);
      const { puzzle, fromServer } = await fetchDailyPuzzle(dateKey, manifest);
      setIsLoadingPuzzle(false);
      if (!fromServer) {
        setBankOnline(false);
      }

      const fresh = createFreshSession(puzzle);
      setSavedGames((prev) => ({ ...prev, [id]: fresh }));
      setActiveGameId(id);
      if (restart) {
        showToast('已重置本局，重新开始挑战');
      }
    },
    [savedGames, manifest, showToast]
  );

  // Optional ?autostart=1 shortcut for direct gameplay entry
  useEffect(() => {
    if (autostartHandledRef.current) return;
    autostartHandledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      handleStartDaily(todayKey, false);
    }
  }, [handleStartDaily, todayKey]);

  const handleStartLibraryPuzzle = useCallback(
    async (
      mode: 'classic' | 'killer',
      difficulty: Difficulty,
      index: number,
      restart = false
    ) => {
      const id = `${mode}:${difficulty}:${index}`;
      const existing = savedGames[id];
      if (!restart && existing && existing.status !== 'completed') {
        setActiveGameId(id);
        return;
      }

      setIsLoadingPuzzle(true);
      const { puzzle, fromServer } = await fetchLibraryPuzzle(mode, difficulty, index, manifest);
      setIsLoadingPuzzle(false);
      if (!fromServer) {
        setBankOnline(false);
      }

      const fresh = createFreshSession(puzzle);
      setSavedGames((prev) => ({ ...prev, [id]: fresh }));
      setActiveGameId(id);
      if (restart) {
        showToast('已重置本局，重新开始挑战');
      }
    },
    [savedGames, manifest, showToast]
  );

  const handleResumeSaved = useCallback((puzzleId: string) => {
    setActiveGameId(puzzleId);
  }, []);

  const handleUpdateSession = useCallback((next: SavedGame) => {
    setSavedGames((prev) => ({ ...prev, [next.puzzleId]: next }));
  }, []);

  const handleCompleteSession = useCallback(
    (completed: SavedGame) => {
      setSavedGames((prev) => ({ ...prev, [completed.puzzleId]: completed }));
      const p = completed.puzzleSnapshot;
      setProgressMap((prev) => {
        const existing = prev[p.id];
        const bestTimeSeconds =
          existing?.bestTimeSeconds !== undefined
            ? Math.min(existing.bestTimeSeconds, completed.elapsedSeconds)
            : completed.elapsedSeconds;
        return {
          ...prev,
          [p.id]: {
            puzzleId: p.id,
            mode: p.mode,
            difficulty: p.difficulty,
            date: p.date,
            index: p.index,
            status: 'completed',
            bestTimeSeconds,
            mistakes: completed.mistakes,
            hintsUsed: completed.hintsUsed,
            completedAt: new Date().toISOString(),
          },
        };
      });
    },
    []
  );

  const handleRestartActiveSession = useCallback(() => {
    if (!activeGameId) return;
    const current = savedGames[activeGameId];
    if (!current) return;
    const fresh = createFreshSession(current.puzzleSnapshot);
    setSavedGames((prev) => ({ ...prev, [activeGameId]: fresh }));
    showToast('已清空本局进度，重新开始');
  }, [activeGameId, savedGames, showToast]);

  const handleBackFromGame = useCallback(() => {
    if (activeGameId && savedGames[activeGameId]?.status === 'paused') {
      setSavedGames((prev) => ({
        ...prev,
        [activeGameId]: {
          ...prev[activeGameId],
          status: 'playing',
        },
      }));
    }
    setActiveGameId(null);
  }, [activeGameId, savedGames]);

  const handleNextPuzzle = useCallback(() => {
    if (!activeGameId) return;
    const current = savedGames[activeGameId];
    if (!current) return;
    const p = current.puzzleSnapshot;
    if (p.mode !== 'daily' && typeof p.index === 'number' && p.index < 500) {
      handleStartLibraryPuzzle(p.mode, p.difficulty, p.index + 1, false);
    }
  }, [activeGameId, savedGames, handleStartLibraryPuzzle]);

  const handleCheckBankUpdate = useCallback(
    async (force = false) => {
      setIsUpdatingBank(true);
      setBankUpdateMessage(null);
      const res = await triggerBankUpdate(manifest, force);
      setIsUpdatingBank(false);
      setManifest(res.manifest);
      setBankOnline(res.online);
      setBankUpdateMessage(res.message);
      showToast(res.message);
    },
    [manifest, showToast]
  );

  const handleResetAllData = useCallback(() => {
    clearAllLocalData();
    setSettings(DEFAULT_SETTINGS);
    setSavedGames({});
    setProgressMap({});
    setDismissedReminderDate(null);
    setActiveGameId(null);
    showToast('已重置本机所有进度与设置');
  }, [showToast]);

  const todayPuzzleId = `daily:${todayKey}`;
  const todayCompleted = progressMap[todayPuzzleId]?.status === 'completed';
  const hasActiveDailyResume =
    !todayCompleted &&
    Boolean(savedGames[todayPuzzleId] && savedGames[todayPuzzleId].status !== 'completed');

  const showReminderBanner =
    dismissedReminderDate !== todayKey &&
    isReminderDue(settings.dailyReminderEnabled, settings.dailyReminderTime, todayCompleted);

  const activeSession = activeGameId ? savedGames[activeGameId] ?? null : null;

  const streakCount = useMemo(
    () => calculateDailyStreaks(progressMap, todayKey).currentStreak,
    [progressMap, todayKey]
  );

  return (
    <div className="min-h-[100dvh]" style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-ink)' }}>
      {activeSession ? (
        <GameBoardView
          session={activeSession}
          settings={settings}
          onUpdateSession={handleUpdateSession}
          onCompleteSession={handleCompleteSession}
          onRestartSession={handleRestartActiveSession}
          onNextPuzzle={
            activeSession.puzzleSnapshot.mode !== 'daily' ? handleNextPuzzle : undefined
          }
          onBack={handleBackFromGame}
          streakAfterComplete={streakCount}
        />
      ) : (
        <>
          <TopDesktopBar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            hasActiveDailyResume={hasActiveDailyResume}
            onQuickDailyAction={() => {
              setSelectedDailyDate(todayKey);
              handleStartDaily(todayKey, false);
            }}
          />

          {/* Subtle Mobile Top Wordmark */}
          <header
            className="md:hidden sticky top-0 z-30 h-12 px-4 border-b backdrop-blur-md flex items-center justify-between"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 92%, transparent)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <span className="font-display text-lg font-semibold" style={{ color: 'var(--text-ink)' }}>
              砚纸数独
            </span>
            <span className="text-xs font-mono-num" style={{ color: 'var(--text-subtle)' }}>
              {manifest.version}
            </span>
          </header>

          <main>
            {activeTab === 'daily' && (
              <DailyView
                progressMap={progressMap}
                savedGames={savedGames}
                selectedDate={selectedDailyDate}
                onSelectDate={setSelectedDailyDate}
                onStartDaily={handleStartDaily}
                onResumeSaved={handleResumeSaved}
                showReminderBanner={showReminderBanner}
                reminderTime={settings.dailyReminderTime}
                onDismissReminder={() => {
                  setDismissedReminderDate(todayKey);
                  saveDismissedReminderDate(todayKey);
                }}
                onGoToTodayAndStart={() => {
                  setSelectedDailyDate(todayKey);
                  handleStartDaily(todayKey, false);
                }}
                bankVersion={manifest.version}
              />
            )}

            {activeTab === 'classic' && (
              <LevelHubView
                mode="classic"
                progressMap={progressMap}
                savedGames={savedGames}
                bankVersion={manifest.version}
                onStartPuzzle={handleStartLibraryPuzzle}
                onResumeSaved={handleResumeSaved}
              />
            )}

            {activeTab === 'killer' && (
              <LevelHubView
                mode="killer"
                progressMap={progressMap}
                savedGames={savedGames}
                bankVersion={manifest.version}
                onStartPuzzle={handleStartLibraryPuzzle}
                onResumeSaved={handleResumeSaved}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                settings={settings}
                onUpdateSettings={handleUpdateSettings}
                manifest={manifest}
                bankOnline={bankOnline}
                isUpdatingBank={isUpdatingBank}
                bankUpdateMessage={bankUpdateMessage}
                onCheckBankUpdate={handleCheckBankUpdate}
                progressMap={progressMap}
                onResetAllData={handleResetAllData}
              />
            )}
          </main>

          <BottomMobileNav activeTab={activeTab} onSelectTab={setActiveTab} />
        </>
      )}

      {/* Subtle Loading Indicator when fetching puzzle */}
      {isLoadingPuzzle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-[1px]"
          aria-live="polite"
        >
          <div
            className="px-5 py-3 rounded-xl border text-sm font-medium"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-ink)',
              boxShadow: 'var(--shadow-soft)',
            }}
          >
            正在加载题目…
          </div>
        </div>
      )}

      {/* Subtle Offline Connectivity Banner */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-4 z-40 px-3.5 py-2 rounded-xl border text-xs font-medium"
          style={{
            backgroundColor: 'var(--hint-soft)',
            borderColor: 'color-mix(in srgb, var(--hint) 40%, transparent)',
            color: 'var(--hint)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          离线模式 · 已使用本地缓存题库与进度
        </div>
      )}

      {/* Transient Toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-14 md:top-auto md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl text-xs font-medium animate-pop whitespace-nowrap"
          style={{
            backgroundColor: 'var(--text-ink)',
            color: 'var(--bg-surface)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
          }}
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
