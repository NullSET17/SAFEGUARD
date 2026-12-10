'use client';

import React from 'react';
import {
  DEMOGRAPHICS,
  SCENARIOS_BY_DEMOGRAPHIC,
  type DemographicId,
  type ScenarioOption,
} from '@/lib/mock-data';

interface Props {
  demographic: DemographicId;
  onBack: () => void;
  onSelectScenario: (scenario: ScenarioOption) => void;
}

export function ScenarioGrid({ demographic, onBack, onSelectScenario }: Props) {
  const activeDemo = DEMOGRAPHICS.find((d) => d.id === demographic);
  const scenarios = SCENARIOS_BY_DEMOGRAPHIC[demographic];

  return (
    <section className="flex flex-col gap-3">
      <button
        type="button"
        onClick={onBack}
        className="min-h-12 min-w-12 self-start px-2 text-navy-primary text-[16px] font-bold flex items-center gap-1"
      >
        ‹ Back
      </button>
      <div>
        <h1 className="text-2xl font-extrabold">What is happening?</h1>
        <p className="text-[15px] text-muted mt-1">
          {activeDemo?.label} support • Tap 1 tile for silent help
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {scenarios.map((tile) => (
          <button
            key={tile.id}
            type="button"
            onClick={() => onSelectScenario(tile)}
            className="min-h-28 rounded-2xl bg-navy-primary hover:bg-navy-dark text-white p-3 flex flex-col items-center justify-center gap-1.5 text-center transition-colors"
          >
            <span className="text-[16px] font-bold leading-snug">{tile.label}</span>
            <span className="text-[14px] text-blue-100">{tile.sublabel}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
