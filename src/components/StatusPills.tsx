'use client';

import React from 'react';

interface Props {
  steps: readonly string[];
  activeStep: number;
}

export function StatusPills({ steps, activeStep }: Props) {
  return (
    <div className="flex flex-wrap gap-2" aria-live="polite">
      {steps.map((label, idx) => {
        const status = idx < activeStep ? 'done' : idx === activeStep ? 'active' : 'pending';
        return (
          <span
            key={label}
            className={`px-3 py-1 rounded-full text-xs font-bold border ${
              status === 'done'
                ? 'bg-navy-primary text-white border-navy-primary'
                : status === 'active'
                  ? 'bg-navy-soft text-navy-primary border-navy-primary animate-pulse'
                  : 'bg-surface text-muted border-border-subtle'
            }`}
          >
            {status === 'done' ? '✓ ' : status === 'active' ? '• ' : ''}
            {label}
          </span>
        );
      })}
    </div>
  );
}
