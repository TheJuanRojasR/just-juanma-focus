import type { ThemeMode } from '../types';
import { LogoJJ } from './LogoJJ';

interface HeaderProps {
  theme: ThemeMode;
  onGoHome: () => void;
}

export function Header({ theme, onGoHome }: HeaderProps) {
  return (
    <header className="header-minimal">
      <button
        type="button"
        className="brand brand-btn"
        onClick={onGoHome}
        aria-label="Just Juanma"
      >
        <LogoJJ size={30} theme={theme} />
        <span className="brand-name">Just Juanma</span>
      </button>
    </header>
  );
}
