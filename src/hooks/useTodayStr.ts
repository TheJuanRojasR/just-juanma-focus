import { useEffect, useState } from 'react';
import { getTodayStr } from '../utils/date';

/**
 * Returns today's local YYYY-MM-DD key and refreshes it at midnight and when the
 * tab becomes visible again.
 */
export function useTodayStr(): string {
  const [today, setToday] = useState(() => getTodayStr());

  useEffect(() => {
    let timeoutId: number | undefined;

    const refresh = () => {
      const next = getTodayStr();
      setToday((prev) => (prev === next ? prev : next));
    };

    const scheduleMidnightRefresh = () => {
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        0,
        50
      );
      timeoutId = window.setTimeout(
        () => {
          refresh();
          scheduleMidnightRefresh();
        },
        Math.max(1000, nextMidnight.getTime() - now.getTime())
      );
    };

    refresh();
    scheduleMidnightRefresh();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return today;
}
