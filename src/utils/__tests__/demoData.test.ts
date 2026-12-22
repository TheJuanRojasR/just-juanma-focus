import { describe, expect, it } from 'vitest';
import type { AppState, Category } from '../../types';
import { createInitialState, getTodayStr } from '../storage';
import { generateDemoData, mergeDemoData } from '../demoData';

const NOW = new Date(2026, 11, 22, 12, 0, 0);
const TODAY = getTodayStr(NOW);

function makeState(overrides: Partial<AppState> = {}): AppState {
  const base = createInitialState();
  return {
    ...base,
    lastActiveDate: TODAY,
    breakCountsToday: { date: TODAY, shortBreak: 0, longBreak: 0 },
    ...overrides,
  };
}

function category(id: string, name: string): Category {
  return { id, name, isDefault: false };
}

describe('generateDemoData', () => {
  it('includes the categories referenced by demo tasks and sessions', () => {
    const demo = generateDemoData();
    const ids = new Set(demo.categories.map((c) => c.id));
    expect(demo.categories.map((c) => c.name)).toEqual(['Inglés', 'QA', 'Proyecto', 'Personal']);
    expect(ids).toEqual(new Set(['english', 'qa', 'project', 'personal']));
    for (const task of demo.tasks) {
      expect(ids.has(task.categoryId)).toBe(true);
    }
    for (const session of demo.sessions) {
      if (session.categoryId !== null) {
        expect(ids.has(session.categoryId)).toBe(true);
      }
    }
  });
});

describe('mergeDemoData', () => {
  it('adds demo categories and replaces tasks and sessions', () => {
    const demo = generateDemoData();
    const state = makeState({ categories: [category('custom', 'Mine')] });
    const merged = mergeDemoData(state, demo, NOW);

    expect(merged.categories.map((c) => c.name)).toEqual([
      'Mine',
      'Inglés',
      'QA',
      'Proyecto',
      'Personal',
    ]);
    expect(merged.tasks).toEqual(demo.tasks);
    expect(merged.sessions).toEqual(demo.sessions);
    expect(merged.activeTaskId).toBe(demo.tasks[0].id);
    expect(merged.lastActiveDate).toBe(TODAY);
    const todayCompleted = demo.sessions.filter(
      (s) => s.date === TODAY && s.status === 'completed'
    ).length;
    expect(merged.completedFocusBlocksToday).toBe(todayCompleted);
    expect(merged.breakCountsToday).toEqual({ date: TODAY, shortBreak: 0, longBreak: 0 });
    expect(merged.settings).toBe(state.settings);
  });

  it('reuses an existing category with the same id', () => {
    const demo = generateDemoData();
    const existing = category('english', 'My English');
    const state = makeState({ categories: [existing] });
    const merged = mergeDemoData(state, demo, NOW);

    expect(merged.categories.filter((c) => c.id === 'english')).toHaveLength(1);
    expect(merged.categories.filter((c) => c.name.toLowerCase() === 'inglés')).toHaveLength(0);
    expect(merged.categories.find((c) => c.id === 'english')).toBe(existing);
    expect(merged.tasks[0].categoryId).toBe('english');
  });

  it('reuses an existing category with the same name and remaps demo references', () => {
    const demo = generateDemoData();
    const existing = category('my-english', 'inglés');
    const state = makeState({ categories: [existing] });
    const merged = mergeDemoData(state, demo, NOW);

    expect(merged.categories.filter((c) => c.name.toLowerCase() === 'inglés')).toHaveLength(1);
    expect(merged.categories).toHaveLength(4);
    for (const task of merged.tasks) {
      if (task.categoryId !== 'english') continue;
      expect(task.categoryId).toBe('my-english');
    }
    const demoEnglishTask = merged.tasks.find((t) => t.id === 'demo-task-1');
    expect(demoEnglishTask?.categoryId).toBe('my-english');
    const englishSessions = merged.sessions.filter((s) => {
      const original = demo.sessions.find((ds) => ds.id === s.id);
      return original?.categoryId === 'english';
    });
    expect(englishSessions.length).toBeGreaterThan(0);
    for (const session of englishSessions) {
      expect(session.categoryId).toBe('my-english');
    }
  });

  it('does not mutate the previous state', () => {
    const demo = generateDemoData();
    const state = makeState({ categories: [category('custom', 'Mine')] });
    const snapshot = JSON.stringify(state);
    mergeDemoData(state, demo, NOW);
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});
