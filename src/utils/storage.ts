import type {
  AppSettings,
  AppState,
  BreakCountsToday,
  Category,
  SessionRecord,
  Task,
} from '../types';
import { countCompletedBlocksOnDate, normalizeDayState } from './appState';
import { getTodayStr } from './date';

export { getTodayStr };

export const STORAGE_KEY = 'jj_focus_v1';
export const CORRUPT_BACKUP_KEY = 'jj_focus_v1_corrupt';
export const MAX_BACKUP_LENGTH = 2_000_000;
export const CURRENT_VERSION = 2;

export type BackupParseError =
  'invalid_json' | 'invalid_schema' | 'unsupported_version' | 'too_large';

let loadWarning: 'corrupt_storage' | null = null;

export function consumeLoadWarning(): 'corrupt_storage' | null {
  const warning = loadWarning;
  loadWarning = null;
  return warning;
}

export const DEFAULT_CATEGORIES: Category[] = [];

export const DEFAULT_SETTINGS: AppSettings = {
  focusMinutes: 50,
  shortBreakMinutes: 10,
  longBreakMinutes: 20,
  longBreakInterval: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  soundEnabled: true,
  soundVolume: 0.7,
  notificationsEnabled: false,
  dailyGoalMinutes: 120,
  theme: 'dark',
  language: 'es',
};

export function createInitialState(): AppState {
  const today = getTodayStr();
  return {
    version: CURRENT_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    tasks: [],
    sessions: [],
    activeTaskId: null,
    completedFocusBlocksToday: 0,
    lastActiveDate: today,
    breakCountsToday: { date: today, shortBreak: 0, longBreak: 0 },
  };
}

function isObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isValidNumber(val: unknown, min: number, max: number): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;
}

function sanitizeSettings(raw: unknown): AppSettings | null {
  if (!isObject(raw)) return null;
  const focusMinutes = isValidNumber(raw.focusMinutes, 1, 180)
    ? Math.round(raw.focusMinutes)
    : DEFAULT_SETTINGS.focusMinutes;
  const shortBreakMinutes = isValidNumber(raw.shortBreakMinutes, 1, 60)
    ? Math.round(raw.shortBreakMinutes)
    : DEFAULT_SETTINGS.shortBreakMinutes;
  const longBreakMinutes = isValidNumber(raw.longBreakMinutes, 1, 90)
    ? Math.round(raw.longBreakMinutes)
    : DEFAULT_SETTINGS.longBreakMinutes;
  const longBreakInterval = isValidNumber(raw.longBreakInterval, 1, 12)
    ? Math.round(raw.longBreakInterval)
    : DEFAULT_SETTINGS.longBreakInterval;
  const dailyGoalMinutes = isValidNumber(raw.dailyGoalMinutes, 10, 960)
    ? Math.round(raw.dailyGoalMinutes)
    : DEFAULT_SETTINGS.dailyGoalMinutes;
  const soundVolume = isValidNumber(raw.soundVolume, 0, 1)
    ? raw.soundVolume
    : DEFAULT_SETTINGS.soundVolume;

  return {
    focusMinutes,
    shortBreakMinutes,
    longBreakMinutes,
    longBreakInterval,
    autoStartBreaks: Boolean(raw.autoStartBreaks),
    autoStartFocus: Boolean(raw.autoStartFocus),
    soundEnabled:
      typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
    soundVolume,
    notificationsEnabled: Boolean(raw.notificationsEnabled),
    dailyGoalMinutes,
    theme: raw.theme === 'light' ? 'light' : 'dark',
    language: raw.language === 'en' ? 'en' : 'es',
  };
}

function validateCategory(raw: unknown): raw is Category {
  return (
    isObject(raw) &&
    typeof raw.id === 'string' &&
    raw.id.trim().length > 0 &&
    typeof raw.name === 'string' &&
    raw.name.trim().length > 0
  );
}

function validateTask(raw: unknown): raw is Task {
  return (
    isObject(raw) &&
    typeof raw.id === 'string' &&
    raw.id.length > 0 &&
    typeof raw.title === 'string' &&
    typeof raw.categoryId === 'string' &&
    typeof raw.estimatedPomodoros === 'number' &&
    Number.isFinite(raw.estimatedPomodoros) &&
    typeof raw.completedPomodoros === 'number' &&
    Number.isFinite(raw.completedPomodoros) &&
    typeof raw.completed === 'boolean' &&
    typeof raw.createdAt === 'string'
  );
}

function validateSession(raw: unknown): raw is SessionRecord {
  return (
    isObject(raw) &&
    typeof raw.id === 'string' &&
    raw.id.length > 0 &&
    typeof raw.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(raw.date) &&
    typeof raw.startedAt === 'string' &&
    typeof raw.endedAt === 'string' &&
    typeof raw.hourOfDay === 'number' &&
    raw.hourOfDay >= 0 &&
    raw.hourOfDay <= 23 &&
    typeof raw.plannedMinutes === 'number' &&
    Number.isFinite(raw.plannedMinutes) &&
    raw.plannedMinutes > 0 &&
    typeof raw.actualMinutes === 'number' &&
    Number.isFinite(raw.actualMinutes) &&
    raw.actualMinutes >= 0 &&
    (raw.status === 'completed' || raw.status === 'cancelled')
  );
}

function hasDuplicateIds(items: Array<{ id: string }>): boolean {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) return true;
    seen.add(item.id);
  }
  return false;
}

function preserveCorruptRaw(raw: string): void {
  try {
    localStorage.setItem(CORRUPT_BACKUP_KEY, raw);
  } catch {
    // Best effort: storage may be unavailable or full.
  }
}

function parseBreakCounts(raw: unknown, today: string): BreakCountsToday {
  if (!isObject(raw)) return { date: today, shortBreak: 0, longBreak: 0 };
  const date =
    typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? raw.date : today;
  const shortBreak = isValidNumber(raw.shortBreak, 0, 100000) ? Math.round(raw.shortBreak) : 0;
  const longBreak = isValidNumber(raw.longBreak, 0, 100000) ? Math.round(raw.longBreak) : 0;
  return {
    date: typeof raw.date === 'string' && date === raw.date ? date : today,
    shortBreak,
    longBreak,
  };
}

export function loadState(): AppState {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = validateAndParseBackup(raw);
    if (!parsed.ok) {
      preserveCorruptRaw(raw);
      loadWarning = 'corrupt_storage';
      return createInitialState();
    }
    return normalizeDayState(parsed.state, getTodayStr());
  } catch {
    if (raw) {
      preserveCorruptRaw(raw);
      loadWarning = 'corrupt_storage';
    }
    return createInitialState();
  }
}

export function saveState(state: AppState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function exportBackup(state: AppState): void {
  const payload = {
    ...state,
    version: CURRENT_VERSION,
    exportedAt: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `just-juanma-focus-backup-${getTodayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function validateAndParseBackup(
  jsonText: string
): { ok: true; state: AppState } | { ok: false; error: BackupParseError } {
  if (jsonText.length > MAX_BACKUP_LENGTH) {
    return { ok: false, error: 'too_large' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'invalid_json' };
  }

  if (!isObject(parsed)) {
    return { ok: false, error: 'invalid_schema' };
  }

  if (
    typeof parsed.version !== 'number' ||
    !Number.isInteger(parsed.version) ||
    parsed.version < 1
  ) {
    return { ok: false, error: 'invalid_schema' };
  }
  if (parsed.version > CURRENT_VERSION) {
    return { ok: false, error: 'unsupported_version' };
  }

  if (!Array.isArray(parsed.tasks) || !Array.isArray(parsed.sessions)) {
    return { ok: false, error: 'invalid_schema' };
  }

  const settings = sanitizeSettings(parsed.settings);
  if (!settings) {
    return { ok: false, error: 'invalid_schema' };
  }

  if (!parsed.tasks.every(validateTask) || !parsed.sessions.every(validateSession)) {
    return { ok: false, error: 'invalid_schema' };
  }

  let rawCategories: Category[] = [];
  if (parsed.categories !== undefined) {
    if (!Array.isArray(parsed.categories) || !parsed.categories.every(validateCategory)) {
      return { ok: false, error: 'invalid_schema' };
    }
    rawCategories = parsed.categories;
  }

  const categories: Category[] = rawCategories.map((category) => ({
    id: category.id,
    name: category.name,
    isDefault: category.isDefault === true,
  }));

  const parsedTasks: Task[] = parsed.tasks.map((task) => ({
    ...task,
    completedAt: typeof task.completedAt === 'string' ? task.completedAt : null,
  }));

  const sessions: SessionRecord[] = parsed.sessions.map((s) => ({
    ...s,
    taskId: typeof s.taskId === 'string' ? s.taskId : null,
    taskTitle: typeof s.taskTitle === 'string' ? s.taskTitle : null,
    categoryId: typeof s.categoryId === 'string' ? s.categoryId : null,
  }));

  if (hasDuplicateIds(parsedTasks) || hasDuplicateIds(sessions) || hasDuplicateIds(categories)) {
    return { ok: false, error: 'invalid_schema' };
  }

  const categoryIds = new Set(categories.map((category) => category.id));
  const tasks: Task[] = parsedTasks.map((task) => ({
    ...task,
    categoryId: task.categoryId === '' || categoryIds.has(task.categoryId) ? task.categoryId : '',
  }));

  const activeTaskId =
    typeof parsed.activeTaskId === 'string' && tasks.some((t) => t.id === parsed.activeTaskId)
      ? parsed.activeTaskId
      : null;

  const today = getTodayStr();
  const state: AppState = {
    version: CURRENT_VERSION,
    settings,
    categories,
    tasks,
    sessions,
    activeTaskId,
    completedFocusBlocksToday: countCompletedBlocksOnDate(sessions, today),
    lastActiveDate: typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : today,
    breakCountsToday: parseBreakCounts(parsed.breakCountsToday, today),
  };

  return {
    ok: true,
    state: normalizeDayState(state, today),
  };
}
