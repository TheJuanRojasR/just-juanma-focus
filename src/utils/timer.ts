import type { AppSettings, TimerMode, TimerState } from '../types';

const TIMER_STORAGE_KEY = 'jj_focus_timer_v1';
const TIMER_STATE_VERSION = 1;
const MIN_PHASE_SECONDS = 60;
const MAX_PHASE_SECONDS = 12 * 60 * 60;

export function getModeDurationSeconds(mode: TimerMode, settings: AppSettings): number {
  if (mode === 'focus') return settings.focusMinutes * 60;
  if (mode === 'shortBreak') return settings.shortBreakMinutes * 60;
  return settings.longBreakMinutes * 60;
}

export function createIdleTimer(mode: TimerMode, settings: AppSettings): TimerState {
  const duration = getModeDurationSeconds(mode, settings);
  return {
    mode,
    secondsLeft: duration,
    phaseDurationSeconds: duration,
    isRunning: false,
    endsAt: null,
    sessionStartedAt: null,
  };
}

export function getRemainingSeconds(timer: TimerState, now: number = Date.now()): number {
  if (timer.isRunning && timer.endsAt !== null) {
    return Math.max(
      0,
      Math.min(timer.phaseDurationSeconds, Math.ceil((timer.endsAt - now) / 1000))
    );
  }
  return Math.max(0, Math.min(timer.phaseDurationSeconds, timer.secondsLeft));
}

function isTimerMode(value: unknown): value is TimerMode {
  return value === 'focus' || value === 'shortBreak' || value === 'longBreak';
}

function isValidPhaseDuration(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= MIN_PHASE_SECONDS &&
    value <= MAX_PHASE_SECONDS
  );
}

function isValidRemaining(value: unknown, duration: number): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value > 0 &&
    value <= duration
  );
}

function parseIsoDateOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return Number.isFinite(Date.parse(value)) ? value : null;
}

/**
 * Pure parser for the persisted timer payload. Falls back to a fresh idle focus
 * timer when the payload is missing or invalid.
 */
export function parsePersistedTimer(
  raw: unknown,
  settings: AppSettings,
  now: number = Date.now()
): TimerState {
  if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    if (
      obj.version === TIMER_STATE_VERSION &&
      isTimerMode(obj.mode) &&
      isValidPhaseDuration(obj.phaseDurationSeconds)
    ) {
      const mode = obj.mode;
      const phaseDurationSeconds = Math.round(obj.phaseDurationSeconds);
      const sessionStartedAt = mode === 'focus' ? parseIsoDateOrNull(obj.sessionStartedAt) : null;

      if (
        obj.isRunning === true &&
        typeof obj.endsAt === 'number' &&
        Number.isFinite(obj.endsAt)
      ) {
        const secondsLeft = Math.max(
          0,
          Math.min(phaseDurationSeconds, Math.ceil((obj.endsAt - now) / 1000))
        );
        return {
          mode,
          secondsLeft,
          phaseDurationSeconds,
          isRunning: true,
          endsAt: obj.endsAt,
          sessionStartedAt,
        };
      }

      if (isValidRemaining(obj.secondsLeft, phaseDurationSeconds)) {
        return {
          mode,
          secondsLeft: Math.floor(obj.secondsLeft),
          phaseDurationSeconds,
          isRunning: false,
          endsAt: null,
          sessionStartedAt,
        };
      }
    }
  }

  return createIdleTimer('focus', settings);
}

export function loadTimerState(settings: AppSettings, now: number = Date.now()): TimerState {
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return createIdleTimer('focus', settings);
    return parsePersistedTimer(JSON.parse(raw), settings, now);
  } catch {
    return createIdleTimer('focus', settings);
  }
}

export function saveTimerState(timer: TimerState): void {
  try {
    localStorage.setItem(
      TIMER_STORAGE_KEY,
      JSON.stringify({ version: TIMER_STATE_VERSION, ...timer })
    );
  } catch {
    // Storage unavailable or quota exceeded — timer still works in memory.
  }
}
