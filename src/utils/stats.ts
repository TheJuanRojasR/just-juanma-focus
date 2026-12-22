import type {
  AppSettings,
  Category,
  Language,
  ProductiveSlot,
  SessionRecord,
  Task,
  TimerMode,
} from '../types';
import { t } from '../i18n/translations';
import { getTodayStr } from './storage';

export interface DayAggregate {
  day: number;
  date: string;
  minutes: number;
  completedCount: number;
  cancelledCount: number;
}

export interface StreakResult {
  currentStreak: number;
  bestStreak: number;
}

export interface CompletionRateResult {
  rate: number; // 0-100
  completed: number;
  cancelled: number;
}

export interface MonthlyGoalProbability {
  probability: number; // 0-100
  targetHours: number;
  currentHours: number;
  currentDailyAvg: number; // minutes (last 14d or active pace)
  requiredDailyMinutes: number;
  status: 'in_progress' | 'achieved' | 'closed_met' | 'closed_missed';
  missingHours: number;
}

export interface ConsistencyResult {
  percentage: number; // 0-100
  activeDays: number;
  elapsedDays: number;
}

export interface MilestoneProjection {
  targetHours: number;
  totalHours: number;
  remainingHours: number;
  progressPercentage: number;
  estimatedDate: Date | null;
  daysAway: number | null;
}

export interface CategoryDistributionItem {
  categoryId: string;
  name: string;
  minutes: number;
  hours: number;
  percentage: number;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

export function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseDateKey(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatMinutesHuman(minutes: number): string {
  const rounded = Math.round(minutes);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function getMonthSessions(
  sessions: SessionRecord[],
  year: number,
  month: number
): SessionRecord[] {
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
  return sessions.filter((s) => s.date.startsWith(prefix));
}

export function getEarliestSessionMonth(sessions: SessionRecord[]): string | null {
  let earliest: string | null = null;
  for (const session of sessions) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(session.date)) continue;
    const monthKey = session.date.slice(0, 7);
    if (!earliest || monthKey < earliest) earliest = monthKey;
  }
  return earliest;
}

export function aggregateByDay(
  sessions: SessionRecord[],
  year: number,
  month: number
): DayAggregate[] {
  const days = getDaysInMonth(year, month);
  const map = new Map<string, DayAggregate>();

  for (let d = 1; d <= days; d++) {
    const key = formatDateKey(year, month, d);
    map.set(key, {
      day: d,
      date: key,
      minutes: 0,
      completedCount: 0,
      cancelledCount: 0,
    });
  }

  for (const s of getMonthSessions(sessions, year, month)) {
    const entry = map.get(s.date);
    if (!entry) continue;
    if (s.status === 'completed') {
      entry.minutes += s.actualMinutes;
      entry.completedCount += 1;
    } else {
      entry.cancelledCount += 1;
    }
  }

  return Array.from(map.values());
}

export function calculateStreaks(sessions: SessionRecord[]): StreakResult {
  const activeDates = Array.from(
    new Set(
      sessions.filter((s) => s.status === 'completed' && s.actualMinutes > 0).map((s) => s.date)
    )
  ).sort();

  if (activeDates.length === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

  let bestStreak = 1;
  let running = 1;
  for (let i = 1; i < activeDates.length; i++) {
    const prev = parseDateKey(activeDates[i - 1]);
    const curr = parseDateKey(activeDates[i]);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
    if (diffDays === 1) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else if (diffDays > 1) {
      running = 1;
    }
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = getTodayStr(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getTodayStr(yesterday);

  const dateSet = new Set(activeDates);
  let currentStreak = 0;
  let cursor = new Date(today);

  if (dateSet.has(todayKey)) {
    currentStreak = 0;
  } else if (dateSet.has(yesterdayKey)) {
    cursor = yesterday;
  } else {
    return { currentStreak: 0, bestStreak };
  }

  while (dateSet.has(getTodayStr(cursor))) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { currentStreak, bestStreak };
}

export function calculateCompletionRate(sessions: SessionRecord[]): CompletionRateResult {
  const completed = sessions.filter((s) => s.status === 'completed').length;
  const cancelled = sessions.filter((s) => s.status === 'cancelled').length;
  const total = completed + cancelled;
  if (total === 0) return { rate: 0, completed: 0, cancelled: 0 };
  return {
    rate: Math.round((completed / total) * 100),
    completed,
    cancelled,
  };
}

export function calculateProductiveSlot(sessions: SessionRecord[]): ProductiveSlot | null {
  const completed = sessions.filter((s) => s.status === 'completed');
  if (completed.length === 0) return null;

  const totals: Record<ProductiveSlot, number> = {
    morning: 0,
    afternoon: 0,
    night: 0,
  };

  for (const s of completed) {
    if (s.hourOfDay >= 5 && s.hourOfDay <= 11) {
      totals.morning += s.actualMinutes;
    } else if (s.hourOfDay >= 12 && s.hourOfDay <= 18) {
      totals.afternoon += s.actualMinutes;
    } else {
      totals.night += s.actualMinutes;
    }
  }

  let best: ProductiveSlot = 'morning';
  if (totals.afternoon > totals[best]) best = 'afternoon';
  if (totals.night > totals[best]) best = 'night';
  return totals[best] > 0 ? best : null;
}

export function getRecentDailyAverage(
  sessions: SessionRecord[],
  days = 14,
  now: Date = new Date()
): number {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(start.getDate() - (days - 1));
  const startKey = getTodayStr(start);
  const todayKey = getTodayStr(today);

  let totalMinutes = 0;
  let earliestKey: string | null = null;
  for (const s of sessions) {
    if (s.status !== 'completed' || s.actualMinutes <= 0 || s.date > todayKey) continue;
    if (!earliestKey || s.date < earliestKey) {
      earliestKey = s.date;
    }
    if (s.date >= startKey) {
      totalMinutes += s.actualMinutes;
    }
  }

  if (totalMinutes <= 0 || !earliestKey) return 0;

  const earliest = parseDateKey(earliestKey);
  const elapsedDays = Math.max(
    1,
    Math.round((today.getTime() - earliest.getTime()) / 86400000) + 1
  );
  const denominator = Math.min(days, elapsedDays);
  return totalMinutes / denominator;
}

export function calculateConsistency(
  sessions: SessionRecord[],
  year: number,
  month: number
): ConsistencyResult {
  const daysInMonth = getDaysInMonth(year, month);
  const now = new Date();
  const isCurrentMonth = now.getFullYear() === year && now.getMonth() === month;
  const isFutureMonth =
    year > now.getFullYear() || (year === now.getFullYear() && month > now.getMonth());

  if (isFutureMonth) {
    return { percentage: 0, activeDays: 0, elapsedDays: 0 };
  }

  const elapsedDays = isCurrentMonth ? now.getDate() : daysInMonth;
  const activeDates = new Set(
    getMonthSessions(sessions, year, month)
      .filter((s) => s.status === 'completed' && s.actualMinutes > 0)
      .map((s) => s.date)
  );

  const activeDays = activeDates.size;
  const percentage =
    elapsedDays > 0 ? Math.min(100, Math.round((activeDays / elapsedDays) * 100)) : 0;
  return { percentage, activeDays, elapsedDays };
}

export function calculateMonthlyGoalProbability(
  sessions: SessionRecord[],
  dailyGoalMinutes: number,
  year: number,
  month: number
): MonthlyGoalProbability {
  const daysInMonth = getDaysInMonth(year, month);
  const targetMinutes = dailyGoalMinutes * daysInMonth;
  const monthSessions = getMonthSessions(sessions, year, month).filter(
    (s) => s.status === 'completed'
  );
  const currentMinutes = monthSessions.reduce((acc, s) => acc + s.actualMinutes, 0);
  const currentHours = Number((currentMinutes / 60).toFixed(1));
  const targetHours = Number((targetMinutes / 60).toFixed(1));
  const missingHours = Number(Math.max(0, (targetMinutes - currentMinutes) / 60).toFixed(1));

  const now = new Date();
  const isCurrentMonth = now.getFullYear() === year && now.getMonth() === month;
  const isPastMonth =
    year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth());

  const recentDailyAvg = Math.round(getRecentDailyAverage(sessions, 14));

  if (isPastMonth) {
    const met = currentMinutes >= targetMinutes;
    return {
      probability: met
        ? 100
        : Math.min(99, Math.round((currentMinutes / Math.max(1, targetMinutes)) * 100)),
      targetHours,
      currentHours,
      currentDailyAvg: Math.round(currentMinutes / daysInMonth),
      requiredDailyMinutes: 0,
      status: met ? 'closed_met' : 'closed_missed',
      missingHours,
    };
  }

  if (currentMinutes >= targetMinutes) {
    return {
      probability: 100,
      targetHours,
      currentHours,
      currentDailyAvg: recentDailyAvg,
      requiredDailyMinutes: 0,
      status: 'achieved',
      missingHours: 0,
    };
  }

  const remainingDays = isCurrentMonth ? Math.max(1, daysInMonth - now.getDate() + 1) : daysInMonth;
  const remainingMinutes = targetMinutes - currentMinutes;
  const requiredDailyMinutes = Math.ceil(remainingMinutes / remainingDays);

  // Blend recent 14-day pace with this month's average pace for stability
  const elapsedDays = isCurrentMonth ? Math.max(1, now.getDate()) : 1;
  const monthAvg = currentMinutes / elapsedDays;
  const effectivePace = recentDailyAvg > 0 ? recentDailyAvg * 0.65 + monthAvg * 0.35 : monthAvg;

  if (effectivePace <= 0) {
    return {
      probability: 0,
      targetHours,
      currentHours,
      currentDailyAvg: 0,
      requiredDailyMinutes,
      status: 'in_progress',
      missingHours,
    };
  }

  const ratio = effectivePace / Math.max(1, requiredDailyMinutes);
  // Smooth logistic-style curve centered near ratio = 1.0 -> ~70%
  const rawProb = 100 / (1 + Math.exp(-3.2 * (ratio - 0.85)));
  const probability = Math.max(1, Math.min(99, Math.round(rawProb)));

  return {
    probability,
    targetHours,
    currentHours,
    currentDailyAvg: Math.round(effectivePace),
    requiredDailyMinutes,
    status: 'in_progress',
    missingHours,
  };
}

export function calculateMilestoneProjection(sessions: SessionRecord[]): MilestoneProjection {
  const totalMinutes = sessions
    .filter((s) => s.status === 'completed')
    .reduce((acc, s) => acc + s.actualMinutes, 0);
  const totalHours = Number((totalMinutes / 60).toFixed(1));
  const stepHours = 50;
  const stepMinutes = stepHours * 60;
  const targetHours = (Math.floor(totalMinutes / stepMinutes) + 1) * stepHours;
  const remainingMinutes = targetHours * 60 - totalMinutes;
  const remainingHours = Number(Math.max(0, remainingMinutes / 60).toFixed(1));
  const progressPercentage = Math.min(
    100,
    Math.max(0, ((totalMinutes % stepMinutes) / stepMinutes) * 100)
  );

  const dailyPace = getRecentDailyAverage(sessions, 14);
  if (dailyPace <= 0) {
    return {
      targetHours,
      totalHours,
      remainingHours,
      progressPercentage,
      estimatedDate: null,
      daysAway: null,
    };
  }

  const daysAway = Math.ceil(remainingMinutes / dailyPace);
  const estimatedDate = new Date();
  estimatedDate.setDate(estimatedDate.getDate() + daysAway);

  return {
    targetHours,
    totalHours,
    remainingHours,
    progressPercentage,
    estimatedDate,
    daysAway,
  };
}

export function calculateCategoryDistribution(
  sessions: SessionRecord[],
  categories: Category[],
  language: Language = 'es'
): CategoryDistributionItem[] {
  const completed = sessions.filter((s) => s.status === 'completed');
  const totalMinutes = completed.reduce((acc, s) => acc + s.actualMinutes, 0);
  if (totalMinutes <= 0) return [];

  const totals = new Map<string, number>();
  for (const s of completed) {
    const id = s.categoryId ?? 'other';
    totals.set(id, (totals.get(id) ?? 0) + s.actualMinutes);
  }

  const catNameMap = new Map(categories.map((c) => [c.id, c.name]));

  return Array.from(totals.entries())
    .map(([categoryId, minutes]) => ({
      categoryId,
      name: catNameMap.get(categoryId) ?? t(language, 'noTag'),
      minutes: Math.round(minutes),
      hours: Number((minutes / 60).toFixed(1)),
      percentage: Math.round((minutes / totalMinutes) * 100),
    }))
    .sort((a, b) => b.minutes - a.minutes);
}

export function calculateFinishAt(
  tasks: Task[],
  settings: AppSettings,
  mode: TimerMode,
  secondsLeft: number,
  completedBlocksToday = 0
): string | null {
  const remainingPomodoros = tasks
    .filter((task) => !task.completed)
    .reduce((acc, task) => acc + Math.max(0, task.estimatedPomodoros - task.completedPomodoros), 0);

  if (remainingPomodoros === 0) return null;

  const interval = Math.max(1, settings.longBreakInterval);
  const focusSeconds = Math.max(0, settings.focusMinutes) * 60;
  const breakSeconds = (completedBlocks: number) =>
    (completedBlocks > 0 && completedBlocks % interval === 0
      ? settings.longBreakMinutes
      : settings.shortBreakMinutes) * 60;

  let totalSeconds = Math.max(0, secondsLeft);
  let completedBlocks = Math.max(0, completedBlocksToday);

  if (mode === 'focus') {
    // Current focus block counts as the first remaining block.
    const futureBlocks = Math.max(0, remainingPomodoros - 1);
    completedBlocks += 1;
    for (let block = 0; block < futureBlocks; block++) {
      totalSeconds += breakSeconds(completedBlocks);
      totalSeconds += focusSeconds;
      completedBlocks += 1;
    }
  } else {
    // Current break remainder is already included in secondsLeft.
    for (let block = 0; block < remainingPomodoros; block++) {
      totalSeconds += focusSeconds;
      completedBlocks += 1;
      if (block < remainingPomodoros - 1) {
        totalSeconds += breakSeconds(completedBlocks);
      }
    }
  }

  const finish = new Date(Date.now() + totalSeconds * 1000);
  const hh = String(finish.getHours()).padStart(2, '0');
  const mm = String(finish.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function generateYouTubeSummary(
  dateStr: string,
  sessions: SessionRecord[],
  tasks: Task[],
  categories: Category[],
  lang: Language
): string {
  const todaySessions = sessions.filter((s) => s.date === dateStr && s.status === 'completed');
  const totalMinutes = todaySessions.reduce((acc, s) => acc + s.actualMinutes, 0);
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const lines: string[] = [
    t(lang, 'ytHeader', { date: dateStr }),
    t(lang, 'ytTime', {
      time: formatMinutesHuman(totalMinutes),
      blocks: todaySessions.length,
    }),
    '',
    t(lang, 'ytTasksHeader'),
  ];

  if (tasks.length === 0) {
    lines.push(t(lang, 'ytNoTasks'));
  } else {
    for (const task of tasks) {
      const mark = task.completed ? '[x]' : '[ ]';
      const cat = catMap.get(task.categoryId) ?? t(lang, 'noTag');
      lines.push(
        `${mark} ${task.title} (${cat}) — ${task.completedPomodoros}/${task.estimatedPomodoros}`
      );
    }
  }

  lines.push('', t(lang, 'ytFooter'));
  return lines.join('\n');
}
