import { useCallback } from 'react';
import type { AppState, Task } from '../types';
import { t } from '../i18n/translations';
import { makeId } from '../utils/id';
import { generateYouTubeSummary } from '../utils/stats';
import { getTodayStr } from '../utils/date';

interface UseTaskActionsOptions {
  stateRef: { current: AppState };
  commitState: (next: AppState) => void;
  isTaskLockedRef: { current: boolean };
  showToast: (message: string) => void;
}

export function useTaskActions({
  stateRef,
  commitState,
  isTaskLockedRef,
  showToast,
}: UseTaskActionsOptions) {
  const addTask = useCallback(
    (title: string, categoryId: string, estimatedPomodoros: number) => {
      const prev = stateRef.current;
      const newTask: Task = {
        id: makeId('task'),
        title,
        categoryId,
        estimatedPomodoros,
        completedPomodoros: 0,
        completed: false,
        createdAt: new Date().toISOString(),
        completedAt: null,
      };
      commitState({
        ...prev,
        tasks: [newTask, ...prev.tasks],
        activeTaskId: isTaskLockedRef.current
          ? prev.activeTaskId
          : (prev.activeTaskId ?? newTask.id),
      });
    },
    [stateRef, commitState, isTaskLockedRef]
  );

  const toggleTask = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      const language = prev.settings.language;
      if (isTaskLockedRef.current && id === prev.activeTaskId) {
        showToast(t(language, 'cannotCompleteActiveLocked'));
        return;
      }
      commitState({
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
      });
    },
    [stateRef, commitState, isTaskLockedRef, showToast]
  );

  const updateTask = useCallback(
    (id: string, title: string, categoryId: string, estimatedPomodoros: number) => {
      const prev = stateRef.current;
      commitState({
        ...prev,
        tasks: prev.tasks.map((task) =>
          task.id === id ? { ...task, title, categoryId, estimatedPomodoros } : task
        ),
      });
    },
    [stateRef, commitState]
  );

  const selectActive = useCallback(
    (id: string | null) => {
      const prev = stateRef.current;
      if (isTaskLockedRef.current && id !== prev.activeTaskId) {
        showToast(t(prev.settings.language, 'cannotSwitchActiveLocked'));
        return;
      }
      commitState({ ...prev, activeTaskId: id });
    },
    [stateRef, commitState, isTaskLockedRef, showToast]
  );

  const deleteTask = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      if (isTaskLockedRef.current && id === prev.activeTaskId) {
        showToast(t(prev.settings.language, 'cannotDeleteActiveLocked'));
        return;
      }
      commitState({
        ...prev,
        tasks: prev.tasks.filter((task) => task.id !== id),
        activeTaskId: prev.activeTaskId === id ? null : prev.activeTaskId,
      });
    },
    [stateRef, commitState, isTaskLockedRef, showToast]
  );

  const newDay = useCallback(() => {
    const prev = stateRef.current;
    if (isTaskLockedRef.current) {
      showToast(t(prev.settings.language, 'newDayBlocked'));
      return;
    }
    const remaining = prev.tasks.filter((task) => !task.completed);
    const activeStillExists = remaining.some((task) => task.id === prev.activeTaskId);
    commitState({
      ...prev,
      tasks: remaining,
      activeTaskId: activeStillExists ? prev.activeTaskId : (remaining[0]?.id ?? null),
    });
  }, [stateRef, commitState, isTaskLockedRef, showToast]);

  const copySummary = useCallback(async () => {
    const prev = stateRef.current;
    const language = prev.settings.language;
    const text = generateYouTubeSummary(
      getTodayStr(),
      prev.sessions,
      prev.tasks,
      prev.categories,
      language
    );
    try {
      await navigator.clipboard.writeText(text);
      showToast(t(language, 'summaryCopied'));
    } catch {
      showToast(t(language, 'copyFailed'));
    }
  }, [stateRef, showToast]);

  return {
    addTask,
    toggleTask,
    updateTask,
    selectActive,
    deleteTask,
    newDay,
    copySummary,
  };
}
