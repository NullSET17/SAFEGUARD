'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { WeatherDecoy } from '@/components/WeatherDecoy';
import { TriageHeader } from '@/components/TriageHeader';
import { DemographicGrid } from '@/components/DemographicGrid';
import { ScenarioGrid } from '@/components/ScenarioGrid';
import { CoverStoryInput } from '@/components/CoverStoryInput';
import { ChatDrawer } from '@/components/ChatDrawer';
import { SosDock } from '@/components/SosDock';
import type { ChatMessage, DemographicId, ScenarioOption } from '@/lib/mock-data';

export default function HomePage() {
  const [unlocked, setUnlocked] = useState(false);
  const [gpsReady, setGpsReady] = useState(false);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [selectedDemographic, setSelectedDemographic] = useState<DemographicId | null>(null);
  const [activeChat, setActiveChat] = useState<{ caseId: string; helpline: string; scenario: string } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sendingSos, setSendingSos] = useState(false);

  const requestGps = useCallback(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
          setGpsReady(true);
        },
        (err) => {
          console.warn('Geolocation error:', err.message);
          setGpsReady(true);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } else {
      setGpsReady(true);
    }
  }, []);

  useEffect(() => {
    requestGps();
  }, [requestGps]);

  const wipeToDecoy = useCallback(() => {
    setUnlocked(false);
    setSelectedDemographic(null);
    setActiveChat(null);
    setMessages([]);
    setSendingSos(false);
  }, []);

  const handleQuickExit = useCallback(() => {
    wipeToDecoy();
    if (typeof window !== 'undefined') {
      window.location.replace('https://google.com');
    }
  }, [wipeToDecoy]);

  const postSilentDispatch = useCallback(
    async (category: DemographicId | 'sos', scenario: string, coverStory?: string) => {
      let activeCoords = coords;
      if (!activeCoords && typeof navigator !== 'undefined' && navigator.geolocation) {
        activeCoords = await new Promise<{ latitude: number; longitude: number } | null>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const next = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
              setCoords(next);
              resolve(next);
            },
            () => resolve(null),
            { enableHighAccuracy: true, timeout: 3000, maximumAge: 0 }
          );
        });
      }

      try {
        await fetch('/api/dispatch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category,
            scenario,
            latitude: activeCoords?.latitude ?? null,
            longitude: activeCoords?.longitude ?? null,
            coverStory,
            timestamp: new Date().toISOString(),
          }),
        });
      } catch {
        // Silent fallback so triage never blocks victim
      }
    },
    [coords]
  );

  const handleSos = useCallback(async () => {
    if (sendingSos) return;
    setSendingSos(true);
    await postSilentDispatch('sos', 'Emergency SOS (112)');
    handleQuickExit();
  }, [handleQuickExit, postSilentDispatch, sendingSos]);

  const handleSelectScenario = useCallback(
    async (scenario: ScenarioOption) => {
      if (!selectedDemographic) return;
      await postSilentDispatch(selectedDemographic, scenario.label);
      if (scenario.mode === 'counseling') {
        setActiveChat({
          caseId: `NV-${scenario.helpline}-${Math.floor(100 + Math.random() * 900)}`,
          helpline: scenario.helpline,
          scenario: scenario.label,
        });
        setMessages([]);
      } else {
        wipeToDecoy();
      }
    },
    [postSilentDispatch, selectedDemographic, wipeToDecoy]
  );

  if (!unlocked) {
    return <WeatherDecoy onUnlock={() => setUnlocked(true)} gpsReady={gpsReady} onRequestGps={requestGps} />;
  }

  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      <TriageHeader onQuickExit={handleQuickExit} />

      <main className="flex-1 w-full pb-28">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-5 lg:grid lg:grid-cols-12 gap-6 flex flex-col">
          <div className="lg:col-span-5 flex flex-col gap-4">
            {!selectedDemographic ? (
              <DemographicGrid onSelect={setSelectedDemographic} />
            ) : (
              <ScenarioGrid
                demographic={selectedDemographic}
                onBack={() => setSelectedDemographic(null)}
                onSelectScenario={handleSelectScenario}
              />
            )}
            {activeChat && (
              <CoverStoryInput
                onSave={(story) => postSilentDispatch(selectedDemographic ?? 'adult', activeChat.scenario, story)}
              />
            )}
          </div>

          <div className="lg:col-span-7">
            <ChatDrawer
              activeChat={activeChat}
              messages={messages}
              onSendMessage={(text) =>
                activeChat &&
                setMessages((prev) => [
                  ...prev,
                  { id: `${Date.now()}`, caseId: activeChat.caseId, sender: 'victim', text, timestamp: new Date().toISOString() },
                ])
              }
              onWipeAndClose={wipeToDecoy}
            />
          </div>
        </div>
      </main>

      <SosDock sending={sendingSos} onSos={handleSos} />
    </div>
  );
}
