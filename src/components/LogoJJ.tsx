import type { ThemeMode } from '../types';

interface LogoJJProps {
  size?: number;
  theme?: ThemeMode;
  className?: string;
}

export function LogoJJ({ size = 34, theme = 'dark', className }: LogoJJProps) {
  const src = theme === 'light' ? './logo-light.png' : './logo-dark.png';
  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        borderRadius: Math.max(6, Math.round(size * 0.22)),
        overflow: 'hidden',
        flexShrink: 0,
        background: theme === 'light' ? '#ffffff' : '#000000',
      }}
    >
      <img
        src={src}
        alt="Just Juanma logo"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: 'scale(1.48)',
          display: 'block',
        }}
      />
    </span>
  );
}
