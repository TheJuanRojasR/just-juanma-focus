import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppSettings, AppState, SessionRecord, TimerMode } from './types';
import { t } from './i18n/translations';
import {
  createInitialState,
  exportBackup,
  getTodayStr,
  loadState,
  saveState,
  validateAndParseBackup,
} from './utils/storage';
import { playChime } from './utils/sound';
import { calculateFinishAt, generateYouTubeSummary } from './utils/stats';
import { generateDemoData } from './utils/demoData';
import { QUOTES } from './data/quotes';
import { SideDock } from './components/SideDock';
import { PomodoroTimer } from './components/PomodoroTimer';
import { TodoList } from './components/TodoList';
import { BottomDock } from './components/BottomDock';
import { StatsDashboard } from './components/StatsDashboard';
import { RecordingView } from './components/RecordingView';
import { SettingsModal } from './components/SettingsModal';

function getModeDurationSeconds(mode: TimerMode, settings: AppSettings): number {
  if (mode === 'focus') return settings.focusMinutes * 60;
  if (mode === 'shortBreak') return settings.shortBreakMinutes * 60;
  return settings.longBreakMinutes * 60;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const isObsMode = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('obs') === '1';
  }, []);

  const [state, setState] = useState<AppState>(() => loadState());
  const [activeTab, setActiveTab] = useState<'focus' | 'stats'>('focus');
  const [isRecording, setIsRecording] = useState(isObsMode);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [mode, setMode] = useState<TimerMode>('focus');
  const [secondsLeft, setSecondsLeft] = useState(() =>
    getModeDurationSeconds('focus', state.settings)
  );
  const [isRunning, setIsRunning] = useState(false);
  const [breakCountsToday, setBreakCountsToday] = useState({ shortBreak: 0, longBreak: 0 });
  const [quoteIdx, setQuoteIdx] = useState(() => Math.floor(Math.random() * QUOTES.length));

  useEffect(() => {
    const id = window.setInterval(() => {
      setQuoteIdx((prev) => {
        if (QUOTES.length <= 1) return 0;
        let next = prev;
        while (next === prev) {
          next = Math.floor(Math.random() * QUOTES.length);
        }
        return next;
      });
    }, 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, []);

  const currentQuote = QUOTES[quoteIdx % QUOTES.length];

  const sessionStartRef = useRef<Date | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const enteredFullscreenRef = useRef(false);

  const lang = state.settings.language;
  const totalSeconds = getModeDurationSeconds(mode, state.settings);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Persist state to localStorage
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Apply theme, dynamic favicon, and OBS transparency on document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.settings.theme);
    document.body.classList.toggle('obs-transparent', isObsMode);
    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (favicon) {
      favicon.href = state.settings.theme === 'light' ? './logo-light.png' : './logo-dark.png';
    }
    return () => {
      document.body.classList.remove('obs-transparent');
    };
  }, [state.settings.theme, isObsMode]);

  // Sync document title while running
  useEffect(() => {
    if (!isRunning) {
      document.title = 'Just Juanma — Focus';
      return;
    }
    const m = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
    const s = String(secondsLeft % 60).padStart(2, '0');
    const label =
      mode === 'focus'
        ? t(lang, 'modeFocus')
        : mode === 'shortBreak'
        ? t(lang, 'modeShortBreak')
        : t(lang, 'modeLongBreak');
    document.title = `${m}:${s} · ${label} — Just Juanma`;
  }, [isRunning, secondsLeft, mode, lang]);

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

  const recordSessionIfNeeded = useCallback(
    (status: 'completed' | 'cancelled', plannedMinutes: number, actualMinutes: number) => {
      const startDate = sessionStartRef.current ?? new Date(Date.now() - actualMinutes * 60000);
      const endDate = new Date();
      const dateStr = getTodayStr(endDate);

      setState((prev) => {
        const activeTask = prev.tasks.find((task) => task.id === prev.activeTaskId) ?? null;
        const record: SessionRecord = {
          id: makeId('sess'),
          date: dateStr,
          startedAt: startDate.toISOString(),
          endedAt: endDate.toISOString(),
          hourOfDay: startDate.getHours(),
          plannedMinutes,
          actualMinutes: Math.max(1, Math.round(actualMinutes)),
          status,
          taskId: activeTask?.id ?? null,
          taskTitle: activeTask?.title ?? null,
          categoryId: activeTask?.categoryId || null,
        };

        const isNewDay = prev.lastActiveDate !== dateStr;
        const prevBlocks = isNewDay ? 0 : prev.completedFocusBlocksToday;
        const nextBlocks = status === 'completed' ? prevBlocks + 1 : prevBlocks;

        const nextTasks =
          status === 'completed' && activeTask
            ? prev.tasks.map((task) =>
                task.id === activeTask.id
                  ? {
                      ...task,
                      completedPomodoros: task.completedPomodoros + 1,
                      completed: true,
                      completedAt: endDate.toISOString(),
                    }
                  : task
              )
            : prev.tasks;

        return {
          ...prev,
          tasks: nextTasks,
          sessions: [...prev.sessions, record],
          completedFocusBlocksToday: nextBlocks,
          lastActiveDate: dateStr,
        };
      });

      sessionStartRef.current = null;
    },
    []
  );

  const handleTimerComplete = useCallback(() => {
    const completedMode = mode;

    if (state.settings.soundEnabled) {
      playChime(completedMode === 'focus' ? 'focusEnd' : 'breakEnd', state.settings.soundVolume);
    }

    if (
      state.settings.notificationsEnabled &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      new Notification(
        completedMode === 'focus'
          ? t(lang, 'focusCompletedTitle')
          : t(lang, 'breakCompletedTitle'),
        {
          body:
            completedMode === 'focus'
              ? t(lang, 'focusCompletedBody')
              : t(lang, 'breakCompletedBody'),
        }
      );
    }

    if (completedMode === 'focus') {
      recordSessionIfNeeded('completed', state.settings.focusMinutes, state.settings.focusMinutes);
      showToast(t(lang, 'sessionCompletedNote'));

      const nextCompletedCount = state.completedFocusBlocksToday + 1;
      const shouldLongBreak =
        nextCompletedCount > 0 && nextCompletedCount % state.settings.longBreakInterval === 0;
      const nextMode: TimerMode = shouldLongBreak ? 'longBreak' : 'shortBreak';
      setMode(nextMode);
      setSecondsLeft(getModeDurationSeconds(nextMode, state.settings));
      setIsRunning(state.settings.autoStartBreaks);
      sessionStartRef.current = state.settings.autoStartBreaks ? new Date() : null;
    } else {
      setBreakCountsToday((prev) => ({
        ...prev,
        [completedMode]: prev[completedMode] + 1,
      }));
      setMode('focus');
      setSecondsLeft(getModeDurationSeconds('focus', state.settings));
      setIsRunning(state.settings.autoStartFocus);
      sessionStartRef.current = state.settings.autoStartFocus ? new Date() : null;
    }
  }, [mode, state.settings, state.completedFocusBlocksToday, lang, recordSessionIfNeeded, showToast]);

  // Countdown tick — keep fresh interval across auto-started mode transitions
  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, mode]);

  // Trigger completion when seconds hit 0
  const handledZeroRef = useRef(false);
  useEffect(() => {
    if (isRunning && secondsLeft === 0 && !handledZeroRef.current) {
      handledZeroRef.current = true;
      handleTimerComplete();
    } else if (secondsLeft > 0) {
      handledZeroRef.current = false;
    }
  }, [isRunning, secondsLeft, handleTimerComplete]);

  const logCancelledIfElapsed = useCallback(() => {
    if (mode !== 'focus') return;
    const elapsedSec = totalSeconds - secondsLeft;
    if (elapsedSec >= 60) {
      recordSessionIfNeeded('cancelled', state.settings.focusMinutes, Math.floor(elapsedSec / 60));
      showToast(t(lang, 'sessionCancelledNote'));
    } else {
      sessionStartRef.current = null;
    }
  }, [mode, totalSeconds, secondsLeft, recordSessionIfNeeded, state.settings.focusMinutes, showToast, lang]);

  const handleToggleRun = useCallback(() => {
    setIsRunning((prev) => {
      if (!prev && !sessionStartRef.current && mode === 'focus') {
        sessionStartRef.current = new Date();
      }
      return !prev;
    });
  }, [mode]);

  const handleReset = useCallback(() => {
    logCancelledIfElapsed();
    setIsRunning(false);
    setSecondsLeft(getModeDurationSeconds(mode, state.settings));
  }, [logCancelledIfElapsed, mode, state.settings]);

  const handleModeChange = useCallback(
    (nextMode: TimerMode) => {
      if (nextMode === mode) return;
      if (isRunning) {
        showToast(
          lang === 'es'
            ? 'Pausa el temporizador antes de cambiar de modo.'
            : 'Pause the timer before switching modes.'
        );
        return;
      }
      logCancelledIfElapsed();
      setIsRunning(false);
      sessionStartRef.current = null;
      setMode(nextMode);
      setSecondsLeft(getModeDurationSeconds(nextMode, state.settings));
    },
    [mode, isRunning, lang, logCancelledIfElapsed, state.settings, showToast]
  );

  // Keyboard shortcuts: Space (Play/Pause), R (Reset), Esc (Close tasks drawer)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (settingsOpen) return;
      if (e.key === 'Escape' && tasksOpen) {
        setTasksOpen(false);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleRun();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen, tasksOpen, handleToggleRun, handleReset]);

  // Task handlers
  const isTaskLocked = mode === 'focus' && (isRunning || secondsLeft < totalSeconds);

  function handleAddTask(title: string, categoryId: string, estimatedPomodoros: number) {
    const newTask = {
      id: makeId('task'),
      title,
      categoryId,
      estimatedPomodoros,
      completedPomodoros: 0,
      completed: false,
      createdAt: new Date().toISOString(),
      completedAt: null,
    };
    setState((prev) => ({
      ...prev,
      tasks: [newTask, ...prev.tasks],
      activeTaskId: isTaskLocked ? prev.activeTaskId : prev.activeTaskId ?? newTask.id,
    }));
  }

  function handleToggleTask(id: string) {
    if (isTaskLocked && id === state.activeTaskId) {
      showToast(
        lang === 'es'
          ? 'No puedes completar la tarea activa mientras el temporizador está en curso.'
          : 'Cannot complete the active task while the focus timer is in progress.'
      );
      return;
    }
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((task) =>
        task.id === id
          ? {
              ...task,
              completed: !task.completed,
              completedAt: !task.completed ? new Date().toISOString() : null,
            }
          : task
      ),
    }));
  }

  function handleUpdateTask(
    id: string,
    title: string,
    categoryId: string,
    estimatedPomodoros: number
  ) {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((task) =>
        task.id === id ? { ...task, title, categoryId, estimatedPomodoros } : task
      ),
    }));
  }

  function handleSelectActive(id: string | null) {
    if (isTaskLocked && id !== state.activeTaskId) {
      showToast(
        lang === 'es'
          ? 'No puedes cambiar ni quitar la tarea mientras el temporizador está en curso.'
          : 'Cannot switch or clear the task while the focus timer is in progress.'
      );
      return;
    }
    setState((prev) => ({ ...prev, activeTaskId: id }));
  }

  function handleDeleteTask(id: string) {
    if (isTaskLocked && id === state.activeTaskId) {
      showToast(
        lang === 'es'
          ? 'No puedes eliminar la tarea activa mientras el temporizador está en curso.'
          : 'Cannot delete the active task while the focus timer is in progress.'
      );
      return;
    }
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((task) => task.id !== id),
      activeTaskId: prev.activeTaskId === id ? null : prev.activeTaskId,
    }));
  }

  function handleNewDay() {
    if (isTaskLocked) {
      showToast(
        lang === 'es'
          ? 'Termina o reinicia el bloque antes de iniciar un nuevo día.'
          : 'Finish or reset the current block before starting a new day.'
      );
      return;
    }
    setState((prev) => {
      const remaining = prev.tasks.filter((task) => !task.completed);
      const activeStillExists = remaining.some((task) => task.id === prev.activeTaskId);
      return {
        ...prev,
        tasks: remaining,
        activeTaskId: activeStillExists ? prev.activeTaskId : remaining[0]?.id ?? null,
      };
    });
  }

  async function handleCopySummary() {
    const text = generateYouTubeSummary(
      getTodayStr(),
      state.sessions,
      state.tasks,
      state.categories,
      lang
    );
    try {
      await navigator.clipboard.writeText(text);
      showToast(t(lang, 'summaryCopied'));
    } catch {
      showToast(t(lang, 'copyFailed'));
    }
  }

  // Settings / Categories / Data handlers
  function handleSaveSettings(next: AppSettings) {
    setState((prev) => ({ ...prev, settings: next }));
    if (!isRunning) {
      setSecondsLeft(getModeDurationSeconds(mode, next));
    }
  }

  function handleAddCategory(name: string): boolean {
    const exists = state.categories.some((c) => c.name.toLowerCase() === name.toLowerCase());
    if (exists) return false;
    const cat = { id: makeId('cat'), name, isDefault: false };
    setState((prev) => ({ ...prev, categories: [...prev.categories, cat] }));
    return true;
  }

  function handleDeleteCategory(id: string) {
    const hasTasks = state.tasks.some((task) => task.categoryId === id);
    if (hasTasks) {
      showToast(
        lang === 'es'
          ? 'No puedes eliminar una etiqueta con tareas asignadas.'
          : 'Cannot delete a tag that has assigned tasks.'
      );
      return;
    }
    setState((prev) => {
      if (prev.tasks.some((task) => task.categoryId === id)) return prev;
      return {
        ...prev,
        categories: prev.categories.filter((c) => c.id !== id),
      };
    });
  }

  function handleImportBackup(jsonText: string) {
    const result = validateAndParseBackup(jsonText);
    if (!result.ok) return { ok: false as const };
    setState(result.state);
    setIsRunning(false);
    sessionStartRef.current = null;
    setSecondsLeft(getModeDurationSeconds(mode, result.state.settings));
    return {
      ok: true as const,
      sessions: result.state.sessions.length,
      tasks: result.state.tasks.length,
    };
  }

  function handleLoadDemo() {
    const demo = generateDemoData();
    const today = getTodayStr();
    const todayBlocks = demo.sessions.filter(
      (s) => s.date === today && s.status === 'completed'
    ).length;
    setState((prev) => ({
      ...prev,
      sessions: demo.sessions,
      tasks: demo.tasks,
      activeTaskId: demo.tasks[0]?.id ?? null,
      completedFocusBlocksToday: todayBlocks,
      lastActiveDate: today,
    }));
  }

  function handleClearAll() {
    const fresh = createInitialState();
    setState((prev) => ({
      ...fresh,
      settings: { ...fresh.settings, theme: prev.settings.theme, language: prev.settings.language },
    }));
    setIsRunning(false);
    sessionStartRef.current = null;
    setMode('focus');
    setSecondsLeft(fresh.settings.focusMinutes * 60);
  }

  // Computed metrics for today
  const todayStr = getTodayStr();
  const todaySessions = useMemo(
    () => state.sessions.filter((s) => s.date === todayStr && s.status === 'completed'),
    [state.sessions, todayStr]
  );
  const todayMinutes = useMemo(
    () => todaySessions.reduce((acc, s) => acc + s.actualMinutes, 0),
    [todaySessions]
  );
  const blockNumber =
    (state.completedFocusBlocksToday % Math.max(1, state.settings.longBreakInterval)) + 1;
  const activeTask = useMemo(
    () => state.tasks.find((task) => task.id === state.activeTaskId) ?? null,
    [state.tasks, state.activeTaskId]
  );
  const finishAt = useMemo(
    () => calculateFinishAt(state.tasks, state.settings, mode, secondsLeft),
    [state.tasks, state.settings, mode, secondsLeft]
  );

  const handleToggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
      },
    }));
  }, []);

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
        todayMinutes={todayMinutes}
        todayBlocks={todaySessions.length}
        quote={currentQuote}
        onToggleRun={handleToggleRun}
        onToggleTheme={handleToggleTheme}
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
        onToggleTheme={handleToggleTheme}
        onToggleLanguage={() =>
          setState((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              language: prev.settings.language === 'es' ? 'en' : 'es',
            },
          }))
        }
        onOpenSettings={() => setSettingsOpen(true)}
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
            todayMinutes={todayMinutes}
            finishAt={finishAt}
            quote={currentQuote}
            modeCounts={{
              focus: todaySessions.length,
              shortBreak: breakCountsToday.shortBreak,
              longBreak: breakCountsToday.longBreak,
            }}
            onModeChange={handleModeChange}
          />
        ) : (
          <StatsDashboard
            sessions={state.sessions}
            categories={state.categories}
            dailyGoalMinutes={state.settings.dailyGoalMinutes}
            language={lang}
          />
        )}
      </main>

      {activeTab === 'focus' && (
        <BottomDock
          isRunning={isRunning}
          tasksOpen={tasksOpen}
          language={lang}
          onToggleRun={handleToggleRun}
          onReset={handleReset}
          onToggleTasks={() => setTasksOpen((prev) => !prev)}
        />
      )}

      <TodoList
        isOpen={tasksOpen}
        onClose={() => setTasksOpen(false)}
        tasks={state.tasks}
        categories={state.categories}
        activeTaskId={state.activeTaskId}
        isTaskLocked={isTaskLocked}
        language={lang}
        onAddTask={handleAddTask}
        onToggleTask={handleToggleTask}
        onSelectActive={handleSelectActive}
        onUpdateTask={handleUpdateTask}
        onDeleteTask={handleDeleteTask}
        onNewDay={handleNewDay}
        onCopySummary={handleCopySummary}
        onAddCategory={handleAddCategory}
        onDeleteCategory={handleDeleteCategory}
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
          onClose={() => setSettingsOpen(false)}
          onSaveSettings={handleSaveSettings}
          onExportBackup={() => exportBackup(state)}
          onImportBackup={handleImportBackup}
          onLoadDemo={handleLoadDemo}
          onClearAll={handleClearAll}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
