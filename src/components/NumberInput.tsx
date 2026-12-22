import { useState } from 'react';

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
  const [editingText, setEditingText] = useState<string | null>(null);
  const text = editingText ?? String(value);

  function handleChange(raw: string) {
    const digitsOnly = raw.replace(/[^\d]/g, '');
    setEditingText(digitsOnly);
    if (digitsOnly !== '') {
      const parsed = parseInt(digitsOnly, 10);
      if (Number.isFinite(parsed)) {
        onChange(parsed);
      }
    }
  }

  function handleBlur() {
    if (editingText === null || editingText === '') {
      setEditingText(null);
      return;
    }
    const parsed = parseInt(editingText, 10);
    const clamped = Number.isFinite(parsed)
      ? Math.max(min, Math.min(max, parsed))
      : Math.max(min, Math.min(max, value));
    setEditingText(null);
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
      onFocus={() => setEditingText(String(value))}
      onChange={(e) => handleChange(e.target.value)}
      onBlur={handleBlur}
    />
  );
}
