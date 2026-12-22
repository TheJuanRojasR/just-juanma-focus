import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppSettings, AppState, ToastOptions, TimerMode, TimerState } from '../types';
import { t } from '../i18n/translations';
import { recordBreakCompletion, recordFocusSession } from '../utils/appState';
import { makeId } from '../utils/id';
import { playChime } from '../utils/sound';
import {
  createIdleTimer,
  getModeDurationSeconds,
  getRemainingSeconds,
  loadTimerState,
  saveTimerState,
} from '../utils/timer';

interface UsePomodoroTimerOptions {
  initialSettings: AppSettings;
  stateRef: { current: AppState };
  commitState: (next: AppState) => void;
  showToast: (message: string, options?: ToastOptions) => void;
}

export function usePomodoroTimer({
  initialSettings,
  stateRef,
  commitState,
  showToast,
}: UsePomodoroTimerOptions) {
  const [timer, setTimer] = useState<TimerState>(() => loadTimerState(initialSettings));
  const timerRef = useRef(timer);
  useEffect(() => {
    timerRef.current = timer;
  }, [timer]);

  // Persist the timer snapshot. While running, remaining time is derived from endsAt,
  // so we only persist on phase/pause/resume transitions instead of every tick.
  const persistedSeconds = timer.isRunning ? null : timer.secondsLeft;
  useEffect(() => {
    saveTimerState(timerRef.current);
  }, [
    timer.mode,
    timer.isRunning,
    timer.endsAt,
    timer.phaseDurationSeconds,
    timer.sessionStartedAt,
    persistedSeconds,
  ]);

  const completedEndsAtRef = useRef<number | null>(null);
  const pendingResetRef = useRef<{
    timer: TimerState;
    nowMs: number;
    wasRunning: boolean;
  } | null>(null);

  const logCancelledIfElapsed = useCallback(
    (snapshot: TimerState) => {
      if (snapshot.mode !== 'focus') return;
      const nowMs = Date.now();
      const remaining = getRemainingSeconds(snapshot, nowMs);
      const elapsedSeconds = snapshot.phaseDurationSeconds - remaining;
      if (elapsedSeconds < 60) return;

      const endedAt = new Date(nowMs);
      const startedAt = snapshot.sessionStartedAt
        ? new Date(snapshot.sessionStartedAt)
        : new Date(nowMs - elapsedSeconds * 1000);
      const updated = recordFocusSession(
        stateRef.current,
        {
          id: makeId('sess'),
          startedAt,
          endedAt,
          plannedMinutes: Math.max(1, Math.round(snapshot.phaseDurationSeconds / 60)),
          actualMinutes: Math.max(1, Math.floor(elapsedSeconds / 60)),
          status: 'cancelled',
        },
        endedAt
      );
      commitState(updated);
      showToast(t(updated.settings.language, 'sessionCancelledNote'));
    },
    [stateRef, commitState, showToast]
  );

  const handleTimerComplete = useCallback(
    (snapshot: TimerState, endedAt: Date) => {
      const current = stateRef.current;
      const settings = current.settings;
      const completedMode = snapshot.mode;

      if (settings.soundEnabled) {
        playChime(completedMode === 'focus' ? 'focusEnd' : 'breakEnd', settings.soundVolume);
      }

      if (
        settings.notificationsEnabled &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        new Notification(
          completedMode === 'focus'
            ? t(settings.language, 'focusCompletedTitle')
            : t(settings.language, 'breakCompletedTitle'),
          {
            body:
              completedMode === 'focus'
                ? t(settings.language, 'focusCompletedBody')
                : t(settings.language, 'breakCompletedBody'),
          }
        );
      }

      const startNextPhase = (nextMode: TimerMode, autoStart: boolean) => {
        const duration = getModeDurationSeconds(nextMode, settings);
        const now = Date.now();
        const nextTimer: TimerState = {
          mode: nextMode,
          secondsLeft: duration,
          phaseDurationSeconds: duration,
          isRunning: autoStart,
          endsAt: autoStart ? now + duration * 1000 : null,
          sessionStartedAt: nextMode === 'focus' && autoStart ? new Date(now).toISOString() : null,
        };
        timerRef.current = nextTimer;
        setTimer(nextTimer);
      };

      if (completedMode === 'focus') {
        const plannedMinutes = Math.max(1, Math.round(snapshot.phaseDurationSeconds / 60));
        const startedAt = snapshot.sessionStartedAt
          ? new Date(snapshot.sessionStartedAt)
          : new Date(endedAt.getTime() - snapshot.phaseDurationSeconds * 1000);
        const activeBefore = current.tasks.find((task) => task.id === current.activeTaskId) ?? null;
        const updated = recordFocusSession(
          current,
          {
            id: makeId('sess'),
            startedAt,
            endedAt,
            plannedMinutes,
            actualMinutes: plannedMinutes,
            status: 'completed',
          },
          new Date()
        );
        commitState(updated);
        const activeAfter = activeBefore
          ? (updated.tasks.find((task) => task.id === activeBefore.id) ?? null)
          : null;
        const justAutoCompleted = Boolean(
          activeBefore && !activeBefore.completed && activeAfter?.completed
        );
        showToast(
          justAutoCompleted && activeBefore
            ? t(settings.language, 'taskAutoCompletedNote', { title: activeBefore.title })
            : t(settings.language, 'sessionCompletedNote')
        );

        const interval = Math.max(1, updated.settings.longBreakInterval);
        const shouldLongBreak =
          updated.completedFocusBlocksToday > 0 &&
          updated.completedFocusBlocksToday % interval === 0;
        startNextPhase(shouldLongBreak ? 'longBreak' : 'shortBreak', settings.autoStartBreaks);
      } else {
        const updated = recordBreakCompletion(current, completedMode, new Date());
        commitState(updated);
        startNextPhase('focus', settings.autoStartFocus);
      }
    },
    [stateRef, commitState, showToast]
  );

  // Countdown driven by a real end timestamp so background throttling cannot drift it.
  useEffect(() => {
    if (!timer.isRunning || timer.endsAt === null) return;
    const endsAt = timer.endsAt;
    const duration = timer.phaseDurationSeconds;

    const update = () => {
      const remaining = Math.max(0, Math.min(duration, Math.ceil((endsAt - Date.now()) / 1000)));
      setTimer((prev) => {
        if (!prev.isRunning || prev.endsAt !== endsAt || prev.secondsLeft === remaining) {
          return prev;
        }
        return { ...prev, secondsLeft: remaining };
      });
    };

    update();
    const id = window.setInterval(update, 250);
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, [timer.isRunning, timer.endsAt, timer.phaseDurationSeconds]);

  // Trigger completion once when the phase reaches zero (or on resume after expiry).
  useEffect(() => {
    if (!timer.isRunning || timer.endsAt === null || timer.secondsLeft > 0) return;
    if (completedEndsAtRef.current === timer.endsAt) return;
    completedEndsAtRef.current = timer.endsAt;
    handleTimerComplete(timer, new Date(timer.endsAt));
  }, [timer, handleTimerComplete]);

  // Keep the screen awake while a focus block is running.
  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as Navigator & {
      wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> };
    };
    if (!nav.wakeLock) return;

    let active = true;
    let requesting = false;
    let sentinel: { release(): Promise<void> } | null = null;

    const release = () => {
      if (!sentinel) return;
      const current = sentinel;
      sentinel = null;
      void current.release().catch(() => {});
    };

    const request = async () => {
      if (!active || requesting || sentinel) return;
      if (!timer.isRunning || timer.mode !== 'focus') return;
      if (document.visibilityState !== 'visible') return;
      requesting = true;
      try {
        const lock = await nav.wakeLock?.request('screen');
        if (!lock) return;
        if (!active || !timer.isRunning || timer.mode !== 'focus') {
          void lock.release().catch(() => {});
          return;
        }
        sentinel = lock;
      } catch {
        // Wake Lock can be denied by permissions, battery saver, or insecure contexts.
      } finally {
        requesting = false;
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void request();
      } else {
        release();
      }
    };

    if (timer.isRunning && timer.mode === 'focus') {
      void request();
    } else {
      release();
    }

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      release();
    };
  }, [timer.isRunning, timer.mode]);

  const toggleRun = useCallback(() => {
    setTimer((prev) => {
      const now = Date.now();
      if (prev.isRunning) {
        const remaining =
          prev.endsAt !== null
            ? Math.max(
                0,
                Math.min(prev.phaseDurationSeconds, Math.ceil((prev.endsAt - now) / 1000))
              )
            : prev.secondsLeft;
        if (remaining <= 0) return prev;
        return { ...prev, isRunning: false, endsAt: null, secondsLeft: remaining };
      }

      if (prev.secondsLeft <= 0) return prev;
      return {
        ...prev,
        isRunning: true,
        endsAt: now + prev.secondsLeft * 1000,
        sessionStartedAt:
          prev.mode === 'focus' && !prev.sessionStartedAt
            ? new Date(now).toISOString()
            : prev.sessionStartedAt,
      };
    });
  }, []);

  const resetTimerToFull = useCallback((mode: TimerMode, settings: AppSettings) => {
    const duration = getModeDurationSeconds(mode, settings);
    const next: TimerState = {
      mode,
      secondsLeft: duration,
      phaseDurationSeconds: duration,
      isRunning: false,
      endsAt: null,
      sessionStartedAt: null,
    };
    completedEndsAtRef.current = null;
    timerRef.current = next;
    setTimer(next);
  }, []);

  const requestReset = useCallback((): { elapsedMinutes: number } | null => {
    const current = timerRef.current;
    const nowMs = Date.now();
    const remaining = getRemainingSeconds(current, nowMs);
    const elapsedSeconds = current.phaseDurationSeconds - remaining;

    if (current.mode === 'focus' && elapsedSeconds >= 60) {
      const wasRunning = current.isRunning;
      const paused: TimerState = {
        ...current,
        isRunning: false,
        endsAt: null,
        secondsLeft: remaining,
      };
      timerRef.current = paused;
      setTimer(paused);
      pendingResetRef.current = { timer: paused, nowMs, wasRunning };
      return { elapsedMinutes: Math.max(1, Math.floor(elapsedSeconds / 60)) };
    }

    pendingResetRef.current = null;
    resetTimerToFull(current.mode, stateRef.current.settings);
    return null;
  }, [resetTimerToFull, stateRef]);

  const applyPendingReset = useCallback(
    (choice: 'save' | 'discard') => {
      const pending = pendingResetRef.current;
      if (!pending) return;
      pendingResetRef.current = null;
      const snapshot = pending.timer;

      if (choice === 'save') {
        const elapsedSeconds =
          snapshot.phaseDurationSeconds - getRemainingSeconds(snapshot, pending.nowMs);
        const actualMinutes = Math.max(1, Math.floor(elapsedSeconds / 60));
        const endedAt = new Date(pending.nowMs);
        const startedAt = snapshot.sessionStartedAt
          ? new Date(snapshot.sessionStartedAt)
          : new Date(pending.nowMs - elapsedSeconds * 1000);
        const updated = recordFocusSession(
          stateRef.current,
          {
            id: makeId('sess'),
            startedAt,
            endedAt,
            plannedMinutes: Math.max(1, Math.round(snapshot.phaseDurationSeconds / 60)),
            actualMinutes,
            status: 'cancelled',
          },
          endedAt
        );
        commitState(updated);
        showToast(t(updated.settings.language, 'partialSessionSaved', { minutes: actualMinutes }));
      }

      resetTimerToFull(snapshot.mode, stateRef.current.settings);
    },
    [stateRef, commitState, showToast, resetTimerToFull]
  );

  const cancelPendingReset = useCallback(() => {
    const pending = pendingResetRef.current;
    if (!pending) return;
    pendingResetRef.current = null;
    if (!pending.wasRunning) return;

    const paused = timerRef.current;
    if (
      paused.mode !== pending.timer.mode ||
      paused.sessionStartedAt !== pending.timer.sessionStartedAt
    ) {
      return;
    }
    const resumed: TimerState = {
      ...paused,
      isRunning: true,
      endsAt: Date.now() + paused.secondsLeft * 1000,
    };
    timerRef.current = resumed;
    setTimer(resumed);
  }, []);

  const changeMode = useCallback(
    (nextMode: TimerMode) => {
      const current = timerRef.current;
      if (nextMode === current.mode) return;
      if (current.isRunning) {
        showToast(t(stateRef.current.settings.language, 'pauseBeforeModeChange'));
        return;
      }
      logCancelledIfElapsed(current);
      const duration = getModeDurationSeconds(nextMode, stateRef.current.settings);
      const next: TimerState = {
        mode: nextMode,
        secondsLeft: duration,
        phaseDurationSeconds: duration,
        isRunning: false,
        endsAt: null,
        sessionStartedAt: null,
      };
      timerRef.current = next;
      setTimer(next);
    },
    [logCancelledIfElapsed, showToast, stateRef]
  );

  // Closes the current focus block early (saving partial minutes when >= 1 min),
  // resets the timer to a fresh focus phase and returns the minutes recorded.
  const closeActiveFocus = useCallback((): number => {
    const currentTimer = timerRef.current;
    if (currentTimer.mode !== 'focus') return 0;

    const nowMs = Date.now();
    const remaining = getRemainingSeconds(currentTimer, nowMs);
    const elapsedSeconds = currentTimer.phaseDurationSeconds - remaining;
    let recordedMinutes = 0;

    if (elapsedSeconds >= 60) {
      const endedAt = new Date(nowMs);
      const startedAt = currentTimer.sessionStartedAt
        ? new Date(currentTimer.sessionStartedAt)
        : new Date(nowMs - elapsedSeconds * 1000);
      const plannedMinutes = Math.max(1, Math.round(currentTimer.phaseDurationSeconds / 60));
      const actualMinutes = Math.max(1, Math.floor(elapsedSeconds / 60));
      const sessionId = makeId('sess');
      const updated = recordFocusSession(
        stateRef.current,
        {
          id: sessionId,
          startedAt,
          endedAt,
          plannedMinutes,
          actualMinutes,
          status: 'cancelled',
        },
        endedAt
      );
      commitState(updated);
      recordedMinutes = actualMinutes;
      const language = updated.settings.language;
      showToast(t(language, 'partialSessionSaved', { minutes: actualMinutes }), {
        actionLabel: t(language, 'undo'),
        durationMs: 7000,
        onAction: () => {
          const latest = stateRef.current;
          if (!latest.sessions.some((session) => session.id === sessionId)) return;
          commitState({
            ...latest,
            sessions: latest.sessions.filter((session) => session.id !== sessionId),
          });
        },
      });
    }

    const duration = getModeDurationSeconds('focus', stateRef.current.settings);
    const nextTimer: TimerState = {
      mode: 'focus',
      secondsLeft: duration,
      phaseDurationSeconds: duration,
      isRunning: false,
      endsAt: null,
      sessionStartedAt: null,
    };
    completedEndsAtRef.current = null;
    timerRef.current = nextTimer;
    setTimer(nextTimer);
    return recordedMinutes;
  }, [stateRef, commitState, showToast]);

  const resetToIdle = useCallback((settings: AppSettings) => {
    const next = createIdleTimer('focus', settings);
    completedEndsAtRef.current = null;
    timerRef.current = next;
    setTimer(next);
  }, []);

  const applySettings = useCallback((next: AppSettings) => {
    setTimer((prev) => {
      const isActive =
        prev.isRunning ||
        prev.secondsLeft < prev.phaseDurationSeconds ||
        prev.sessionStartedAt !== null;
      if (isActive) return prev;
      const duration = getModeDurationSeconds(prev.mode, next);
      if (prev.secondsLeft === duration && prev.phaseDurationSeconds === duration) {
        return prev;
      }
      return { ...prev, secondsLeft: duration, phaseDurationSeconds: duration };
    });
  }, []);

  return {
    mode: timer.mode,
    secondsLeft: timer.secondsLeft,
    isRunning: timer.isRunning,
    totalSeconds: timer.phaseDurationSeconds,
    toggleRun,
    requestReset,
    applyPendingReset,
    cancelPendingReset,
    changeMode,
    closeActiveFocus,
    resetToIdle,
    applySettings,
  };
}
