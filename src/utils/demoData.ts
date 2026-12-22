import type { AppState, Category, SessionRecord, Task } from '../types';
import { getTodayStr } from './date';

export interface DemoData {
  sessions: SessionRecord[];
  tasks: Task[];
  categories: Category[];
}

export const DEMO_CATEGORIES: Category[] = [
  { id: 'english', name: 'Inglés', isDefault: false },
  { id: 'qa', name: 'QA', isDefault: false },
  { id: 'project', name: 'Proyecto', isDefault: false },
  { id: 'personal', name: 'Personal', isDefault: false },
];

const SAMPLE_TASKS_BY_CATEGORY: Record<string, string[]> = {
  english: [
    'Listening practice (podcast + shadow)',
    'Speaking journal (10 min)',
    'Reading technical articles in EN',
    'Vocabulary deck review',
  ],
  qa: [
    'Manual test cases & edge cases',
    'Playwright locator practice',
    'Bug report template & triage',
    'API testing fundamentals (REST)',
  ],
  project: [
    'Build Just Juanma Focus feature',
    'Refactor components & review diff',
    'Write README & test plan',
  ],
  personal: [
    'Daily reflection & planning',
    'Monthly goal review',
  ],
};

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function generateDemoData(): DemoData {
  const rand = seededRandom(20261221);
  const sessions: SessionRecord[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const categories = ['english', 'qa', 'project', 'personal'];

  for (let offset = 62; offset >= 0; offset--) {
    const day = new Date(today);
    day.setDate(day.getDate() - offset);
    const dateStr = getTodayStr(day);
    const dayOfWeek = day.getDay();

    // Occasional rest day, slightly more likely on Sundays
    const skipChance = dayOfWeek === 0 ? 0.35 : 0.14;
    if (offset > 0 && rand() < skipChance) continue;

    // 1 to 5 focus blocks per active day (today has 2 completed blocks)
    const count = offset === 0 ? 2 : 1 + Math.floor(rand() * 4.2);

    for (let i = 0; i < count; i++) {
      const catRoll = rand();
      const categoryId =
        catRoll < 0.36
          ? categories[0]
          : catRoll < 0.68
          ? categories[1]
          : catRoll < 0.9
          ? categories[2]
          : categories[3];

      const titles = SAMPLE_TASKS_BY_CATEGORY[categoryId];
      const taskTitle = titles[Math.floor(rand() * titles.length)];

      // Mostly afternoon/night slots, some morning
      const hourRoll = rand();
      const hourOfDay =
        hourRoll < 0.25
          ? 8 + Math.floor(rand() * 3)
          : hourRoll < 0.68
          ? 14 + Math.floor(rand() * 5)
          : 19 + Math.floor(rand() * 4);

      const startedAt = new Date(day);
      startedAt.setHours(hourOfDay, Math.floor(rand() * 40), 0, 0);

      const isCancelled = offset > 0 && rand() < 0.13;
      const plannedMinutes = rand() < 0.7 ? 50 : 25;
      const actualMinutes = isCancelled
        ? Math.max(4, Math.floor(rand() * (plannedMinutes * 0.65)))
        : plannedMinutes;

      const endedAt = new Date(startedAt.getTime() + actualMinutes * 60000);

      sessions.push({
        id: `demo-s-${dateStr}-${i}`,
        date: dateStr,
        startedAt: startedAt.toISOString(),
        endedAt: endedAt.toISOString(),
        hourOfDay,
        plannedMinutes,
        actualMinutes,
        status: isCancelled ? 'cancelled' : 'completed',
        taskId: null,
        taskTitle,
        categoryId,
      });
    }
  }

  const nowIso = new Date().toISOString();
  const tasks: Task[] = [
    {
      id: 'demo-task-1',
      title: 'Listening practice (podcast 20 min)',
      categoryId: 'english',
      estimatedPomodoros: 2,
      completedPomodoros: 1,
      completed: false,
      createdAt: nowIso,
      completedAt: null,
    },
    {
      id: 'demo-task-2',
      title: 'Diseñar casos de prueba para Pomodoro',
      categoryId: 'qa',
      estimatedPomodoros: 2,
      completedPomodoros: 1,
      completed: false,
      createdAt: nowIso,
      completedAt: null,
    },
    {
      id: 'demo-task-3',
      title: 'Probar modo grabación en OBS',
      categoryId: 'project',
      estimatedPomodoros: 1,
      completedPomodoros: 1,
      completed: true,
      createdAt: nowIso,
      completedAt: nowIso,
    },
  ];

  return {
    sessions,
    tasks,
    categories: DEMO_CATEGORIES.map((category) => ({ ...category })),
  };
}

export function mergeDemoData(state: AppState, demo: DemoData, now: Date = new Date()): AppState {
  const today = getTodayStr(now);
  const idMap = new Map<string, string>();
  const addedCategories: Category[] = [...state.categories];

  for (const demoCategory of demo.categories) {
    const existing =
      state.categories.find((category) => category.id === demoCategory.id) ??
      state.categories.find(
        (category) =>
          category.name.trim().toLowerCase() === demoCategory.name.trim().toLowerCase()
      );

    if (existing) {
      idMap.set(demoCategory.id, existing.id);
    } else {
      idMap.set(demoCategory.id, demoCategory.id);
      addedCategories.push({ ...demoCategory });
    }
  }

  const tasks: Task[] = demo.tasks.map((task) => ({
    ...task,
    categoryId: idMap.get(task.categoryId) ?? task.categoryId,
  }));

  const sessions: SessionRecord[] = demo.sessions.map((session) => ({
    ...session,
    categoryId: session.categoryId
      ? idMap.get(session.categoryId) ?? session.categoryId
      : null,
  }));

  const completedBlocksToday = sessions.filter(
    (session) => session.date === today && session.status === 'completed'
  ).length;

  return {
    ...state,
    categories: addedCategories,
    tasks,
    sessions,
    activeTaskId: tasks[0]?.id ?? null,
    completedFocusBlocksToday: completedBlocksToday,
    lastActiveDate: today,
    breakCountsToday: { date: today, shortBreak: 0, longBreak: 0 },
  };
}
