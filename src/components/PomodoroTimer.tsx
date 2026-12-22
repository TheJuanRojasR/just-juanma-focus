import type { AppSettings, Language, Task, TimerMode } from '../types';
import { t } from '../i18n/translations';
import { formatMinutesHuman } from '../utils/stats';
import type { QuoteItem } from '../data/quotes';

interface PomodoroTimerProps {
  mode: TimerMode;
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  blockNumber: number;
  settings: AppSettings;
  language: Language;
  activeTask: Task | null;
  todayMinutes: number;
  finishAt: string | null;
  quote: QuoteItem;
  modeCounts: Record<TimerMode, number>;
  onModeChange: (mode: TimerMode) => void;
}

function splitClock(totalSec: number): { mm: string; ss: string } {
  const safe = Math.max(0, Math.floor(totalSec));
  return {
    mm: String(Math.floor(safe / 60)).padStart(2, '0'),
    ss: String(safe % 60).padStart(2, '0'),
  };
}

export function PomodoroTimer({
  mode,
  secondsLeft,
  totalSeconds,
  isRunning,
  blockNumber,
  settings,
  language,
  activeTask,
  todayMinutes,
  finishAt,
  quote,
  modeCounts,
  onModeChange,
}: PomodoroTimerProps) {
  const radius = 132;
  const circumference = 2 * Math.PI * radius;
  const ratio = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0;
  const dashOffset = circumference * (1 - ratio);

  const goalProgress = Math.min(
    100,
    Math.round((todayMinutes / Math.max(1, settings.dailyGoalMinutes)) * 100)
  );

  const { mm, ss } = splitClock(secondsLeft);

  return (
    <section
      className={`focus-stage ${activeTask ? 'has-active-task' : 'no-active-task'}`}
      aria-label={t(language, 'pomodoroTimerAria')}
    >
      <div className="mode-tabs-inline" role="tablist">
        {(['focus', 'shortBreak', 'longBreak'] as TimerMode[]).map((tabMode) => {
          const isActive = mode === tabMode;
          const isBlocked = isRunning && !isActive;
          const label =
            tabMode === 'focus'
              ? t(language, 'modeFocus')
              : tabMode === 'shortBreak'
                ? t(language, 'modeShortBreak')
                : t(language, 'modeLongBreak');
          const shortLabel =
            tabMode === 'focus'
              ? t(language, 'focusShort')
              : tabMode === 'shortBreak'
                ? t(language, 'shortBreakShort')
                : t(language, 'longBreakShort');
          return (
            <button
              key={tabMode}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={label}
              disabled={isBlocked}
              className={`mode-tab-inline ${isActive ? 'active' : ''}`}
              title={isBlocked ? t(language, 'pauseBeforeModeChange') : undefined}
              onClick={() => onModeChange(tabMode)}
            >
              <span className="mode-tab-label-full">{label}</span>
              <span className="mode-tab-label-short">{shortLabel}</span>
              <span className="mode-count mono">{modeCounts[tabMode]}</span>
            </button>
          );
        })}
      </div>

      <div className="ring-wrapper stage-ring">
        <svg className="ring-svg" viewBox="0 0 288 288" aria-hidden="true">
          <circle className="ring-track" cx="144" cy="144" r={radius} />
          <circle
            className="ring-progress"
            cx="144"
            cy="144"
            r={radius}
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="ring-center">
          <span className="timer-digits stage-digits mono">
            {mm}
            <span className="timer-colon">:</span>
            {ss}
          </span>
          <span className="block-badge mono">
            {t(language, 'blockLabel', {
              current: blockNumber,
              total: settings.longBreakInterval,
            })}
          </span>
        </div>
      </div>

      {activeTask && (
        <div className="stage-active-task" title={activeTask.title}>
          {activeTask.title}
        </div>
      )}

      <div className="stage-quote-wrap">
        <p className="stage-quote-text">“{quote[language]}”</p>
        <span className="stage-quote-author">{quote.author}</span>
      </div>

      <div className="today-bar stage-today-bar">
        <div className="today-metrics">
          <span>
            {t(language, 'todayLabel')}:{' '}
            <strong className="mono">{formatMinutesHuman(todayMinutes)}</strong> /{' '}
            <span className="mono">{formatMinutesHuman(settings.dailyGoalMinutes)}</span> (
            {goalProgress}%)
          </span>
          <span>
            {t(language, 'finishAt')}:{' '}
            <strong className="mono">{finishAt ?? t(language, 'noTasksToEstimate')}</strong>
          </span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${goalProgress}%` }} />
        </div>
      </div>
    </section>
  );
}
