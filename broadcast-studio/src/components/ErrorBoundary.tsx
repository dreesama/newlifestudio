import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ModuleErrorBoundary extends React.Component<
  { moduleName: string; children: React.ReactNode },
  State
> {
  constructor(props: { moduleName: string; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error) {
    console.error(`[${this.props.moduleName}] Module error isolated:`, error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 max-w-xl mx-auto mt-12 studio-rack text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-[#e53935] mx-auto" />
          <div className="text-xs font-bold uppercase tracking-[0.22em] text-[#f3d29a]">
            MODULE ISOLATED — LIVE BROADCAST UNAFFECTED
          </div>
          <h2 className="font-serif-broadcast text-2xl font-bold text-[#FAF5EB]">
            {this.props.moduleName} encountered a UI error
          </h2>
          <p className="text-xs text-[#CFC2AC] font-mono bg-[#0b0a09] border border-white/10 p-3">
            {this.state.message}
          </p>
          <p className="text-xs text-[#938775]">
            Your OBS Browser Sources and server state are completely safe and still running.
          </p>
          <button
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#60bc67] hover:bg-[#52ab59] text-[#0b0a09] text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" /> Recover {this.props.moduleName}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
