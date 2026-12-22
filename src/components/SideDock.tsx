import { memo } from 'react';
import { BarChart3, Moon, Settings, Sun, Timer, Video } from 'lucide-react';
import type { Language, ThemeMode } from '../types';
import { t } from '../i18n/translations';

interface SideDockProps {
  activeTab: 'focus' | 'stats';
  theme: ThemeMode;
  language: Language;
  onTabChange: (tab: 'focus' | 'stats') => void;
  onEnterRecording: () => void;
  onToggleTheme: () => void;
  onToggleLanguage: () => void;
  onOpenSettings: () => void;
}

export const SideDock = memo(function SideDock({
  activeTab,
  theme,
  language,
  onTabChange,
  onEnterRecording,
  onToggleTheme,
  onToggleLanguage,
  onOpenSettings,
}: SideDockProps) {
  return (
    <aside className="side-dock" aria-label={t(language, 'appUtilities')}>
      <div className="side-dock-group">
        <button
          type="button"
          className={`side-dock-btn ${activeTab === 'focus' ? 'active' : ''}`}
          onClick={() => onTabChange('focus')}
          title={t(language, 'navFocus')}
          aria-label={t(language, 'navFocus')}
        >
          <Timer size={18} />
        </button>

        <button
          type="button"
          className={`side-dock-btn ${activeTab === 'stats' ? 'active' : ''}`}
          onClick={() => onTabChange('stats')}
          title={t(language, 'navStats')}
          aria-label={t(language, 'navStats')}
        >
          <BarChart3 size={18} />
        </button>
      </div>

      <span className="side-dock-sep" aria-hidden="true" />

      <div className="side-dock-group">
        <button
          type="button"
          className="side-dock-btn"
          onClick={onEnterRecording}
          title={t(language, 'recordingMode')}
          aria-label={t(language, 'recordingMode')}
        >
          <Video size={18} />
        </button>

        <button
          type="button"
          className="side-dock-btn"
          onClick={onToggleTheme}
          title={t(language, 'toggleTheme')}
          aria-label={t(language, 'toggleTheme')}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <button
          type="button"
          className="side-dock-btn side-dock-lang mono"
          onClick={onToggleLanguage}
          title={t(language, 'toggleLanguage')}
          aria-label={t(language, 'toggleLanguage')}
        >
          {language === 'es' ? 'EN' : 'ES'}
        </button>

        <button
          type="button"
          className="side-dock-btn"
          onClick={onOpenSettings}
          title={t(language, 'settings')}
          aria-label={t(language, 'settings')}
        >
          <Settings size={18} />
        </button>
      </div>
    </aside>
  );
});
