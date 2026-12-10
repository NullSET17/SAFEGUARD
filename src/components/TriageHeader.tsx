'use client';

import React from 'react';

interface Props {
  onQuickExit: () => void;
}

export function TriageHeader({ onQuickExit }: Props) {
  return (
    <header
      style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      className="sticky top-0 z-30 bg-navy-primary text-white px-4 pb-3 flex items-center justify-between gap-3 border-b border-command-border"
    >
      <div>
        <div className="text-xl font-extrabold tracking-wide">SAFEVOICE</div>
        <div className="text-[15px] text-blue-100">A safe space to seek help</div>
      </div>
      <button
        type="button"
        onClick={onQuickExit}
        className="min-h-12 min-w-12 px-4 rounded-xl bg-white text-navy-primary text-[15px] font-extrabold shrink-0"
      >
        QUICK EXIT ✕
      </button>
    </header>
  );
}
