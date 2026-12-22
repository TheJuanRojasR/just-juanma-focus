import { useCallback } from 'react';
import type { AppSettings, AppState, ToastOptions } from '../types';
import { t } from '../i18n/translations';
import { createInitialState, exportBackup, validateAndParseBackup } from '../utils/storage';
import { generateDemoData, mergeDemoData } from '../utils/demoData';
import { makeId } from '../utils/id';

interface UseDataActionsOptions {
  stateRef: { current: AppState };
  commitState: (next: AppState) => void;
  resetTimerToIdle: (settings: AppSettings) => void;
  applyTimerSettings: (settings: AppSettings) => void;
  showToast: (message: string, options?: ToastOptions) => void;
}

export function useDataActions({
  stateRef,
  commitState,
  resetTimerToIdle,
  applyTimerSettings,
  showToast,
}: UseDataActionsOptions) {
  const saveSettings = useCallback(
    (next: AppSettings) => {
      const prev = stateRef.current;
      commitState({ ...prev, settings: next });
      applyTimerSettings(next);
    },
    [stateRef, commitState, applyTimerSettings]
  );

  const addCategory = useCallback(
    (name: string): boolean => {
      const prev = stateRef.current;
      const exists = prev.categories.some(
        (category) => category.name.toLowerCase() === name.toLowerCase()
      );
      if (exists) return false;
      const category = { id: makeId('cat'), name, isDefault: false };
      commitState({ ...prev, categories: [...prev.categories, category] });
      return true;
    },
    [stateRef, commitState]
  );

  const deleteCategory = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      if (prev.tasks.some((task) => task.categoryId === id)) {
        showToast(t(prev.settings.language, 'cannotDeleteTagWithTasks'));
        return;
      }
      commitState({
        ...prev,
        categories: prev.categories.filter((category) => category.id !== id),
      });
    },
    [stateRef, commitState, showToast]
  );

  const exportBackupData = useCallback(() => {
    exportBackup(stateRef.current);
  }, [stateRef]);

  const importBackup = useCallback(
    (jsonText: string) => {
      const result = validateAndParseBackup(jsonText);
      if (!result.ok) return { ok: false as const, error: result.error };
      commitState(result.state);
      resetTimerToIdle(result.state.settings);
      return {
        ok: true as const,
        sessions: result.state.sessions.length,
        tasks: result.state.tasks.length,
      };
    },
    [commitState, resetTimerToIdle]
  );

  const loadDemo = useCallback(() => {
    const demo = generateDemoData();
    const updated = mergeDemoData(stateRef.current, demo);
    commitState(updated);
    resetTimerToIdle(updated.settings);
  }, [stateRef, commitState, resetTimerToIdle]);

  const clearAll = useCallback(() => {
    const previous = stateRef.current;
    const fresh = createInitialState();
    const settings: AppSettings = {
      ...fresh.settings,
      theme: previous.settings.theme,
      language: previous.settings.language,
    };
    commitState({ ...fresh, settings });
    resetTimerToIdle(settings);
  }, [stateRef, commitState, resetTimerToIdle]);

  const toggleTheme = useCallback(() => {
    const prev = stateRef.current;
    commitState({
      ...prev,
      settings: {
        ...prev.settings,
        theme: prev.settings.theme === 'dark' ? 'light' : 'dark',
      },
    });
  }, [stateRef, commitState]);

  const toggleLanguage = useCallback(() => {
    const prev = stateRef.current;
    commitState({
      ...prev,
      settings: {
        ...prev.settings,
        language: prev.settings.language === 'es' ? 'en' : 'es',
      },
    });
  }, [stateRef, commitState]);

  return {
    saveSettings,
    addCategory,
    deleteCategory,
    exportBackupData,
    importBackup,
    loadDemo,
    clearAll,
    toggleTheme,
    toggleLanguage,
  };
}
