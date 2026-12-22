import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppState, ToastOptions } from './types';
import { t } from './i18n/translations';
import { consumeLoadWarning, loadState, saveState } from './utils/storage';
import { normalizeDayState } from './utils/appState';
import { calculateFinishAt } from './utils/stats';
import { QUOTES } from './data/quotes';
import { useTodayStr } from './hooks/useTodayStr';
import { usePomodoroTimer } from './hooks/usePomodoroTimer';
import { useTaskActions } from './hooks/useTaskActions';
import { useDataActions } from './hooks/useDataActions';
import { SideDock } from './components/SideDock';
import { PomodoroTimer } from './components/PomodoroTimer';
import { TodoList } from './components/TodoList';
import { BottomDock } from './components/BottomDock';
import { StatsDashboard } from './components/StatsDashboard';
import { RecordingView } from './components/RecordingView';
import { SettingsModal } from './components/SettingsModal';
import { ResetPrompt } from './components/ResetPrompt';

export default function App() {
  const isObsMode = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('obs') === '1';
  }, []);

  const todayStr = useTodayStr();
  const [state, setState] = useState<AppState>(() => loadState());
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const commitState = useCallback((next: AppState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const [activeTab, setActiveTab] = useState<'focus' | 'stats'>('focus');
  const [isRecording, setIsRecording] = useState(isObsMode);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);
  const [resetPrompt, setResetPrompt] = useState<{ elapsedMinutes: number } | null>(null);
  const [quoteIdx, setQuoteIdx] = useState(() => Math.floor(Math.random() * QUOTES.length));
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, options?: ToastOptions) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({
      message,
      actionLabel: options?.actionLabel,
      onAction: options?.onAction,
    });
    toastTimerRef.current = window.setTimeout(() => setToast(null), options?.durationMs ?? 2600);
  }, []);

  const {
    mode,
    secondsLeft,
    isRunning,
    totalSeconds,
    toggleRun,
    requestReset,
    applyPendingReset,
    cancelPendingReset,
    changeMode,
    closeActiveFocus,
    resetToIdle,
    applySettings,
  } = usePomodoroTimer({
    initialSettings: state.settings,
    stateRef,
    commitState,
    showToast,
  });

  const isTaskLocked = mode === 'focus' && (isRunning || secondsLeft < totalSeconds);
  const isTaskLockedRef = useRef(isTaskLocked);
  useEffect(() => {
    isTaskLockedRef.current = isTaskLocked;
  }, [isTaskLocked]);

  const { addTask, toggleTask, updateTask, selectActive, deleteTask, newDay, copySummary } =
    useTaskActions({ stateRef, commitState, isTaskLockedRef, closeActiveFocus, showToast });

  const {
    saveSettings,
    addCategory,
    deleteCategory,
    exportBackupData,
    importBackup,
    clearAll,
    updateSessionMinutes,
    deleteSession,
    toggleTheme,
    toggleLanguage,
  } = useDataActions({
    stateRef,
    commitState,
    resetTimerToIdle: resetToIdle,
    applyTimerSettings: applySettings,
    showToast,
  });

  const lang = state.settings.language;
  const currentQuote = QUOTES[quoteIdx % QUOTES.length];
  const enteredFullscreenRef = useRef(false);
  const storageWarningRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(
      () => {
        setQuoteIdx((prev) => {
          if (QUOTES.length <= 1) return 0;
          let next = prev;
          while (next === prev) {
            next = Math.floor(Math.random() * QUOTES.length);
          }
          return next;
        });
      },
      5 * 60 * 1000
    );
    return () => window.clearInterval(id);
  }, []);

  // Keep daily counters in sync when the local date changes, even if the app sits idle.
  useEffect(() => {
    const normalized = normalizeDayState(stateRef.current, todayStr);
    if (normalized !== stateRef.current) {
      commitState(normalized);
    }
  }, [todayStr, commitState]);

  useEffect(() => {
    if (consumeLoadWarning() === 'corrupt_storage') {
      showToast(t(stateRef.current.settings.language, 'corruptStorageRecovered'));
    }
  }, [showToast]);

  // Persist state to localStorage and warn once if storage rejects writes (e.g. quota).
  useEffect(() => {
    const saved = saveState(state);
    if (saved) {
      storageWarningRef.current = false;
    } else if (!storageWarningRef.current) {
      storageWarningRef.current = true;
      showToast(t(state.settings.language, 'storageSaveFailed'));
    }
  }, [state, showToast]);

  // Apply theme, language, dynamic favicon, and OBS transparency on document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.settings.theme);
    document.documentElement.lang = state.settings.language;
    document.body.classList.toggle('obs-transparent', isObsMode);
    const isLight = state.settings.theme === 'light';
    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (favicon) {
      favicon.href = isLight ? './favicon-light.png' : './favicon-dark.png';
    }
    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (themeColor) {
      themeColor.content = isLight ? '#f7f7f7' : '#0a0a0a';
    }
    return () => {
      document.body.classList.remove('obs-transparent');
    };
  }, [state.settings.theme, state.settings.language, isObsMode]);

  // Keep the tab title in sync with the timer, whether running or paused.
  useEffect(() => {
    const m = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
    const s = String(secondsLeft % 60).padStart(2, '0');
    const label =
      mode === 'focus'
        ? t(lang, 'modeFocus')
        : mode === 'shortBreak'
          ? t(lang, 'modeShortBreak')
          : t(lang, 'modeLongBreak');
    document.title = `${m}:${s} · ${label} — Just Juanma`;
  }, [secondsLeft, mode, lang]);

  // Exit recording mode when user exits fullscreen (e.g., via Esc)
  useEffect(() => {
    function handleFullscreenChange() {
      if (!document.fullscreenElement && enteredFullscreenRef.current) {
        enteredFullscreenRef.current = false;
        setIsRecording(false);
      }
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const handleEnterRecording = useCallback(() => {
    setIsRecording(true);
    if (!isObsMode && !document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement
        .requestFullscreen()
        .then(() => {
          enteredFullscreenRef.current = true;
        })
        .catch(() => {
          // Browser blocked fullscreen — stay in recording view without crashing
        });
    }
  }, [isObsMode]);

  const handleExitRecording = useCallback(() => {
    enteredFullscreenRef.current = false;
    setIsRecording(false);
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {
        // Already exited or unsupported
      });
    }
  }, []);

  const handleResetRequest = useCallback(() => {
    const pending = requestReset();
    if (pending) setResetPrompt(pending);
  }, [requestReset]);

  const handleResetSave = useCallback(() => {
    applyPendingReset('save');
    setResetPrompt(null);
  }, [applyPendingReset]);

  const handleResetDiscard = useCallback(() => {
    applyPendingReset('discard');
    setResetPrompt(null);
  }, [applyPendingReset]);

  const handleResetContinue = useCallback(() => {
    cancelPendingReset();
    setResetPrompt(null);
  }, [cancelPendingReset]);

  // Keyboard shortcuts: Space (Play/Pause), R (Reset), Esc (Close tasks drawer)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (settingsOpen || resetPrompt || isRecording) return;
      if (e.key === 'Escape' && tasksOpen) {
        setTasksOpen(false);
        return;
      }
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (
        target?.closest(
          'button, a, [role="button"], [role="switch"], [role="tab"], [role="option"]'
        )
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        toggleRun();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleResetRequest();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen, resetPrompt, isRecording, tasksOpen, toggleRun, handleResetRequest]);

  const closeTasks = useCallback(() => setTasksOpen(false), []);
  const toggleTasks = useCallback(() => setTasksOpen((prev) => !prev), []);
  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  // Computed metrics for today
  const todaySessions = useMemo(
    () => state.sessions.filter((s) => s.date === todayStr && s.status === 'completed'),
    [state.sessions, todayStr]
  );
  const todayFocusMinutes = useMemo(
    () =>
      state.sessions
        .filter((s) => s.date === todayStr && s.actualMinutes > 0)
        .reduce((acc, s) => acc + s.actualMinutes, 0),
    [state.sessions, todayStr]
  );
  const blockNumber = (todaySessions.length % Math.max(1, state.settings.longBreakInterval)) + 1;
  const breakCounts =
    state.breakCountsToday.date === todayStr
      ? state.breakCountsToday
      : { date: todayStr, shortBreak: 0, longBreak: 0 };
  const activeTask = useMemo(
    () => state.tasks.find((task) => task.id === state.activeTaskId) ?? null,
    [state.tasks, state.activeTaskId]
  );
  const finishAt = useMemo(
    () => calculateFinishAt(state.tasks, state.settings, mode, secondsLeft, todaySessions.length),
    [state.tasks, state.settings, mode, secondsLeft, todaySessions.length]
  );

  if (isRecording) {
    return (
      <RecordingView
        isObsMode={isObsMode}
        mode={mode}
        secondsLeft={secondsLeft}
        totalSeconds={totalSeconds}
        isRunning={isRunning}
        blockNumber={blockNumber}
        settings={state.settings}
        theme={state.settings.theme}
        language={lang}
        tasks={state.tasks}
        activeTaskId={state.activeTaskId}
        todayMinutes={todayFocusMinutes}
        todayBlocks={todaySessions.length}
        quote={currentQuote}
        onToggleRun={toggleRun}
        onToggleTheme={toggleTheme}
        onExit={handleExitRecording}
      />
    );
  }

  return (
    <div className="app-shell">
      <SideDock
        activeTab={activeTab}
        theme={state.settings.theme}
        language={lang}
        onTabChange={setActiveTab}
        onEnterRecording={handleEnterRecording}
        onToggleTheme={toggleTheme}
        onToggleLanguage={toggleLanguage}
        onOpenSettings={openSettings}
      />

      <main className={`main-container ${activeTab === 'focus' ? 'focus-main' : 'stats-main'}`}>
        {activeTab === 'focus' ? (
          <PomodoroTimer
            mode={mode}
            secondsLeft={secondsLeft}
            totalSeconds={totalSeconds}
            isRunning={isRunning}
            blockNumber={blockNumber}
            settings={state.settings}
            language={lang}
            activeTask={activeTask}
            todayMinutes={todayFocusMinutes}
            finishAt={finishAt}
            quote={currentQuote}
            modeCounts={{
              focus: todaySessions.length,
              shortBreak: breakCounts.shortBreak,
              longBreak: breakCounts.longBreak,
            }}
            onModeChange={changeMode}
          />
        ) : (
          <StatsDashboard
            sessions={state.sessions}
            categories={state.categories}
            dailyGoalMinutes={state.settings.dailyGoalMinutes}
            language={lang}
            today={todayStr}
            onUpdateSessionMinutes={updateSessionMinutes}
            onDeleteSession={deleteSession}
          />
        )}
      </main>

      {activeTab === 'focus' && (
        <BottomDock
          isRunning={isRunning}
          tasksOpen={tasksOpen}
          language={lang}
          onToggleRun={toggleRun}
          onReset={handleResetRequest}
          onToggleTasks={toggleTasks}
        />
      )}

      <TodoList
        isOpen={tasksOpen}
        onClose={closeTasks}
        tasks={state.tasks}
        categories={state.categories}
        activeTaskId={state.activeTaskId}
        isTaskLocked={isTaskLocked}
        language={lang}
        onAddTask={addTask}
        onToggleTask={toggleTask}
        onSelectActive={selectActive}
        onUpdateTask={updateTask}
        onDeleteTask={deleteTask}
        onNewDay={newDay}
        onCopySummary={copySummary}
        onAddCategory={addCategory}
        onDeleteCategory={deleteCategory}
      />

      {activeTab !== 'focus' && (
        <footer className="app-footer">
          Learning, Growing, Becoming. — Just Juanma (@imjustjuanma)
        </footer>
      )}

      {settingsOpen && (
        <SettingsModal
          settings={state.settings}
          language={lang}
          onClose={closeSettings}
          onSaveSettings={saveSettings}
          onExportBackup={exportBackupData}
          onImportBackup={importBackup}
          onClearAll={clearAll}
        />
      )}

      {resetPrompt && (
        <ResetPrompt
          elapsedMinutes={resetPrompt.elapsedMinutes}
          language={lang}
          onSave={handleResetSave}
          onDiscard={handleResetDiscard}
          onContinue={handleResetContinue}
        />
      )}

      <div className="toast" role="status" aria-live="polite">
        {toast && (
          <>
            <span>{toast.message}</span>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  if (toastTimerRef.current) {
                    window.clearTimeout(toastTimerRef.current);
                  }
                  const action = toast.onAction;
                  setToast(null);
                  action?.();
                }}
              >
                {toast.actionLabel}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
