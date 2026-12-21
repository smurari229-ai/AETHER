import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('AETHER UI error boundary caught:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen hud-canvas flex items-center justify-center px-4 text-slate-100">
          <div className="hud-panel max-w-md w-full p-6 text-center space-y-4">
            <h1 className="font-display text-lg font-semibold text-cyan-200">
              Kuch galat ho gaya, dobara try karein
            </h1>
            <p className="text-xs text-slate-400">
              Interface mein ek unexpected error aa gaya. Reload karke dobara try karein — aapki saved memory safe hai.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors"
            >
              Reload AETHER
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
