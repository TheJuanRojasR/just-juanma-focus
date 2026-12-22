export type TimerMode = 'focus' | 'shortBreak' | 'longBreak';
export type ThemeMode = 'dark' | 'light';
export type Language = 'es' | 'en';
export type SessionStatus = 'completed' | 'cancelled';
export type ProductiveSlot = 'morning' | 'afternoon' | 'night';

export interface BreakCountsToday {
  date: string; // YYYY-MM-DD (local time)
  shortBreak: number;
  longBreak: number;
}

export interface ToastOptions {
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

export interface TimerState {
  mode: TimerMode;
  secondsLeft: number;
  phaseDurationSeconds: number;
  isRunning: boolean;
  endsAt: number | null; // epoch ms when the running phase ends
  sessionStartedAt: string | null; // ISO string for the current focus session
}

export interface Category {
  id: string;
  name: string;
  isDefault?: boolean;
}

export interface Task {
  id: string;
  title: string;
  categoryId: string;
  estimatedPomodoros: number;
  completedPomodoros: number;
  completed: boolean;
  createdAt: string;
  completedAt: string | null;
}

export interface SessionRecord {
  id: string;
  date: string; // YYYY-MM-DD (local time)
  startedAt: string; // ISO string
  endedAt: string; // ISO string
  hourOfDay: number; // 0-23
  plannedMinutes: number;
  actualMinutes: number;
  status: SessionStatus;
  taskId: string | null;
  taskTitle: string | null;
  categoryId: string | null;
}

export interface AppSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  soundEnabled: boolean;
  soundVolume: number; // 0..1
  notificationsEnabled: boolean;
  dailyGoalMinutes: number;
  theme: ThemeMode;
  language: Language;
}

export interface AppState {
  version: number;
  settings: AppSettings;
  categories: Category[];
  tasks: Task[];
  sessions: SessionRecord[];
  activeTaskId: string | null;
  completedFocusBlocksToday: number;
  lastActiveDate: string; // YYYY-MM-DD
  breakCountsToday: BreakCountsToday;
}
