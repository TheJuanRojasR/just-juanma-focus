import { beforeEach, describe, expect, it } from 'vitest';
import type { AppState, Category, SessionRecord, Task } from '../../types';
import {
  CORRUPT_BACKUP_KEY,
  CURRENT_VERSION,
  MAX_BACKUP_LENGTH,
  STORAGE_KEY,
  consumeLoadWarning,
  createInitialState,
  getTodayStr,
  loadState,
  saveState,
  validateAndParseBackup,
} from '../storage';

interface MemoryStorage {
  failWrites: boolean;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  clear(): void;
  key(index: number): string | null;
  readonly length: number;
}

let storage: MemoryStorage;

beforeEach(() => {
  const store = new Map<string, string>();
  storage = {
    failWrites: false,
    getItem(key) {
      return store.has(key) ? (store.get(key) as string) : null;
    },
    setItem(key, value) {
      if (storage.failWrites) throw new Error('quota exceeded');
      store.set(key, value);
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
    key(index) {
      return Array.from(store.keys())[index] ?? null;
    },
    get length() {
      return store.size;
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  });
  consumeLoadWarning();
});

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    title: 'Task',
    categoryId: '',
    estimatedPomodoros: 2,
    completedPomodoros: 0,
    completed: false,
    createdAt: '2026-12-22T09:00:00.000Z',
    completedAt: null,
    ...overrides,
  };
}

function makeSession(overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: 'sess-1',
    date: '2026-12-22',
    startedAt: '2026-12-22T09:00:00.000Z',
    endedAt: '2026-12-22T09:50:00.000Z',
    hourOfDay: 9,
    plannedMinutes: 50,
    actualMinutes: 50,
    status: 'completed',
    taskId: null,
    taskTitle: null,
    categoryId: null,
    ...overrides,
  };
}

function makeCategory(overrides: Partial<Category> = {}): Category {
  return { id: 'qa', name: 'QA', isDefault: false, ...overrides };
}

function todayStr(): string {
  return getTodayStr();
}

describe('validateAndParseBackup', () => {
  it('migrates legacy backups without break counts and derives today counters from sessions', () => {
    const today = todayStr();
    const legacy: Record<string, unknown> = {
      ...createInitialState(),
      version: 1,
      lastActiveDate: today,
      completedFocusBlocksToday: 2,
    };
    delete legacy.breakCountsToday;

    const result = validateAndParseBackup(JSON.stringify(legacy));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.breakCountsToday).toEqual({
      date: today,
      shortBreak: 0,
      longBreak: 0,
    });
    expect(result.state.completedFocusBlocksToday).toBe(0);
    expect(result.state.lastActiveDate).toBe(today);
  });

  it('preserves same-day break counts from a backup', () => {
    const today = todayStr();
    const backup = {
      ...createInitialState(),
      lastActiveDate: today,
      breakCountsToday: { date: today, shortBreak: 2, longBreak: 1 },
    };
    const result = validateAndParseBackup(JSON.stringify(backup));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.breakCountsToday).toEqual({
      date: today,
      shortBreak: 2,
      longBreak: 1,
    });
  });

  it('discards break counts from another day', () => {
    const today = todayStr();
    const backup = {
      ...createInitialState(),
      lastActiveDate: '2020-01-01',
      breakCountsToday: { date: '2020-01-01', shortBreak: 5, longBreak: 2 },
    };
    const result = validateAndParseBackup(JSON.stringify(backup));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.breakCountsToday).toEqual({
      date: today,
      shortBreak: 0,
      longBreak: 0,
    });
    expect(result.state.lastActiveDate).toBe(today);
  });

  it('sanitizes invalid break count fields', () => {
    const today = todayStr();
    const backup = {
      ...createInitialState(),
      lastActiveDate: today,
      breakCountsToday: { date: today, shortBreak: -3, longBreak: 'lots' },
    };
    const result = validateAndParseBackup(JSON.stringify(backup));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.breakCountsToday).toEqual({
      date: today,
      shortBreak: 0,
      longBreak: 0,
    });
  });

  it('rejects payloads missing required arrays', () => {
    expect(validateAndParseBackup('{"version":1}')).toEqual({
      ok: false,
      error: 'invalid_schema',
    });
    expect(validateAndParseBackup('not json')).toEqual({
      ok: false,
      error: 'invalid_json',
    });
  });
});

describe('storage resilience', () => {
  it('backs up corrupted stored data and surfaces a warning instead of silently discarding it', () => {
    localStorage.setItem(STORAGE_KEY, '{broken json');
    const state = loadState();
    expect(state.sessions).toEqual([]);
    expect(localStorage.getItem(CORRUPT_BACKUP_KEY)).toBe('{broken json');
    expect(consumeLoadWarning()).toBe('corrupt_storage');
    expect(consumeLoadWarning()).toBeNull();
  });

  it('reports save failures when storage throws (e.g. quota exceeded)', () => {
    storage.failWrites = true;
    expect(saveState(createInitialState())).toBe(false);
    storage.failWrites = false;
    expect(saveState(createInitialState())).toBe(true);
  });

  it('round-trips valid state through saveState and loadState', () => {
    const state = createInitialState();
    expect(saveState(state)).toBe(true);
    expect(loadState()).toEqual(state);
  });
});

describe('backup validation hardening', () => {
  const base = (): AppState => createInitialState();

  it('rejects backups larger than the size limit', () => {
    expect(validateAndParseBackup('x'.repeat(MAX_BACKUP_LENGTH + 1))).toEqual({
      ok: false,
      error: 'too_large',
    });
  });

  it('rejects backups from a newer unsupported version', () => {
    const payload = { ...base(), version: CURRENT_VERSION + 1 };
    expect(validateAndParseBackup(JSON.stringify(payload))).toEqual({
      ok: false,
      error: 'unsupported_version',
    });
  });

  it('rejects non-integer or zero versions', () => {
    expect(validateAndParseBackup(JSON.stringify({ ...base(), version: 0 }))).toEqual({
      ok: false,
      error: 'invalid_schema',
    });
    expect(validateAndParseBackup(JSON.stringify({ ...base(), version: 1.5 }))).toEqual({
      ok: false,
      error: 'invalid_schema',
    });
  });

  it('rejects duplicate task, session, and category ids', () => {
    const duplicateTask = { ...base(), tasks: [makeTask(), makeTask()] };
    expect(validateAndParseBackup(JSON.stringify(duplicateTask))).toEqual({
      ok: false,
      error: 'invalid_schema',
    });

    const duplicateSession = {
      ...base(),
      sessions: [makeSession(), makeSession()],
    };
    expect(validateAndParseBackup(JSON.stringify(duplicateSession))).toEqual({
      ok: false,
      error: 'invalid_schema',
    });

    const duplicateCategory = {
      ...base(),
      categories: [makeCategory(), makeCategory()],
    };
    expect(validateAndParseBackup(JSON.stringify(duplicateCategory))).toEqual({
      ok: false,
      error: 'invalid_schema',
    });
  });

  it('sanitizes dangling task category references to uncategorized', () => {
    const payload = {
      ...base(),
      categories: [makeCategory()],
      tasks: [makeTask({ categoryId: 'deleted-category' })],
    };
    const result = validateAndParseBackup(JSON.stringify(payload));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.tasks[0].categoryId).toBe('');
  });

  it('preserves existing categories, including ones flagged as default', () => {
    const payload = {
      ...base(),
      categories: [makeCategory({ id: 'base', name: 'Base', isDefault: true })],
      tasks: [makeTask({ categoryId: 'base' })],
    };
    const result = validateAndParseBackup(JSON.stringify(payload));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.categories).toEqual([{ id: 'base', name: 'Base', isDefault: true }]);
    expect(result.state.tasks[0].categoryId).toBe('base');
  });
});
