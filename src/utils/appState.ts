import type { AppState, BreakCountsToday, SessionRecord } from '../types';
import { getTodayStr } from './date';

export interface FocusSessionInput {
  id: string;
  startedAt: Date;
  endedAt: Date;
  plannedMinutes: number;
  actualMinutes: number;
  status: 'completed' | 'cancelled';
}

export function countCompletedBlocksOnDate(sessions: SessionRecord[], date: string): number {
  let count = 0;
  for (const session of sessions) {
    if (session.status === 'completed' && session.date === date) {
      count += 1;
    }
  }
  return count;
}

function emptyBreakCounts(date: string): BreakCountsToday {
  return { date, shortBreak: 0, longBreak: 0 };
}

/**
 * Brings persisted daily counters in sync with the current local day.
 * Returns the same state reference when nothing needs to change.
 */
export function normalizeDayState(state: AppState, today: string = getTodayStr()): AppState {
  const completedBlocksToday = countCompletedBlocksOnDate(state.sessions, today);
  const dayChanged = state.lastActiveDate !== today;
  const breaksStale = !state.breakCountsToday || state.breakCountsToday.date !== today;
  const countStale = state.completedFocusBlocksToday !== completedBlocksToday;

  if (!dayChanged && !breaksStale && !countStale) {
    return state;
  }

  return {
    ...state,
    lastActiveDate: today,
    completedFocusBlocksToday: completedBlocksToday,
    breakCountsToday: breaksStale ? emptyBreakCounts(today) : state.breakCountsToday,
  };
}

export function recordFocusSession(
  state: AppState,
  input: FocusSessionInput,
  now: Date = new Date()
): AppState {
  const today = getTodayStr(now);
  const base = normalizeDayState(state, today);
  const activeTask = base.tasks.find((task) => task.id === base.activeTaskId) ?? null;

  const record: SessionRecord = {
    id: input.id,
    date: getTodayStr(input.endedAt),
    startedAt: input.startedAt.toISOString(),
    endedAt: input.endedAt.toISOString(),
    hourOfDay: input.startedAt.getHours(),
    plannedMinutes: input.plannedMinutes,
    actualMinutes: Math.max(1, Math.round(input.actualMinutes)),
    status: input.status,
    taskId: activeTask?.id ?? null,
    taskTitle: activeTask?.title ?? null,
    categoryId: activeTask?.categoryId || null,
  };

  let tasks = base.tasks;
  let activeTaskId = base.activeTaskId;

  if (input.status === 'completed' && activeTask && !activeTask.completed) {
    const estimate = Math.max(1, Math.round(activeTask.estimatedPomodoros));
    const completedPomodoros = activeTask.completedPomodoros + 1;
    const crossedEstimate =
      activeTask.completedPomodoros < estimate && completedPomodoros >= estimate;

    tasks = base.tasks.map((task) =>
      task.id === activeTask.id
        ? {
            ...task,
            completedPomodoros,
            completed: crossedEstimate,
            completedAt: crossedEstimate ? input.endedAt.toISOString() : task.completedAt,
          }
        : task
    );

    if (crossedEstimate && base.activeTaskId === activeTask.id) {
      activeTaskId = null;
    }
  }

  const sessions = [...base.sessions, record];

  return {
    ...base,
    sessions,
    tasks,
    activeTaskId,
    completedFocusBlocksToday: countCompletedBlocksOnDate(sessions, today),
    lastActiveDate: today,
  };
}

export function recordBreakCompletion(
  state: AppState,
  mode: 'shortBreak' | 'longBreak',
  now: Date = new Date()
): AppState {
  const today = getTodayStr(now);
  const base = normalizeDayState(state, today);
  const previous = base.breakCountsToday;

  return {
    ...base,
    breakCountsToday: {
      date: today,
      shortBreak: previous.shortBreak + (mode === 'shortBreak' ? 1 : 0),
      longBreak: previous.longBreak + (mode === 'longBreak' ? 1 : 0),
    },
  };
}

export function updateSessionMinutes(
  state: AppState,
  sessionId: string,
  minutes: number
): AppState {
  if (!Number.isFinite(minutes)) return state;
  if (!state.sessions.some((session) => session.id === sessionId)) return state;
  const safeMinutes = Math.max(1, Math.min(24 * 60, Math.round(minutes)));
  return {
    ...state,
    sessions: state.sessions.map((session) =>
      session.id === sessionId ? { ...session, actualMinutes: safeMinutes } : session
    ),
  };
}

export function deleteSession(
  state: AppState,
  sessionId: string,
  today: string = getTodayStr()
): AppState {
  const target = state.sessions.find((session) => session.id === sessionId);
  if (!target) return state;

  const sessions = state.sessions.filter((session) => session.id !== sessionId);
  let tasks = state.tasks;

  if (target.status === 'completed' && target.taskId) {
    const task = state.tasks.find((item) => item.id === target.taskId);
    if (task) {
      const completedPomodoros = Math.max(0, task.completedPomodoros - 1);
      const estimate = Math.max(1, Math.round(task.estimatedPomodoros));
      const shouldReopen = task.completed && completedPomodoros < estimate;
      tasks = state.tasks.map((item) =>
        item.id === task.id
          ? {
              ...item,
              completedPomodoros,
              completed: shouldReopen ? false : item.completed,
              completedAt: shouldReopen ? null : item.completedAt,
            }
          : item
      );
    }
  }

  return normalizeDayState({ ...state, sessions, tasks }, today);
}
