import { Component, type ErrorInfo, type ReactNode } from 'react';
import { t } from '../i18n/translations';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Just Juanma Focus crashed', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const language = document.documentElement.lang === 'en' ? 'en' : 'es';
    return (
      <div className="error-fallback" role="alert">
        <h1>{t(language, 'errorTitle')}</h1>
        <p>{t(language, 'errorDescription')}</p>
        <button type="button" className="btn-small" onClick={() => window.location.reload()}>
          {t(language, 'errorReload')}
        </button>
      </div>
    );
  }
}
