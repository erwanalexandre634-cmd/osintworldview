import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface State {
  hasError: boolean;
}

export class GlobeErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(err: Error) {
    console.error('Globe error:', err);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center flex-1 h-full bg-[#0a0e17] text-red-400 gap-4">
          <AlertTriangle className="w-12 h-12" />
          <p className="text-sm">
            Globe renderer crashed.{' '}
            <button
              onClick={() => this.setState({ hasError: false })}
              className="underline text-cyan-400"
            >
              Retry
            </button>
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
