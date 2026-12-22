import { describe, expect, it } from 'vitest';
import type { AppState, Task } from '../../types';
import { createInitialState } from '../storage';
import {
  countCompletedBlocksOnDate,
  deleteSession,
  normalizeDayState,
  recordBreakCompletion,
  recordFocusSession,
  updateSessionMinutes,
} from '../appState';

const TODAY = '2026-12-22';
const YESTERDAY = '2026-12-21';

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    title: 'Practice TypeScript',
    categoryId: 'qa',
    estimatedPomodoros: 3,
    completedPomodoros: 0,
    completed: false,
    createdAt: new Date(2026, 11, 22, 9, 0, 0).toISOString(),
    completedAt: null,
    ...overrides,
  };
}

function makeState(overrides: Partial<AppState> = {}): AppState {
  const base = createInitialState();
  return {
    ...base,
    lastActiveDate: TODAY,
    completedFocusBlocksToday: 0,
    breakCountsToday: { date: TODAY, shortBreak: 0, longBreak: 0 },
    ...overrides,
  };
}

function localDate(day: number, hour: number, minute: number): Date {
  return new Date(2026, 11, day, hour, minute, 0, 0);
}

function focusInput(
  endedAt: Date,
  overrides: Partial<Parameters<typeof recordFocusSession>[1]> = {}
) {
  return {
    id: `sess-${endedAt.getTime()}`,
    startedAt: new Date(endedAt.getTime() - 50 * 60000),
    endedAt,
    plannedMinutes: 50,
    actualMinutes: 50,
    status: 'completed' as const,
    ...overrides,
  };
}

describe('countCompletedBlocksOnDate', () => {
  it('counts only completed sessions on the given date', () => {
    const sessions = [
      {
        id: 'a',
        date: TODAY,
        startedAt: '',
        endedAt: '',
        hourOfDay: 10,
        plannedMinutes: 50,
        actualMinutes: 50,
        status: 'completed' as const,
        taskId: null,
        taskTitle: null,
        categoryId: null,
      },
      {
        id: 'b',
        date: TODAY,
        startedAt: '',
        endedAt: '',
        hourOfDay: 11,
        plannedMinutes: 50,
        actualMinutes: 20,
        status: 'cancelled' as const,
        taskId: null,
        taskTitle: null,
        categoryId: null,
      },
      {
        id: 'c',
        date: YESTERDAY,
        startedAt: '',
        endedAt: '',
        hourOfDay: 11,
        plannedMinutes: 50,
        actualMinutes: 50,
        status: 'completed' as const,
        taskId: null,
        taskTitle: null,
        categoryId: null,
      },
    ];
    expect(countCompletedBlocksOnDate(sessions, TODAY)).toBe(1);
    expect(countCompletedBlocksOnDate(sessions, YESTERDAY)).toBe(1);
  });
});

describe('normalizeDayState', () => {
  it('resets daily counters when the day changes and derives completed blocks from sessions', () => {
    const state = makeState({
      lastActiveDate: YESTERDAY,
      completedFocusBlocksToday: 7,
      breakCountsToday: { date: YESTERDAY, shortBreak: 3, longBreak: 1 },
      sessions: [
        {
          id: 's1',
          date: TODAY,
          startedAt: '',
          endedAt: '',
          hourOfDay: 9,
          plannedMinutes: 50,
          actualMinutes: 50,
          status: 'completed',
          taskId: null,
          taskTitle: null,
          categoryId: null,
        },
        {
          id: 's2',
          date: TODAY,
          startedAt: '',
          endedAt: '',
          hourOfDay: 10,
          plannedMinutes: 50,
          actualMinutes: 15,
          status: 'cancelled',
          taskId: null,
          taskTitle: null,
          categoryId: null,
        },
      ],
    });

    const normalized = normalizeDayState(state, TODAY);
    expect(normalized.lastActiveDate).toBe(TODAY);
    expect(normalized.completedFocusBlocksToday).toBe(1);
    expect(normalized.breakCountsToday).toEqual({ date: TODAY, shortBreak: 0, longBreak: 0 });
    expect(normalized.sessions).toBe(state.sessions);
  });

  it('returns the same reference when nothing needs normalizing', () => {
    const state = makeState({
      lastActiveDate: TODAY,
      completedFocusBlocksToday: 0,
      breakCountsToday: { date: TODAY, shortBreak: 1, longBreak: 0 },
    });
    expect(normalizeDayState(state, TODAY)).toBe(state);
  });

  it('keeps same-day break counts while fixing stale completed block counters', () => {
    const state = makeState({
      completedFocusBlocksToday: 9,
      breakCountsToday: { date: TODAY, shortBreak: 2, longBreak: 1 },
    });
    const normalized = normalizeDayState(state, TODAY);
    expect(normalized.completedFocusBlocksToday).toBe(0);
    expect(normalized.breakCountsToday).toEqual({ date: TODAY, shortBreak: 2, longBreak: 1 });
    expect(normalized.lastActiveDate).toBe(TODAY);
  });
});

describe('recordFocusSession', () => {
  it('increments the active task and only completes it after reaching the estimate', () => {
    const task = makeTask();
    let state = makeState({ tasks: [task], activeTaskId: task.id });

    const firstEnd = localDate(22, 10, 50);
    state = recordFocusSession(state, focusInput(firstEnd), firstEnd);
    expect(state.sessions).toHaveLength(1);
    expect(state.sessions[0]).toMatchObject({
      status: 'completed',
      taskId: task.id,
      taskTitle: task.title,
      categoryId: 'qa',
      plannedMinutes: 50,
      actualMinutes: 50,
      hourOfDay: 10,
      date: TODAY,
    });
    expect(state.tasks[0]).toMatchObject({
      completedPomodoros: 1,
      completed: false,
      completedAt: null,
    });
    expect(state.activeTaskId).toBe(task.id);
    expect(state.completedFocusBlocksToday).toBe(1);

    const secondEnd = localDate(22, 11, 50);
    state = recordFocusSession(state, focusInput(secondEnd), secondEnd);
    expect(state.tasks[0]).toMatchObject({
      completedPomodoros: 2,
      completed: false,
    });
    expect(state.activeTaskId).toBe(task.id);
    expect(state.completedFocusBlocksToday).toBe(2);

    const thirdEnd = localDate(22, 12, 50);
    state = recordFocusSession(state, focusInput(thirdEnd), thirdEnd);
    expect(state.tasks[0]).toMatchObject({
      completedPomodoros: 3,
      completed: true,
      completedAt: thirdEnd.toISOString(),
    });
    expect(state.activeTaskId).toBeNull();
    expect(state.completedFocusBlocksToday).toBe(3);
  });

  it('keeps counting past the estimate when the user unchecked a task at the goal', () => {
    const task = makeTask({
      estimatedPomodoros: 2,
      completedPomodoros: 2,
      completed: false,
    });
    const end = localDate(22, 10, 50);
    const state = recordFocusSession(
      makeState({ tasks: [task], activeTaskId: task.id }),
      focusInput(end),
      end
    );
    expect(state.tasks[0]).toMatchObject({
      completedPomodoros: 3,
      completed: false,
      completedAt: null,
    });
    expect(state.activeTaskId).toBe(task.id);
  });

  it('leaves an already manually completed active task untouched', () => {
    const completedAt = localDate(22, 9, 0).toISOString();
    const task = makeTask({
      completed: true,
      completedPomodoros: 1,
      completedAt,
    });
    const end = localDate(22, 10, 50);
    const state = recordFocusSession(
      makeState({ tasks: [task], activeTaskId: task.id }),
      focusInput(end),
      end
    );
    expect(state.tasks[0]).toBe(task);
    expect(state.tasks[0].completedPomodoros).toBe(1);
    expect(state.activeTaskId).toBe(task.id);
  });

  it('records sessions without an active task', () => {
    const end = localDate(22, 10, 50);
    const state = recordFocusSession(makeState(), focusInput(end), end);
    expect(state.sessions[0]).toMatchObject({
      taskId: null,
      taskTitle: null,
      categoryId: null,
    });
    expect(state.completedFocusBlocksToday).toBe(1);
  });

  it('does not complete the active task for cancelled sessions', () => {
    const task = makeTask();
    const end = localDate(22, 10, 25);
    const state = recordFocusSession(
      makeState({ tasks: [task], activeTaskId: task.id }),
      focusInput(end, {
        status: 'cancelled',
        actualMinutes: 25,
      }),
      end
    );
    expect(state.sessions[0]).toMatchObject({ status: 'cancelled', actualMinutes: 25 });
    expect(state.tasks[0]).toBe(task);
    expect(state.completedFocusBlocksToday).toBe(0);
    expect(state.lastActiveDate).toBe(TODAY);
  });

  it('resets daily counters and break counts when the day rolls over', () => {
    const state = makeState({
      lastActiveDate: YESTERDAY,
      completedFocusBlocksToday: 5,
      breakCountsToday: { date: YESTERDAY, shortBreak: 2, longBreak: 1 },
    });
    const end = localDate(22, 8, 50);
    const updated = recordFocusSession(state, focusInput(end), end);
    expect(updated.lastActiveDate).toBe(TODAY);
    expect(updated.completedFocusBlocksToday).toBe(1);
    expect(updated.breakCountsToday).toEqual({ date: TODAY, shortBreak: 0, longBreak: 0 });
  });

  it('rounds actual minutes with a minimum of one', () => {
    const end = localDate(22, 10, 0);
    const state = recordFocusSession(
      makeState(),
      focusInput(end, { actualMinutes: 0, status: 'completed' }),
      end
    );
    expect(state.sessions[0].actualMinutes).toBe(1);
  });
});

describe('recordBreakCompletion', () => {
  it('increments today break counters', () => {
    const completedSession = {
      id: 's',
      date: TODAY,
      startedAt: '',
      endedAt: '',
      hourOfDay: 9,
      plannedMinutes: 50,
      actualMinutes: 50,
      status: 'completed' as const,
      taskId: null,
      taskTitle: null,
      categoryId: null,
    };
    const state = makeState({
      completedFocusBlocksToday: 2,
      sessions: [
        { ...completedSession, id: 's1' },
        { ...completedSession, id: 's2' },
      ],
      breakCountsToday: { date: TODAY, shortBreak: 1, longBreak: 0 },
    });
    const now = localDate(22, 12, 0);
    const afterShort = recordBreakCompletion(state, 'shortBreak', now);
    expect(afterShort.breakCountsToday).toEqual({ date: TODAY, shortBreak: 2, longBreak: 0 });
    expect(afterShort.completedFocusBlocksToday).toBe(2);

    const afterLong = recordBreakCompletion(afterShort, 'longBreak', now);
    expect(afterLong.breakCountsToday).toEqual({ date: TODAY, shortBreak: 2, longBreak: 1 });
  });

  it('resets stale break counters and completed blocks on a new day', () => {
    const state = makeState({
      lastActiveDate: YESTERDAY,
      completedFocusBlocksToday: 4,
      breakCountsToday: { date: YESTERDAY, shortBreak: 3, longBreak: 1 },
    });
    const now = localDate(22, 8, 0);
    const updated = recordBreakCompletion(state, 'shortBreak', now);
    expect(updated.lastActiveDate).toBe(TODAY);
    expect(updated.completedFocusBlocksToday).toBe(0);
    expect(updated.breakCountsToday).toEqual({ date: TODAY, shortBreak: 1, longBreak: 0 });
  });
});

describe('editable session history', () => {
  it('updates actual minutes with safe bounds', () => {
    const end = localDate(22, 10, 25);
    const recorded = recordFocusSession(
      makeState(),
      focusInput(end, { status: 'cancelled', actualMinutes: 25 }),
      end
    );
    const sessionId = recorded.sessions[0].id;
    const updated = updateSessionMinutes(recorded, sessionId, 40);
    expect(updated.sessions[0].actualMinutes).toBe(40);

    expect(updateSessionMinutes(updated, sessionId, 0).sessions[0].actualMinutes).toBe(1);
    expect(updateSessionMinutes(updated, sessionId, 5000).sessions[0].actualMinutes).toBe(1440);
    expect(updateSessionMinutes(updated, 'missing', 10)).toBe(updated);
    expect(updateSessionMinutes(updated, sessionId, Number.NaN)).toBe(updated);
  });

  it('deletes partial sessions without touching task progress', () => {
    const task = makeTask();
    const end = localDate(22, 10, 25);
    const recorded = recordFocusSession(
      makeState({ tasks: [task], activeTaskId: task.id }),
      focusInput(end, { status: 'cancelled', actualMinutes: 25 }),
      end
    );
    const updated = deleteSession(recorded, recorded.sessions[0].id, TODAY);
    expect(updated.sessions).toHaveLength(0);
    expect(updated.tasks[0]).toEqual(task);
    expect(updated.activeTaskId).toBe(task.id);
  });

  it('deleting a completed session lowers task progress and reopens the task when needed', () => {
    const task = makeTask({ estimatedPomodoros: 1, completedPomodoros: 0 });
    const end = localDate(22, 10, 50);
    const completed = recordFocusSession(
      makeState({ tasks: [task], activeTaskId: task.id }),
      focusInput(end),
      end
    );
    expect(completed.tasks[0].completedPomodoros).toBe(1);
    expect(completed.tasks[0].completed).toBe(true);

    const updated = deleteSession(completed, completed.sessions[0].id, TODAY);
    expect(updated.sessions).toHaveLength(0);
    expect(updated.completedFocusBlocksToday).toBe(0);
    expect(updated.tasks[0]).toMatchObject({
      completedPomodoros: 0,
      completed: false,
      completedAt: null,
    });
  });

  it('returns the same state when deleting an unknown session', () => {
    const state = makeState();
    expect(deleteSession(state, 'missing', TODAY)).toBe(state);
  });
});
