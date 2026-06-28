"use client";

import { Component, type ReactNode } from "react";

// Error boundary — catches render crashes in child components and shows
// a friendly fallback instead of a white screen / Next.js error overlay.
//
// Usage: wrap any section that might crash (e.g. data-heavy components):
//   <ErrorBoundary fallback={<p>Couldn't load this section.</p>}>
//     <SomeComponent />
//   </ErrorBoundary>
//
// In production, the error is sent to your error tracking service.
// In dev, it's logged to console.

type Props = {
  children: ReactNode;
  fallback?: ReactNode;
};

type State = {
  hasError: boolean;
  error?: Error;
};

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // In production: send to Sentry/Logflare/etc
    // In dev: log to console
    if (process.env.NODE_ENV === "production") {
      console.error("[ErrorBoundary] Production error:", error.message);
    } else {
      console.error("[ErrorBoundary] Error:", error, errorInfo);
    }
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Default fallback — matches the cinematic identity
      return (
        <div className="bg-panel border border-line rounded-lg p-8 text-center">
          <p className="font-display text-[24px] uppercase tracking-[0.02em] text-bone mb-2">
            Something went wrong
          </p>
          <p className="text-[13px] text-dim mb-4">
            This section couldn&apos;t load. The rest of the page should still work.
          </p>
          <button
            onClick={() => this.setState({ hasError: false, error: undefined })}
            className="font-mono-ui text-[11px] tracking-[0.14em] uppercase text-gold border border-line rounded-md px-4 py-2 hover:border-[var(--gold)] transition-colors"
          >
            ↻ Try again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
