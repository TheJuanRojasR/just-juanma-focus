import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Category, SessionRecord } from '../../types';
import { getTodayStr } from '../date';
import {
  aggregateByDay,
  calculateCategoryDistribution,
  calculateCompletionRate,
  calculateConsistency,
  calculateMilestoneProjection,
  calculateMonthlyGoalProbability,
  calculateProductiveSlot,
  calculateStreaks,
  formatMinutesHuman,
  getDaysInMonth,
  getMonthSessions,
  getEarliestSessionMonth,
  getRecentDailyAverage,
  calculateFinishAt,
} from '../stats';
import { DEFAULT_SETTINGS } from '../storage';

function makeSession(overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: 'sess-1',
    date: '2026-11-01',
    startedAt: new Date(2026, 10, 1, 9, 0, 0).toISOString(),
    endedAt: new Date(2026, 10, 1, 9, 50, 0).toISOString(),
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

function dateOffset(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return getTodayStr(d);
}

describe('formatMinutesHuman', () => {
  it('formats minutes and hours compactly', () => {
    expect(formatMinutesHuman(0)).toBe('0m');
    expect(formatMinutesHuman(45)).toBe('45m');
    expect(formatMinutesHuman(60)).toBe('1h');
    expect(formatMinutesHuman(125)).toBe('2h 5m');
  });
});

describe('date helpers', () => {
  it('knows month lengths including leap years', () => {
    expect(getDaysInMonth(2024, 1)).toBe(29);
    expect(getDaysInMonth(2026, 1)).toBe(28);
    expect(getDaysInMonth(2026, 10)).toBe(30);
  });

  it('filters sessions by month prefix', () => {
    const sessions = [
      makeSession({ id: 'a', date: '2026-11-01' }),
      makeSession({ id: 'b', date: '2026-11-30' }),
      makeSession({ id: 'c', date: '2026-12-01' }),
      makeSession({ id: 'd', date: '2025-11-01' }),
    ];
    expect(getMonthSessions(sessions, 2026, 10).map((s) => s.id)).toEqual(['a', 'b']);
  });
});

describe('aggregateByDay', () => {
  it('sums all focused minutes and counts completed/cancelled sessions separately', () => {
    const sessions = [
      makeSession({ id: 'a', date: '2026-11-01', actualMinutes: 50, status: 'completed' }),
      makeSession({ id: 'b', date: '2026-11-01', actualMinutes: 25, status: 'completed' }),
      makeSession({ id: 'c', date: '2026-11-01', actualMinutes: 10, status: 'cancelled' }),
      makeSession({ id: 'd', date: '2026-11-02', actualMinutes: 40, status: 'cancelled' }),
    ];
    const days = aggregateByDay(sessions, 2026, 10);
    expect(days).toHaveLength(30);
    expect(days[0]).toMatchObject({
      day: 1,
      date: '2026-11-01',
      minutes: 85,
      completedCount: 2,
      cancelledCount: 1,
    });
    expect(days[1]).toMatchObject({
      day: 2,
      minutes: 40,
      completedCount: 0,
      cancelledCount: 1,
    });
  });
});

describe('calculateStreaks', () => {
  it('computes current and best streaks from days with any focused time', () => {
    const sessions = [
      makeSession({ id: 'today', date: dateOffset(0) }),
      makeSession({ id: 'yesterday', date: dateOffset(1) }),
      makeSession({ id: 'two-days', date: dateOffset(2) }),
      makeSession({ id: 'five-days', date: dateOffset(5) }),
      makeSession({ id: 'six-days', date: dateOffset(6) }),
      makeSession({ id: 'seven-days', date: dateOffset(7) }),
      makeSession({ id: 'eight-days', date: dateOffset(8) }),
      makeSession({ id: 'zero-minutes', date: dateOffset(3), actualMinutes: 0 }),
      makeSession({ id: 'cancelled', date: dateOffset(4), status: 'cancelled' }),
    ];
    expect(calculateStreaks(sessions)).toEqual({ currentStreak: 3, bestStreak: 5 });
  });

  it('returns zeros with no completed sessions', () => {
    expect(calculateStreaks([])).toEqual({ currentStreak: 0, bestStreak: 0 });
  });
});

describe('calculateCompletionRate', () => {
  it('returns the completed ratio and counts', () => {
    const sessions = [
      makeSession({ id: 'a', status: 'completed' }),
      makeSession({ id: 'b', status: 'completed' }),
      makeSession({ id: 'c', status: 'completed' }),
      makeSession({ id: 'd', status: 'cancelled' }),
    ];
    expect(calculateCompletionRate(sessions)).toEqual({ rate: 75, completed: 3, cancelled: 1 });
    expect(calculateCompletionRate([])).toEqual({ rate: 0, completed: 0, cancelled: 0 });
  });
});

describe('calculateProductiveSlot', () => {
  it('picks the slot with the most focused minutes, including partial sessions', () => {
    const sessions = [
      makeSession({ id: 'a', hourOfDay: 8, actualMinutes: 50 }),
      makeSession({ id: 'b', hourOfDay: 14, actualMinutes: 120 }),
      makeSession({ id: 'c', hourOfDay: 21, actualMinutes: 60 }),
      makeSession({ id: 'd', hourOfDay: 10, actualMinutes: 30, status: 'cancelled' }),
    ];
    expect(calculateProductiveSlot(sessions)).toBe('afternoon');
    expect(
      calculateProductiveSlot([
        makeSession({ id: 'e', hourOfDay: 14, actualMinutes: 15, status: 'cancelled' }),
      ])
    ).toBe('afternoon');
    expect(calculateProductiveSlot([makeSession({ actualMinutes: 0 })])).toBeNull();
  });
});

describe('calculateConsistency', () => {
  it('computes active days over elapsed days for a past month', () => {
    const sessions = [
      makeSession({ id: 'a', date: '2026-11-01' }),
      makeSession({ id: 'b', date: '2026-11-02', actualMinutes: 20 }),
      makeSession({ id: 'c', date: '2026-11-02', actualMinutes: 20 }),
      makeSession({ id: 'd', date: '2026-11-03', status: 'cancelled' }),
    ];
    expect(calculateConsistency(sessions, 2026, 10)).toEqual({
      percentage: 10,
      activeDays: 3,
      elapsedDays: 30,
    });
  });

  it('returns zeros for future months', () => {
    const future = new Date();
    future.setFullYear(future.getFullYear() + 1);
    expect(calculateConsistency([], future.getFullYear(), future.getMonth())).toEqual({
      percentage: 0,
      activeDays: 0,
      elapsedDays: 0,
    });
  });
});

describe('calculateMonthlyGoalProbability', () => {
  it('reports a closed missed month with its completion percentage', () => {
    const sessions = Array.from({ length: 36 }, (_, i) =>
      makeSession({ id: `s-${i}`, date: '2026-11-01', actualMinutes: 50 })
    );
    const result = calculateMonthlyGoalProbability(sessions, 120, 2026, 10);
    expect(result).toMatchObject({
      targetHours: 60,
      currentHours: 30,
      missingHours: 30,
      status: 'closed_missed',
      probability: 50,
    });
  });
});

describe('calculateMilestoneProjection', () => {
  it('projects the next 50-hour milestone from completed sessions', () => {
    const sessions = [makeSession({ id: 'bulk', date: dateOffset(0), actualMinutes: 6100 })];
    const result = calculateMilestoneProjection(sessions);
    expect(result.totalHours).toBe(101.7);
    expect(result.targetHours).toBe(150);
    expect(result.remainingHours).toBe(48.3);
  });
});

describe('calculateCategoryDistribution', () => {
  const categories: Category[] = [{ id: 'qa', name: 'QA', isDefault: false }];

  it('aggregates all focused minutes per category and localizes unknown categories', () => {
    const sessions = [
      makeSession({ id: 'a', categoryId: 'qa', actualMinutes: 60 }),
      makeSession({ id: 'b', categoryId: 'qa', actualMinutes: 30 }),
      makeSession({ id: 'c', categoryId: 'deleted', actualMinutes: 30 }),
      makeSession({ id: 'd', categoryId: 'qa', actualMinutes: 100, status: 'cancelled' }),
    ];
    const es = calculateCategoryDistribution(sessions, categories, 'es');
    expect(es).toEqual([
      { categoryId: 'qa', name: 'QA', minutes: 190, hours: 3.2, percentage: 86 },
      { categoryId: 'deleted', name: 'Sin etiqueta', minutes: 30, hours: 0.5, percentage: 14 },
    ]);
    const en = calculateCategoryDistribution(sessions, categories, 'en');
    expect(en[1].name).toBe('No tag');
  });

  it('returns an empty list when there are no completed minutes', () => {
    expect(calculateCategoryDistribution([], categories)).toEqual([]);
  });
});

describe('getRecentDailyAverage', () => {
  const now = new Date(2026, 11, 22, 12, 0, 0);

  it('returns zero without focused minutes and includes partial sessions', () => {
    expect(getRecentDailyAverage([], 14, now)).toBe(0);
    expect(
      getRecentDailyAverage([makeSession({ date: '2026-12-22', actualMinutes: 0 })], 14, now)
    ).toBe(0);
    expect(
      getRecentDailyAverage([makeSession({ date: '2026-12-22', status: 'cancelled' })], 14, now)
    ).toBe(50);
  });

  it('uses the days since first activity for new users', () => {
    const sessions = [
      makeSession({ id: 'a', date: '2026-12-22', actualMinutes: 45 }),
      makeSession({ id: 'b', date: '2026-12-21', actualMinutes: 45 }),
      makeSession({ id: 'c', date: '2026-12-20', actualMinutes: 30 }),
    ];
    expect(getRecentDailyAverage(sessions, 14, now)).toBe(40);
  });

  it('uses the full window for established users', () => {
    const sessions = [
      makeSession({ id: 'old', date: '2026-10-01', actualMinutes: 50 }),
      makeSession({ id: 'recent', date: '2026-12-22', actualMinutes: 70 }),
      makeSession({ id: 'future', date: '2026-12-23', actualMinutes: 999 }),
    ];
    expect(getRecentDailyAverage(sessions, 14, now)).toBe(5);
  });
});

describe('calculateMilestoneProjection boundaries', () => {
  it('does not skip the next milestone because of hour rounding', () => {
    const result = calculateMilestoneProjection([
      makeSession({ id: 'almost-50', date: dateOffset(0), actualMinutes: 2998 }),
    ]);
    expect(result.targetHours).toBe(50);
    expect(result.totalHours).toBe(50);
    expect(result.remainingHours).toBe(0);
    expect(result.progressPercentage).toBeCloseTo(99.93, 1);
  });

  it('moves to the next milestone when landing exactly on the boundary', () => {
    const result = calculateMilestoneProjection([
      makeSession({ id: 'exactly-50', date: dateOffset(0), actualMinutes: 3000 }),
    ]);
    expect(result.targetHours).toBe(100);
    expect(result.progressPercentage).toBe(0);
  });
});

describe('calculateFinishAt', () => {
  const settings = {
    ...DEFAULT_SETTINGS,
    focusMinutes: 50,
    shortBreakMinutes: 10,
    longBreakMinutes: 20,
    longBreakInterval: 4,
  };
  const pendingTask = (estimatedPomodoros: number) => ({
    id: 'task',
    title: 'Task',
    categoryId: '',
    estimatedPomodoros,
    completedPomodoros: 0,
    completed: false,
    createdAt: '2026-12-22T09:00:00.000Z',
    completedAt: null,
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns null when there are no pending pomodoros', () => {
    expect(calculateFinishAt([], settings, 'focus', 3000)).toBeNull();
    expect(
      calculateFinishAt(
        [{ ...pendingTask(1), completed: true, completedPomodoros: 1 }],
        settings,
        'focus',
        3000
      )
    ).toBeNull();
  });

  it('adds the break between the current focus and the next one', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 22, 10, 0, 0));
    expect(calculateFinishAt([pendingTask(2)], settings, 'focus', 3000, 0)).toBe('11:50');
  });

  it('aligns long breaks with the completed block count', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 22, 10, 0, 0));
    expect(calculateFinishAt([pendingTask(3)], settings, 'focus', 3000, 3)).toBe('13:00');
  });

  it('plans remaining blocks from a break mode', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 22, 10, 0, 0));
    expect(calculateFinishAt([pendingTask(2)], settings, 'shortBreak', 600, 0)).toBe('12:00');
  });
});

describe('getEarliestSessionMonth', () => {
  it('returns null when there are no sessions', () => {
    expect(getEarliestSessionMonth([])).toBeNull();
  });

  it('returns the earliest month key across completed and cancelled sessions', () => {
    const sessions = [
      makeSession({ id: 'a', date: '2026-12-22' }),
      makeSession({ id: 'b', date: '2026-08-05', status: 'cancelled' }),
      makeSession({ id: 'c', date: '2026-11-01' }),
      makeSession({ id: 'bad', date: 'not-a-date' }),
    ];
    expect(getEarliestSessionMonth(sessions)).toBe('2026-08');
  });
});
