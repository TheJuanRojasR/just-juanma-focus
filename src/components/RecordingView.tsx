import { useEffect } from 'react';
import { Moon, Pause, Play, Sun, X } from 'lucide-react';
import type { AppSettings, Language, Task, ThemeMode, TimerMode } from '../types';
import { t } from '../i18n/translations';
import { FlipClock } from './FlipClock';
import type { QuoteItem } from '../data/quotes';

interface RecordingViewProps {
  isObsMode: boolean;
  mode: TimerMode;
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  blockNumber: number;
  settings: AppSettings;
  theme: ThemeMode;
  language: Language;
  tasks: Task[];
  activeTaskId: string | null;
  todayMinutes: number;
  todayBlocks: number;
  quote: QuoteItem;
  onToggleRun: () => void;
  onToggleTheme: () => void;
  onExit: () => void;
}

export function RecordingView({
  isObsMode,
  mode,
  secondsLeft,
  totalSeconds,
  isRunning,
  blockNumber,
  settings,
  theme,
  language,
  tasks,
  activeTaskId,
  todayMinutes,
  todayBlocks,
  quote,
  onToggleRun,
  onToggleTheme,
  onExit,
}: RecordingViewProps) {
  const safe = Math.max(0, Math.floor(secondsLeft));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');

  const activeTask = tasks.find((task) => task.id === activeTaskId) ?? null;

  useEffect(() => {
    if (isObsMode) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isObsMode, onExit]);
  const elapsedPct =
    totalSeconds > 0 ? Math.max(0, Math.min(100, ((totalSeconds - secondsLeft) / totalSeconds) * 100)) : 0;

  const modeLabel =
    mode === 'focus'
      ? t(language, 'modeFocus')
      : mode === 'shortBreak'
      ? t(language, 'modeShortBreak')
      : t(language, 'modeLongBreak');

  return (
    <div className={`recording-overlay ${isObsMode ? 'obs-mode' : ''}`}>
      {!isObsMode && (
        <div className="rec-exit-hover">
          <button
            type="button"
            className="icon-btn square"
            onClick={onToggleTheme}
            title={t(language, 'toggleTheme')}
            aria-label={t(language, 'toggleTheme')}
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <button type="button" className="icon-btn" onClick={onToggleRun}>
            {isRunning ? <Pause size={14} /> : <Play size={14} />}
            <span>{isRunning ? t(language, 'pause') : t(language, 'start')}</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onExit}
            aria-keyshortcuts="Escape"
            title={`${t(language, 'exitRecording')} (Esc)`}
          >
            <X size={14} />
            <span>{t(language, 'exitRecording')}</span>
          </button>
        </div>
      )}

      <div className="recording-layout">
        <div className="rec-timer-col">
          <div className="rec-brand-row">
            <span className="block-badge mono">
              {modeLabel} ·{' '}
              {t(language, 'blockLabel', {
                current: blockNumber,
                total: settings.longBreakInterval,
              })}
            </span>
          </div>

          <FlipClock minutes={mm} seconds={ss} compact={isObsMode} />

          <div className="rec-progress-track">
            <div
              className="rec-progress-fill"
              style={{ width: `${elapsedPct}%` }}
            />
          </div>

          <div className="rec-bottom-info">
            <span className="rec-active-task" title={activeTask?.title ?? undefined}>
              {activeTask ? activeTask.title : '\u00A0'}
            </span>
          </div>

          <div className="rec-quote-wrap">
            <p className="rec-quote-text">“{quote[language]}”</p>
            <span className="rec-quote-author">{quote.author}</span>
          </div>

          <div className="rec-meta-row mono">
            {t(language, 'blocksTodayLabel', {
              min: Math.round(todayMinutes),
              blocks: todayBlocks,
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
