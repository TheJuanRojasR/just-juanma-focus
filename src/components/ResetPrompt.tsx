import { memo, useEffect, useRef, type MouseEvent } from 'react';
import type { Language } from '../types';
import { t } from '../i18n/translations';

interface ResetPromptProps {
  elapsedMinutes: number;
  language: Language;
  onSave: () => void;
  onDiscard: () => void;
  onContinue: () => void;
}

export const ResetPrompt = memo(function ResetPrompt({
  elapsedMinutes,
  language,
  onSave,
  onDiscard,
  onContinue,
}: ResetPromptProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onContinueRef = useRef(onContinue);

  useEffect(() => {
    onContinueRef.current = onContinue;
  }, [onContinue]);

  useEffect(() => {
    const previousActive = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;

    const getFocusable = () => {
      if (!dialog) return [] as HTMLElement[];
      return Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled])')).filter(
        (el) => el.offsetParent !== null
      );
    };

    getFocusable()[0]?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onContinueRef.current();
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
        if (active === first || !dialog?.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialog?.contains(active)) {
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

  return (
    <div className="modal-backdrop" onClick={onContinue}>
      <div
        ref={dialogRef}
        className="modal reset-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-prompt-title"
        onClick={(e: MouseEvent) => e.stopPropagation()}
      >
        <div className="reset-modal-body">
          <h2 id="reset-prompt-title" className="card-title">
            {t(language, 'resetPromptTitle', { minutes: elapsedMinutes })}
          </h2>
          <p className="reset-modal-description">{t(language, 'resetPromptDescription')}</p>
          <div className="reset-modal-actions">
            <button type="button" className="btn-small reset-save-btn" onClick={onSave}>
              {t(language, 'resetSaveAndCount')}
            </button>
            <button type="button" className="btn-small outline" onClick={onDiscard}>
              {t(language, 'resetDiscard')}
            </button>
            <button type="button" className="btn-small outline" onClick={onContinue}>
              {t(language, 'resetKeepWorking')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
