'use client';

import React from 'react';
import { DECOY_CITY_CHIPS, type ViewState } from '@/lib/mock-data';

interface Props {
  cityQuery: string;
  viewState: ViewState;
  onQueryChange: (val: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  onSelectCity: (city: string) => void;
  onSetViewState: (st: ViewState) => void;
}

export function CitySearchControls({
  cityQuery,
  viewState,
  onQueryChange,
  onSearchSubmit,
  onSelectCity,
  onSetViewState,
}: Props) {
  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={onSearchSubmit}>
        <input
          type="text"
          value={cityQuery}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search city or PIN code..."
          className="w-full min-h-12 rounded-xl border border-border-subtle bg-surface px-4 text-base md:text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-navy-primary"
        />
      </form>

      <section className="rounded-2xl border border-border-subtle bg-surface p-4 flex flex-col gap-3">
        <h2 className="text-lg font-bold">Quick Cities</h2>
        <div className="flex flex-wrap gap-2">
          {DECOY_CITY_CHIPS.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => onSelectCity(city)}
              className="min-h-12 min-w-24 px-4 rounded-xl border border-navy-primary bg-navy-soft text-navy-primary text-[15px] font-bold"
            >
              {city}
            </button>
          ))}
        </div>
      </section>

      {process.env.NODE_ENV === 'development' && (
        <div className="flex flex-wrap gap-2">
          {(['empty', 'loading', 'populated', 'error'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => onSetViewState(st)}
              className={`min-h-11 min-w-11 px-3 py-1.5 rounded-lg text-xs font-bold ${
                viewState === st ? 'bg-navy-primary text-white' : 'bg-border-subtle text-foreground'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
