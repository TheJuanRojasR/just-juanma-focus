import { useEffect, useRef, useState } from 'react';

interface FlipUnitProps {
  value: string;
  compact?: boolean;
}

function FlipUnit({ value, compact }: FlipUnitProps) {
  const [current, setCurrent] = useState(value);
  const [previous, setPrevious] = useState(value);
  const [flipKey, setFlipKey] = useState(0);
  const prevRef = useRef(value);

  useEffect(() => {
    if (value !== prevRef.current) {
      setPrevious(prevRef.current);
      setCurrent(value);
      setFlipKey((k) => k + 1);
      prevRef.current = value;
    }
  }, [value]);

  const isFlipping = flipKey > 0 && previous !== current;

  return (
    <div className={`flip-card ${compact ? 'compact' : ''}`} aria-hidden="true">
      {/* Static upper half: new digit */}
      <div className="flip-half flip-top">
        <span className="flip-digit">{current}</span>
      </div>

      {/* Static lower half: old digit while flipping, new digit when settled */}
      <div className="flip-half flip-bottom">
        <span className="flip-digit">{isFlipping ? previous : current}</span>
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
