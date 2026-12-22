import { useEffect, useRef, useState } from 'react';

interface FlipUnitProps {
  value: string;
  compact?: boolean;
}

const FLIP_ANIMATION_MS = 600;

function FlipUnit({ value, compact }: FlipUnitProps) {
  const [current, setCurrent] = useState(value);
  const [previous, setPrevious] = useState(value);
  const [flipKey, setFlipKey] = useState(0);
  const [isFlipping, setIsFlipping] = useState(false);
  const prevRef = useRef(value);

  useEffect(() => {
    if (value !== prevRef.current) {
      setPrevious(prevRef.current);
      setCurrent(value);
      setFlipKey((k) => k + 1);
      setIsFlipping(true);
      prevRef.current = value;
    }
  }, [value]);

  useEffect(() => {
    if (!isFlipping) return;
    const id = window.setTimeout(() => setIsFlipping(false), FLIP_ANIMATION_MS);
    return () => window.clearTimeout(id);
  }, [isFlipping, flipKey]);

  return (
    <div className={`flip-card ${compact ? 'compact' : ''}`} aria-hidden="true">
      {/* Static halves: new digit (also what reduced-motion users see) */}
      <div className="flip-half flip-top">
        <span className="flip-digit">{current}</span>
      </div>

      <div className="flip-half flip-bottom">
        <span className="flip-digit">{current}</span>
      </div>

      {/* Animated mechanical flaps */}
      {isFlipping && (
        <div key={flipKey} className="flip-anim-layer">
          <div className="flip-half flip-top flip-flap-top">
            <span className="flip-digit">{previous}</span>
          </div>
          <div className="flip-half flip-bottom flip-flap-bottom">
            <span className="flip-digit">{current}</span>
          </div>
        </div>
      )}

      {/* Center horizontal split hinge */}
      <div className="flip-divider" />
    </div>
  );
}

interface FlipClockProps {
  minutes: string;
  seconds: string;
  compact?: boolean;
}

export function FlipClock({ minutes, seconds, compact = false }: FlipClockProps) {
  return (
    <div
      className={`flip-clock ${compact ? 'compact' : ''}`}
      role="timer"
      aria-live="off"
      aria-label={`${minutes}:${seconds}`}
    >
      <FlipUnit value={minutes} compact={compact} />
      <FlipUnit value={seconds} compact={compact} />
    </div>
  );
}
