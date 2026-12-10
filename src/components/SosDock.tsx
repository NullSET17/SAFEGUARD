'use client';

import React from 'react';

interface Props {
  sending: boolean;
  onSos: () => void;
}

export function SosDock({ sending, onSos }: Props) {
  return (
    <div
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      className="fixed bottom-0 inset-x-0 z-30 bg-background/95 backdrop-blur border-t border-border-subtle px-4 pt-2"
    >
      <div className="max-w-7xl mx-auto">
        <button
          type="button"
          disabled={sending}
          onClick={onSos}
          className="min-h-15 w-full rounded-xl bg-red-600/90 hover:bg-red-500 backdrop-blur-md border border-red-400/30 shadow-[0_0_25px_rgba(220,38,38,0.45)] text-white font-bold px-4 py-2.5 flex flex-col items-center justify-center animate-sos-pulse transition-all duration-200 disabled:opacity-70"
        >
          <span className="text-lg font-extrabold tracking-wide">
            {sending ? 'DISPATCHING 112...' : 'EMERGENCY SOS'}
          </span>
          <span className="text-[15px] text-red-100">1-Tap Immediate 112 Police Dispatch</span>
        </button>
      </div>
    </div>
  );
}
