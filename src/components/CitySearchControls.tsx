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
  onRequestGps?: () => void;
  locationStatus?: string;
}

export function CitySearchControls({
  cityQuery,
  viewState,
  onQueryChange,
  onSearchSubmit,
  onSelectCity,
  onSetViewState,
  onRequestGps,
  locationStatus,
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

      <section className="rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.65)] p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Quick Cities</h2>
          {onRequestGps && (
            <div className="flex flex-col items-end gap-1">
              <button
                type="button"
                onClick={onRequestGps}
                className="min-h-11 px-3 rounded-xl border border-border-subtle bg-background text-xs font-medium text-muted hover:text-foreground transition-colors"
              >
                📍 Use My Current Location
              </button>
              {locationStatus && (
                <span className="text-[11px] text-muted">{locationStatus}</span>
              )}
            </div>
          )}
        </div>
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
    </div>
  );
}
