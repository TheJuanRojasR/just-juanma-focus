import { memo, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Download, Trash2, Upload, Volume2, X } from 'lucide-react';
import type { AppSettings, Language } from '../types';
import { t } from '../i18n/translations';
import { playChime } from '../utils/sound';
import type { BackupParseError } from '../utils/storage';
import { NumberInput } from './NumberInput';

type SettingsTab = 'timer' | 'audio' | 'data';

interface SettingsModalProps {
  settings: AppSettings;
  language: Language;
  onClose: () => void;
  onSaveSettings: (next: AppSettings) => void;
  onExportBackup: () => void;
  onImportBackup: (
    jsonText: string
  ) => { ok: true; sessions: number; tasks: number } | { ok: false; error: BackupParseError };
  onLoadDemo: () => void;
  onClearAll: () => void;
}

export const SettingsModal = memo(function SettingsModal({
  settings,
  language,
  onClose,
  onSaveSettings,
  onExportBackup,
  onImportBackup,
  onLoadDemo,
  onClearAll,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>('timer');
  const [draft, setDraft] = useState<AppSettings>({ ...settings });
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);

  // Keep the draft in sync when data operations replace settings from outside
  // (backup import, clear all) so a later save cannot overwrite imported values.
  useEffect(() => {
    setDraft({ ...settings });
  }, [settings]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(settings);

  function requestClose() {
    if (isDirty && !window.confirm(t(language, 'discardSettingsConfirm'))) return;
    onCloseRef.current();
  }

  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;

  useEffect(() => {
    const previousActive = document.activeElement as HTMLElement | null;
    const modal = modalRef.current;

    const getFocusable = () => {
      if (!modal) return [] as HTMLElement[];
      return Array.from(
        modal.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);
    };

    getFocusable()[0]?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        requestCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = getFocusable();
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey) {
        if (active === first || !modal?.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !modal?.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      previousActive?.focus?.();
    };
  }, []);

  function handleSave() {
    onSaveSettings({
      ...draft,
      focusMinutes: Math.max(1, Math.min(180, Math.round(draft.focusMinutes) || 50)),
      shortBreakMinutes: Math.max(1, Math.min(60, Math.round(draft.shortBreakMinutes) || 10)),
      longBreakMinutes: Math.max(1, Math.min(90, Math.round(draft.longBreakMinutes) || 20)),
      longBreakInterval: Math.max(1, Math.min(12, Math.round(draft.longBreakInterval) || 4)),
      dailyGoalMinutes: Math.max(10, Math.min(960, Math.round(draft.dailyGoalMinutes) || 120)),
    });
    onClose();
  }

  async function toggleNotifications() {
    if (draft.notificationsEnabled) {
      setDraft({ ...draft, notificationsEnabled: false });
      return;
    }
    if (typeof Notification === 'undefined') {
      setStatusMsg(t(language, 'notificationsDenied'));
      return;
    }
    const perm =
      Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (perm === 'granted') {
      setDraft({ ...draft, notificationsEnabled: true });
      setStatusMsg(null);
    } else {
      setStatusMsg(t(language, 'notificationsDenied'));
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const result = onImportBackup(content);
      if (result.ok) {
        setStatusMsg(
          t(language, 'importSuccess', {
            sessions: result.sessions,
            tasks: result.tasks,
          })
        );
      } else {
        const errorKey =
          result.error === 'unsupported_version'
            ? 'importErrorVersion'
            : result.error === 'too_large'
              ? 'importErrorTooLarge'
              : 'importErrorInvalid';
        setStatusMsg(t(language, errorKey));
      }
    };
    reader.onerror = () => {
      setStatusMsg(t(language, 'importErrorInvalid'));
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <div className="modal-backdrop" onClick={requestClose}>
      <div
        ref={modalRef}
        className="modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
      >
        <div className="modal-header">
          <h2 id="settings-modal-title" className="card-title">
            {t(language, 'settingsTitle')}
          </h2>
          <button
            type="button"
            className="task-icon-btn"
            onClick={requestClose}
            aria-label={t(language, 'close')}
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-tabs" role="tablist">
          {(['timer', 'audio', 'data'] as SettingsTab[]).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`modal-tab ${tab === id ? 'active' : ''}`}
              onClick={() => {
                setTab(id);
                setStatusMsg(null);
              }}
            >
              {id === 'timer'
                ? t(language, 'tabTimer')
                : id === 'audio'
                  ? t(language, 'tabAudio')
                  : t(language, 'tabData')}
            </button>
          ))}
        </div>

        <div className="modal-body">
          {tab === 'timer' && (
            <>
              <div className="field-grid">
                <label className="field">
                  <span>{t(language, 'focusDuration')}</span>
                  <NumberInput
                    min={1}
                    max={180}
                    value={draft.focusMinutes}
                    onChange={(v) => setDraft({ ...draft, focusMinutes: v })}
                  />
                </label>
                <label className="field">
                  <span>{t(language, 'shortBreakDuration')}</span>
                  <NumberInput
                    min={1}
                    max={60}
                    value={draft.shortBreakMinutes}
                    onChange={(v) => setDraft({ ...draft, shortBreakMinutes: v })}
                  />
                </label>
                <label className="field">
                  <span>{t(language, 'longBreakDuration')}</span>
                  <NumberInput
                    min={1}
                    max={90}
                    value={draft.longBreakMinutes}
                    onChange={(v) => setDraft({ ...draft, longBreakMinutes: v })}
                  />
                </label>
                <label className="field">
                  <span>{t(language, 'longBreakInterval')}</span>
                  <NumberInput
                    min={1}
                    max={12}
                    value={draft.longBreakInterval}
                    onChange={(v) => setDraft({ ...draft, longBreakInterval: v })}
                  />
                </label>
              </div>

              <label className="field">
                <span>{t(language, 'dailyGoalMinutes')}</span>
                <NumberInput
                  min={10}
                  max={960}
                  value={draft.dailyGoalMinutes}
                  onChange={(v) => setDraft({ ...draft, dailyGoalMinutes: v })}
                />
              </label>

              <div className="toggle-row">
                <span id="setting-auto-start-breaks">{t(language, 'autoStartBreaks')}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.autoStartBreaks}
                  aria-labelledby="setting-auto-start-breaks"
                  className={`toggle-switch ${draft.autoStartBreaks ? 'on' : ''}`}
                  onClick={() => setDraft({ ...draft, autoStartBreaks: !draft.autoStartBreaks })}
                />
              </div>

              <div className="toggle-row">
                <span id="setting-auto-start-focus">{t(language, 'autoStartFocus')}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.autoStartFocus}
                  aria-labelledby="setting-auto-start-focus"
                  className={`toggle-switch ${draft.autoStartFocus ? 'on' : ''}`}
                  onClick={() => setDraft({ ...draft, autoStartFocus: !draft.autoStartFocus })}
                />
              </div>
            </>
          )}

          {tab === 'audio' && (
            <>
              <div className="toggle-row">
                <span id="setting-sound-enabled">{t(language, 'soundEnabled')}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.soundEnabled}
                  aria-labelledby="setting-sound-enabled"
                  className={`toggle-switch ${draft.soundEnabled ? 'on' : ''}`}
                  onClick={() => setDraft({ ...draft, soundEnabled: !draft.soundEnabled })}
                />
              </div>

              <div className="settings-box">
                <div className="settings-volume-header">
                  <span>{t(language, 'soundVolume')}</span>
                  <span className="mono">{Math.round(draft.soundVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={draft.soundVolume}
                  aria-label={t(language, 'soundVolume')}
                  onChange={(e) => setDraft({ ...draft, soundVolume: Number(e.target.value) })}
                />
                <div>
                  <button
                    type="button"
                    className="btn-small outline"
                    onClick={() => playChime('focusEnd', draft.soundVolume)}
                  >
                    <Volume2 size={14} />
                    <span>{t(language, 'testSound')}</span>
                  </button>
                </div>
              </div>

              <div className="toggle-row">
                <span id="setting-notifications-enabled">
                  {t(language, 'notificationsEnabled')}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draft.notificationsEnabled}
                  aria-labelledby="setting-notifications-enabled"
                  className={`toggle-switch ${draft.notificationsEnabled ? 'on' : ''}`}
                  onClick={toggleNotifications}
                />
              </div>
            </>
          )}

          {tab === 'data' && (
            <>
              <div className="settings-box">
                <h4>{t(language, 'dataBackupTitle')}</h4>
                <p>{t(language, 'dataBackupDesc')}</p>
                <div className="btn-row">
                  <button
                    type="button"
                    className="btn-small"
                    onClick={() => {
                      onExportBackup();
                      setStatusMsg(t(language, 'exportSuccess'));
                    }}
                  >
                    <Download size={14} />
                    <span>{t(language, 'exportBackup')}</span>
                  </button>
                  <button
                    type="button"
                    className="btn-small outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={14} />
                    <span>{t(language, 'importBackup')}</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden-file-input"
                    onChange={handleFileChange}
                  />
                </div>
              </div>

              <div className="settings-box">
                <h4>{t(language, 'qaToolsTitle')}</h4>
                <p>{t(language, 'qaToolsDesc')}</p>
                <div className="btn-row">
                  <button
                    type="button"
                    className="btn-small outline"
                    onClick={() => {
                      if (!window.confirm(t(language, 'loadDemoConfirm'))) return;
                      onLoadDemo();
                      setStatusMsg(t(language, 'demoLoaded'));
                    }}
                  >
                    <span>{t(language, 'loadDemoData')}</span>
                  </button>
                  <button
                    type="button"
                    className="btn-small outline"
                    onClick={() => {
                      if (window.confirm(t(language, 'clearAllConfirm'))) {
                        onClearAll();
                        setStatusMsg(t(language, 'dataCleared'));
                      }
                    }}
                  >
                    <Trash2 size={14} />
                    <span>{t(language, 'clearAllData')}</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {statusMsg && (
            <div className="status-msg" role="status" aria-live="polite">
              {statusMsg}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn-small outline" onClick={requestClose}>
            {t(language, 'close')}
          </button>
          <button type="button" className="btn-small" onClick={handleSave}>
            {t(language, 'saveSettings')}
          </button>
        </div>
      </div>
    </div>
  );
});
