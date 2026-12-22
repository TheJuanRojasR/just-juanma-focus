import { memo } from 'react';
import { ListTodo, Pause, Play, RotateCcw } from 'lucide-react';
import type { Language } from '../types';
import { t } from '../i18n/translations';

interface BottomDockProps {
  isRunning: boolean;
  tasksOpen: boolean;
  language: Language;
  onToggleRun: () => void;
  onReset: () => void;
  onToggleTasks: () => void;
}

export const BottomDock = memo(function BottomDock({
  isRunning,
  tasksOpen,
  language,
  onToggleRun,
  onReset,
  onToggleTasks,
}: BottomDockProps) {
  return (
    <nav className="bottom-dock" aria-label={t(language, 'timerControls')}>
      <button
        type="button"
        className="dock-icon-btn"
        onClick={onReset}
        title={t(language, 'reset')}
        aria-label={t(language, 'reset')}
      >
        <RotateCcw size={17} />
      </button>

      <button
        type="button"
        className="dock-primary-btn"
        onClick={onToggleRun}
      >
        {isRunning ? <Pause size={16} /> : <Play size={16} />}
        <span>{isRunning ? t(language, 'pause') : t(language, 'start')}</span>
      </button>

      <button
        type="button"
        className={`dock-icon-btn ${tasksOpen ? 'active' : ''}`}
        onClick={onToggleTasks}
        title={t(language, 'tasksShort')}
        aria-label={t(language, 'tasksShort')}
        aria-expanded={tasksOpen}
        aria-controls="tasks-drawer"
      >
        <ListTodo size={17} />
      </button>
    </nav>
  );
});
