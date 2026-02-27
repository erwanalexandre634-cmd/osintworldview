import React from 'react';

interface State {
  hasError: boolean;
  error: string;
}

export class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, error: '' };

  static getDerivedStateFromError(err: Error): State {
    return { hasError: true, error: String(err) };
  }

  componentDidCatch(err: Error) {
    console.error('App fatal error:', err);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center h-screen bg-[#0a0e17] text-[#e2e8f0] gap-6 p-8">
          <div className="w-16 h-16 rounded bg-red-500/20 flex items-center justify-center text-red-400 text-3xl">
            !
          </div>
          <h1 className="text-xl font-mono font-semibold text-red-400">
            GTAMIN'S OSINT — Initialization Error
          </h1>
          <p className="text-sm text-[#94a3b8] max-w-lg text-center">
            The application encountered a fatal error during startup.
            This is usually caused by missing assets or a browser compatibility issue.
          </p>
          <pre className="text-xs text-[#64748b] bg-[#111827] border border-[#1e293b] rounded p-4 max-w-xl overflow-auto max-h-40 w-full">
            {this.state.error}
          </pre>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 rounded text-sm font-mono hover:bg-cyan-500/30 transition-colors"
          >
            RELOAD APP
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
