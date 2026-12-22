import { describe, expect, it } from 'vitest';
import type { AppSettings } from '../../types';
import { DEFAULT_SETTINGS } from '../storage';
import {
  createIdleTimer,
  getModeDurationSeconds,
  getRemainingSeconds,
  parsePersistedTimer,
} from '../timer';

const settings: AppSettings = {
  ...DEFAULT_SETTINGS,
  focusMinutes: 50,
  shortBreakMinutes: 10,
  longBreakMinutes: 20,
};

describe('getModeDurationSeconds', () => {
  it('returns the configured duration for each mode', () => {
    expect(getModeDurationSeconds('focus', settings)).toBe(3000);
    expect(getModeDurationSeconds('shortBreak', settings)).toBe(600);
    expect(getModeDurationSeconds('longBreak', settings)).toBe(1200);
  });
});

describe('createIdleTimer', () => {
  it('creates a paused timer with the requested mode duration', () => {
    expect(createIdleTimer('focus', settings)).toEqual({
      mode: 'focus',
      secondsLeft: 3000,
      phaseDurationSeconds: 3000,
      isRunning: false,
      endsAt: null,
      sessionStartedAt: null,
    });
    expect(createIdleTimer('longBreak', settings)).toEqual({
      mode: 'longBreak',
      secondsLeft: 1200,
      phaseDurationSeconds: 1200,
      isRunning: false,
      endsAt: null,
      sessionStartedAt: null,
    });
  });
});

describe('getRemainingSeconds', () => {
  it('uses secondsLeft while paused', () => {
    const timer = {
      mode: 'focus' as const,
      secondsLeft: 1234,
      phaseDurationSeconds: 3000,
      isRunning: false,
      endsAt: null,
      sessionStartedAt: null,
    };
    expect(getRemainingSeconds(timer, 1000)).toBe(1234);
  });

  it('derives remaining time from endsAt while running', () => {
    const now = 1_000_000;
    const timer = {
      mode: 'focus' as const,
      secondsLeft: 3000,
      phaseDurationSeconds: 3000,
      isRunning: true,
      endsAt: now + 61_000,
      sessionStartedAt: null,
    };
    expect(getRemainingSeconds(timer, now)).toBe(61);
    expect(getRemainingSeconds(timer, now + 1000)).toBe(60);
    expect(getRemainingSeconds(timer, now + 61_000)).toBe(0);
    expect(getRemainingSeconds(timer, now + 999_000)).toBe(0);
  });

  it('clamps remaining time to the phase duration', () => {
    const now = 1_000_000;
    const timer = {
      mode: 'focus' as const,
      secondsLeft: 3000,
      phaseDurationSeconds: 3000,
      isRunning: true,
      endsAt: now + 999_000_000,
      sessionStartedAt: null,
    };
    expect(getRemainingSeconds(timer, now)).toBe(3000);
  });
});

describe('parsePersistedTimer', () => {
  const NOW = 1_700_000_000_000;

  it('falls back to an idle focus timer for invalid payloads', () => {
    const invalidPayloads: unknown[] = [
      null,
      'nope',
      [],
      {},
      { version: 2, mode: 'focus', phaseDurationSeconds: 3000 },
      { version: 1, mode: 'nope', phaseDurationSeconds: 3000 },
      { version: 1, mode: 'focus', phaseDurationSeconds: 0 },
      { version: 1, mode: 'focus', phaseDurationSeconds: 3000, isRunning: false, secondsLeft: -1 },
      {
        version: 1,
        mode: 'focus',
        phaseDurationSeconds: 3000,
        isRunning: false,
        secondsLeft: 0,
      },
    ];
    for (const payload of invalidPayloads) {
      expect(parsePersistedTimer(payload, settings, NOW)).toEqual(
        createIdleTimer('focus', settings)
      );
    }
  });

  it('restores a paused timer with its mode and remaining seconds', () => {
    const restored = parsePersistedTimer(
      {
        version: 1,
        mode: 'shortBreak',
        phaseDurationSeconds: 600,
        secondsLeft: 245,
        isRunning: false,
        endsAt: null,
        sessionStartedAt: '2026-12-22T10:00:00.000Z',
      },
      settings,
      NOW
    );
    expect(restored).toEqual({
      mode: 'shortBreak',
      secondsLeft: 245,
      phaseDurationSeconds: 600,
      isRunning: false,
      endsAt: null,
      sessionStartedAt: null,
    });
  });

  it('restores a running timer computing remaining time from endsAt', () => {
    const endsAt = NOW + 61_500;
    const restored = parsePersistedTimer(
      {
        version: 1,
        mode: 'focus',
        phaseDurationSeconds: 3000,
        secondsLeft: 999,
        isRunning: true,
        endsAt,
        sessionStartedAt: '2026-12-22T10:00:00.000Z',
      },
      settings,
      NOW
    );
    expect(restored).toEqual({
      mode: 'focus',
      secondsLeft: 62,
      phaseDurationSeconds: 3000,
      isRunning: true,
      endsAt,
      sessionStartedAt: '2026-12-22T10:00:00.000Z',
    });
  });

  it('returns a finished running timer with zero remaining so completion can be processed', () => {
    const endsAt = NOW - 5000;
    const restored = parsePersistedTimer(
      {
        version: 1,
        mode: 'focus',
        phaseDurationSeconds: 3000,
        secondsLeft: 10,
        isRunning: true,
        endsAt,
        sessionStartedAt: '2026-12-22T10:00:00.000Z',
      },
      settings,
      NOW
    );
    expect(restored).toMatchObject({
      mode: 'focus',
      secondsLeft: 0,
      isRunning: true,
      endsAt,
    });
  });

  it('treats a running timer with an invalid endsAt as paused when remaining is valid', () => {
    const restored = parsePersistedTimer(
      {
        version: 1,
        mode: 'focus',
        phaseDurationSeconds: 3000,
        secondsLeft: 250,
        isRunning: true,
        endsAt: 'soon',
      },
      settings,
      NOW
    );
    expect(restored).toEqual({
      mode: 'focus',
      secondsLeft: 250,
      phaseDurationSeconds: 3000,
      isRunning: false,
      endsAt: null,
      sessionStartedAt: null,
    });
  });

  it('drops invalid sessionStartedAt values', () => {
    const restored = parsePersistedTimer(
      {
        version: 1,
        mode: 'focus',
        phaseDurationSeconds: 3000,
        secondsLeft: 2999,
        isRunning: false,
        sessionStartedAt: 'not-a-date',
      },
      settings,
      NOW
    );
    expect(restored.sessionStartedAt).toBeNull();
  });
});
