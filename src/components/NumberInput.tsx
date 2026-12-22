import { useEffect, useState } from 'react';

interface NumberInputProps {
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  className?: string;
  ariaLabel?: string;
}

export function NumberInput({
  value,
  min,
  max,
  onChange,
  className = 'input mono',
  ariaLabel,
}: NumberInputProps) {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(String(value));
    }
  }, [value, focused]);

  function handleChange(raw: string) {
    const digitsOnly = raw.replace(/[^\d]/g, '');
    setText(digitsOnly);
    if (digitsOnly !== '') {
      const parsed = parseInt(digitsOnly, 10);
      if (Number.isFinite(parsed)) {
        onChange(parsed);
      }
    }
  }

  function handleBlur() {
    setFocused(false);
    if (text === '') {
      setText(String(value));
      return;
    }
    const parsed = parseInt(text, 10);
    const clamped = Number.isFinite(parsed)
      ? Math.max(min, Math.min(max, parsed))
      : Math.max(min, Math.min(max, value));
    setText(String(clamped));
    onChange(clamped);
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      className={className}
      value={text}
      aria-label={ariaLabel}
      onFocus={() => setFocused(true)}
      onChange={(e) => handleChange(e.target.value)}
      onBlur={handleBlur}
    />
  );
}
