'use client';

import React, { useRef, useState } from 'react';
import { CITY_WEATHER_MAP, DECOY_WEATHER, type CityWeather } from '@/lib/mock-data';
import { CitySearchControls } from './CitySearchControls';
import { ForecastOutput } from './ForecastOutput';
import { useMockLoad } from './useMockLoad';

interface Props {
  onUnlock: () => void;
  gpsReady: boolean;
  onRequestGps?: () => void;
  locationStatus?: string;
}

export function WeatherDecoy({ onUnlock, gpsReady, onRequestGps, locationStatus }: Props) {
  const { viewState, setViewState, activeStep, triggerLoad } = useMockLoad('populated');
  const [weather, setWeather] = useState<CityWeather>(DECOY_WEATHER);
  const [cityQuery, setCityQuery] = useState('');
  const tapCountRef = useRef(0);
  const lastTapRef = useRef(0);

  const handleHeaderTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current > 1500) tapCountRef.current = 0;
    lastTapRef.current = now;
    tapCountRef.current += 1;
    if (tapCountRef.current >= 3) {
      tapCountRef.current = 0;
      onUnlock();
    }
  };

  const loadCity = (cityName: string) => {
    triggerLoad(() => {
      setWeather(CITY_WEATHER_MAP[cityName] ?? { ...DECOY_WEATHER, city: cityName });
    });
  };

  const handleSearchChange = (value: string) => {
    setCityQuery(value);
    if (value.trim() === '112') {
      setCityQuery('');
      onUnlock();
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = cityQuery.trim();
    if (trimmed === '112') {
      setCityQuery('');
      onUnlock();
      return;
    }
    if (trimmed.length > 0) {
      setCityQuery('');
      loadCity(trimmed);
    }
  };

  return (
    <main className="min-h-dvh bg-background text-foreground py-4">
      <div className="max-w-7xl mx-auto px-4 md:px-6 lg:grid lg:grid-cols-12 gap-6 flex flex-col">
        <div className="lg:col-span-5">
          <CitySearchControls
            cityQuery={cityQuery}
            viewState={viewState}
            onQueryChange={handleSearchChange}
            onSearchSubmit={handleSearchSubmit}
            onSelectCity={loadCity}
            onSetViewState={setViewState}
            onRequestGps={onRequestGps}
            locationStatus={locationStatus}
          />
        </div>
        <div className="lg:col-span-7">
          <ForecastOutput
            weather={weather}
            viewState={viewState}
            activeStep={activeStep}
            gpsReady={gpsReady}
            onHeaderTap={handleHeaderTap}
            onSelectCity={loadCity}
          />
        </div>
      </div>
    </main>
  );
}
