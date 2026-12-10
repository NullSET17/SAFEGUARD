'use client';

import React from 'react';
import {
  DEMOGRAPHICS,
  SCENARIOS_BY_DEMOGRAPHIC,
  type DemographicId,
  type ScenarioOption,
} from '@/lib/mock-data';

interface Props {
  selectedDemographic: DemographicId | null;
  sendingSos: boolean;
  onSelectDemographic: (id: DemographicId) => void;
  onBack: () => void;
  onSelectScenario: (scenario: ScenarioOption) => void;
  onSos: () => void;
  onQuickExit: () => void;
}

export function StealthTriage({
  selectedDemographic,
  sendingSos,
  onSelectDemographic,
  onBack,
  onSelectScenario,
  onSos,
  onQuickExit,
}: Props) {
  const activeDemo = DEMOGRAPHICS.find((d) => d.id === selectedDemographic);
  const scenarios = selectedDemographic ? SCENARIOS_BY_DEMOGRAPHIC[selectedDemographic] : [];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="bg-navy-primary text-white px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <div className="text-xl font-extrabold tracking-wide">SAFEVOICE</div>
          <div className="text-[15px] text-blue-100">A safe space to seek help</div>
        </div>
        <button
          type="button"
          onClick={onQuickExit}
          className="min-h-12 px-4 rounded-xl bg-white text-navy-primary text-[15px] font-extrabold shrink-0"
        >
          QUICK EXIT
        </button>
      </header>

      <main className="flex-1 w-full max-w-md mx-auto px-5 py-6 flex flex-col justify-center gap-4">
        {!selectedDemographic ? (
          <>
            <div className="text-center">
              <h1 className="text-2xl font-extrabold">Who needs help?</h1>
              <p className="text-[15px] text-muted mt-1">Select an option below to continue</p>
            </div>
            <div className="flex flex-col gap-3">
              {DEMOGRAPHICS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectDemographic(item.id)}
                  className="min-h-15 w-full rounded-xl bg-navy-primary hover:bg-navy-dark text-white px-4 py-3 flex items-center gap-4 transition-colors"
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
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onBack}
              className="min-h-12 self-start px-2 text-navy-primary text-[16px] font-bold flex items-center gap-1"
            >
              ‹ Back
            </button>
            <div className="text-center">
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
                  className="min-h-32 rounded-2xl bg-navy-primary hover:bg-navy-dark text-white p-4 flex flex-col items-center justify-center gap-2 text-center transition-colors"
                >
                  <span className="text-[16px] font-bold leading-snug">{tile.label}</span>
                  <span className="text-[14px] text-blue-100">{tile.sublabel}</span>
                </button>
              ))}
            </div>
          </>
        )}

        <button
          type="button"
          disabled={sendingSos}
          onClick={onSos}
          className="mt-2 min-h-16 w-full rounded-xl bg-sos-red hover:bg-sos-red-dark text-white px-4 py-3 flex flex-col items-center justify-center animate-sos-pulse disabled:opacity-70"
        >
          <span className="text-lg font-extrabold tracking-wide">
            {sendingSos ? 'DISPATCHING 112...' : 'EMERGENCY SOS'}
          </span>
          <span className="text-[15px] text-red-100">1-Tap Immediate 112 Police Dispatch</span>
        </button>
      </main>
    </div>
  );
}
