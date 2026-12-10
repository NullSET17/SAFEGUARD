'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { WeatherDecoy } from '@/components/WeatherDecoy';
import { StealthTriage } from '@/components/StealthTriage';
import { ChatDrawer } from '@/components/ChatDrawer';
import type { ChatMessage, DemographicId, ScenarioOption } from '@/lib/mock-data';

export default function HomePage() {
  const [unlocked, setUnlocked] = useState(false);
  const [gpsReady, setGpsReady] = useState(false);
  const [coords, setCoords] = useState({ lat: 28.6139, lng: 77.209 });
  const [selectedDemographic, setSelectedDemographic] = useState<DemographicId | null>(null);
  const [activeChat, setActiveChat] = useState<{ caseId: string; helpline: string; scenario: string } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sendingSos, setSendingSos] = useState(false);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setGpsReady(true);
        },
        () => setGpsReady(true),
        { timeout: 3000 }
      );
    } else {
      setGpsReady(true);
    }
  }, []);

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
      try {
        await fetch('/api/dispatch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category,
            scenario,
            lat: coords.lat,
            lng: coords.lng,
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
    return <WeatherDecoy onUnlock={() => setUnlocked(true)} gpsReady={gpsReady} />;
  }

  if (activeChat) {
    return (
      <ChatDrawer
        caseId={activeChat.caseId}
        helpline={activeChat.helpline}
        scenarioLabel={activeChat.scenario}
        messages={messages}
        onSendMessage={(text) =>
          setMessages((prev) => [
            ...prev,
            { id: `${Date.now()}`, caseId: activeChat.caseId, sender: 'victim', text, timestamp: new Date().toISOString() },
          ])
        }
        onSaveCoverStory={(story) => postSilentDispatch(selectedDemographic ?? 'adult', activeChat.scenario, story)}
        onWipeAndClose={wipeToDecoy}
        onQuickExit={handleQuickExit}
      />
    );
  }

  return (
    <StealthTriage
      selectedDemographic={selectedDemographic}
      sendingSos={sendingSos}
      onSelectDemographic={setSelectedDemographic}
      onBack={() => setSelectedDemographic(null)}
      onSelectScenario={handleSelectScenario}
      onSos={handleSos}
      onQuickExit={handleQuickExit}
    />
  );
}
