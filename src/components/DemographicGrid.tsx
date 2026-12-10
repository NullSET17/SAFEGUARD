'use client';

import React from 'react';
import { DEMOGRAPHICS, type DemographicId } from '@/lib/mock-data';

interface Props {
  onSelect: (id: DemographicId) => void;
}

export function DemographicGrid({ onSelect }: Props) {
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h1 className="text-2xl font-extrabold">Who needs help?</h1>
        <p className="text-[15px] text-muted mt-1">Select an option below to continue</p>
      </div>
      <div className="flex flex-col gap-3">
        {DEMOGRAPHICS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className="min-h-14 w-full rounded-xl bg-navy-primary hover:bg-navy-dark text-white px-4 py-3 flex items-center gap-4 transition-colors"
          >
            <span className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-xl shrink-0">
              {item.emoji}
            </span>
            <span className="flex-1 text-center text-[17px] font-bold pr-10">
              {item.cardTitle}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
