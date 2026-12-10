'use client';

import React from 'react';

interface Props {
  message: string;
  onRetry: () => void;
  dark?: boolean;
}

export function ErrorBanner({ message, onRetry, dark = false }: Props) {
  return (
    <div
      role="alert"
      className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-3 ${
        dark
          ? 'bg-command-bg border-amber-outreach/60 text-amber-soft'
          : 'bg-amber-soft border-amber-outreach/40 text-foreground'
      }`}
    >
      <span className="text-[15px] font-semibold">{message}</span>
      <button
        type="button"
        onClick={onRetry}
        className="min-h-11 min-w-11 px-4 rounded-lg bg-navy-primary text-white text-[15px] font-bold shrink-0"
      >
        Retry
      </button>
    </div>
  );
}
