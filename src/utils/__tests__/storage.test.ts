import { describe, expect, it } from 'vitest';
import { createInitialState, getTodayStr, validateAndParseBackup } from '../storage';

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
