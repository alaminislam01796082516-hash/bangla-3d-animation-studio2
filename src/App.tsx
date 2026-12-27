import React, { useEffect, useRef, useState } from 'react';
import { StudioController } from './core/studioController';
import { StudioSnapshot } from './core/types';
import { StudioHud } from './ui/StudioHud';

interface ErrorState {
  hasError: boolean;
  message: string;
}

class StudioErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorState> {
  state: ErrorState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorState {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error): void {
    console.error('Bangla 3D Studio boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#0c1117] text-slate-100 p-6">
          <div className="max-w-md studio-surface rounded-xl p-6 text-center space-y-3">
            <h1 className="font-display text-lg font-semibold text-amber-400">Studio Recovery Mode</h1>
            <p className="text-xs text-slate-300">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold"
            >
              Reload Studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function StudioViewport() {
  const mountRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<StudioController | null>(null);
  const [snapshot, setSnapshot] = useState<StudioSnapshot | null>(null);
  const [cleanView, setCleanView] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const controller = new StudioController(container);
    controllerRef.current = controller;
    const unsub = controller.subscribe(setSnapshot);

    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key.toLowerCase() === 'h') {
        setCleanView((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      unsub();
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0c1117]">
      {/* Dedicated isolated WebGL container so React updates never tear down the canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {controllerRef.current && snapshot && (
        <StudioHud
          controller={controllerRef.current}
          snapshot={snapshot}
          cleanView={cleanView}
          onToggleCleanView={() => setCleanView((v) => !v)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <StudioErrorBoundary>
      <StudioViewport />
    </StudioErrorBoundary>
  );
}
