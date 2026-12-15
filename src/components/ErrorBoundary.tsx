import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let msg = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(msg) as { error?: string; path?: string };
      if (parsed.error) {
        msg = parsed.path ? `${parsed.error} (${parsed.path})` : parsed.error;
      }
    } catch {
      // plain error
    }
    return { hasError: true, message: msg };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('NIBO UI ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#F7F9FC] dark:bg-[#090E1A] text-[#0B1220] dark:text-[#F1F5F9]">
          <div className="max-w-md w-full bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center">
            <h1 className="font-display text-2xl font-semibold">Something interrupted NIBO</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-3 leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 px-6 py-3 rounded-xl bg-[#0891B2] hover:bg-[#06B6D4] text-white text-sm font-medium transition-colors"
            >
              Reload NIBO
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
