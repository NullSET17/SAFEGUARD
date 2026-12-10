'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WeatherDecoy } from '@/components/WeatherDecoy';
import { StealthTriage } from '@/components/StealthTriage';
import { ChatDrawer } from '@/components/ChatDrawer';
import type { ChatMessage, DemographicId, ScenarioOption } from '@/lib/mock-data';
import { ApiError, dispatchIncident } from '@/lib/api-client';
import type { DispatchRequest, DispatchResponse, DemographicCategory, ScenarioType } from '@/types/api';
import { toast } from 'sonner';

export default function HomePage() {
  const [unlocked, setUnlocked] = useState(false);
  const [gpsReady, setGpsReady] = useState(false);
  const [coords, setCoords] = useState<{ lat: number | null; lng: number | null }>({ lat: null, lng: null });
  const [selectedDemographic, setSelectedDemographic] = useState<DemographicId | null>(null);
  const [activeChat, setActiveChat] = useState<{ caseId: string; helpline: string; scenario: string } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const requestControllerRef = useRef<AbortController | null>(null);
  const requestLockRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestControllerRef.current?.abort();
      requestControllerRef.current = null;
    };
  }, []);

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
    requestControllerRef.current?.abort();
    requestControllerRef.current = null;
    requestLockRef.current = false;
    setUnlocked(false);
    setSelectedDemographic(null);
    setActiveChat(null);
    setMessages([]);
    setCoords({ lat: null, lng: null });
    setIsLoading(false);
  }, []);

  const handleQuickExit = useCallback(() => {
    wipeToDecoy();
    if (typeof window !== 'undefined') {
      window.location.replace('https://google.com');
    }
  }, [wipeToDecoy]);

  const postSilentDispatch = useCallback(
    async (category: DemographicId | 'sos', scenario: string, coverStory?: string): Promise<DispatchResponse | null> => {
      if (requestLockRef.current) return null;
      requestLockRef.current = true;
      setIsLoading(true);
      const controller = new AbortController();
      requestControllerRef.current = controller;

      const categoryMap: Record<DemographicId, DemographicCategory> = {
        child: 'Child',
        woman: 'Woman',
        senior: 'Senior Citizen',
        adult: 'Adult',
      };
      const payload: DispatchRequest = {
        category: category === 'sos' ? 'SOS' : categoryMap[category],
        scenario: scenario as ScenarioType,
        lat: coords.lat,
        lng: coords.lng,
        ...(coverStory ? { coverStory } : {}),
        timestamp: new Date().toISOString(),
      };

      try {
        const response = await dispatchIncident(payload, controller.signal);
        if (!mountedRef.current || controller.signal.aborted) return null;
        if (!response.success) throw new ApiError('Dispatch was not accepted.', 'HTTP_ERROR');
        return response;
      } catch (error: unknown) {
        if (controller.signal.aborted || (error instanceof ApiError && error.code === 'ABORTED')) return null;
        if (mountedRef.current) {
          const message = error instanceof ApiError
            ? error.code === 'NETWORK_ERROR'
              ? 'Dispatch could not connect. Please try again when safe.'
              : error.code === 'HTTP_ERROR'
                ? 'Dispatch could not be completed. Please try again when safe.'
                : 'Dispatch returned an invalid response. Please try again when safe.'
            : 'Dispatch failed unexpectedly. Please try again when safe.';
          toast.error(message);
        }
        return null;
      } finally {
        if (requestControllerRef.current === controller) requestControllerRef.current = null;
        requestLockRef.current = false;
        if (mountedRef.current) setIsLoading(false);
      }
    },
    [coords, wipeToDecoy]
  );

  const handleSos = useCallback(async () => {
    const response = await postSilentDispatch('sos', 'IMMEDIATE_SOS');
    if (response?.success) wipeToDecoy();
  }, [postSilentDispatch, wipeToDecoy]);

  const handleSelectScenario = useCallback(
    async (scenario: ScenarioOption) => {
      if (!selectedDemographic) return;
      const response = await postSilentDispatch(selectedDemographic, scenario.label);
      if (!response?.success) return;
      if (scenario.mode === 'counseling') {
        setActiveChat({
          caseId: response.caseId,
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
      sendingSos={isLoading}
      onSelectDemographic={(id) => { if (!requestLockRef.current) setSelectedDemographic(id); }}
      onBack={() => { if (!requestLockRef.current) setSelectedDemographic(null); }}
      onSelectScenario={handleSelectScenario}
      onSos={handleSos}
      onQuickExit={handleQuickExit}
    />
  );
}
