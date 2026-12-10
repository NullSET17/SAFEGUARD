'use client';

import React, { useRef, useState } from 'react';
import { CITY_WEATHER_MAP, DECOY_CITY_CHIPS, DECOY_WEATHER, type CityWeather, type ViewState } from '@/lib/mock-data';

interface Props {
  onUnlock: () => void;
  gpsReady: boolean;
}

export function WeatherDecoy({ onUnlock, gpsReady }: Props) {
  const [viewState, setViewState] = useState<ViewState>('populated');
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
    setViewState('loading');
    setTimeout(() => {
      setWeather(CITY_WEATHER_MAP[cityName] ?? { ...DECOY_WEATHER, city: cityName });
      setViewState('populated');
    }, 900);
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
    <main className="min-h-screen bg-background text-foreground flex justify-center p-4">
      <div className="w-full max-w-md flex flex-col gap-4">
        <button
          type="button"
          onClick={handleHeaderTap}
          className="flex items-center justify-between min-h-14 text-left rounded-xl px-2 py-1"
        >
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {viewState === 'empty' ? 'Select City' : weather.city}
            </h1>
            <p className="text-[15px] text-muted">
              {gpsReady ? 'Local Weather & Air Quality' : 'Fetching local weather...'}
            </p>
          </div>
          {viewState === 'loading' ? (
            <div className="h-9 w-24 rounded-full bg-border-subtle animate-pulse" />
          ) : (
            <span className="px-3 py-1.5 rounded-full bg-amber-soft text-amber-outreach text-[15px] font-bold">
              AQI {weather.aqi}
            </span>
          )}
        </button>

        <form onSubmit={handleSearchSubmit}>
          <input
            type="text"
            value={cityQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search city or PIN code..."
            className="w-full min-h-12 rounded-xl border border-border-subtle bg-surface px-4 text-[15px] text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-navy-primary"
          />
        </form>

        {process.env.NODE_ENV === 'development' && (
          <div className="flex flex-wrap gap-2">
            {(['empty', 'loading', 'populated', 'error'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setViewState(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  viewState === st ? 'bg-navy-primary text-white' : 'bg-border-subtle text-foreground'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}

        {viewState === 'empty' ? (
          <section className="rounded-2xl border border-border-subtle bg-surface p-4 flex flex-col gap-3">
            <h2 className="text-lg font-bold">Choose a city for weather</h2>
            <p className="text-[15px] text-muted">Tap a city below to load today&apos;s forecast.</p>
            <div className="flex flex-wrap gap-2">
              {DECOY_CITY_CHIPS.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => loadCity(city)}
                  className="min-h-12 min-w-24 px-4 rounded-xl border border-navy-primary bg-navy-soft text-navy-primary text-[15px] font-bold"
                >
                  {city}
                </button>
              ))}
            </div>
          </section>
        ) : viewState === 'loading' ? (
          <div className="flex flex-col gap-4">
            <div className="h-40 rounded-2xl bg-border-subtle animate-pulse" />
            <div className="h-24 rounded-2xl bg-border-subtle animate-pulse" />
            <div className="h-44 rounded-2xl bg-border-subtle animate-pulse" />
          </div>
        ) : viewState === 'error' ? (
          <section className="rounded-2xl border border-border-subtle bg-surface p-4 flex flex-col gap-3">
            <h2 className="text-lg font-bold">Unable to load weather</h2>
            <p className="text-[15px] text-muted">Weather sensor feed timed out. Please try again.</p>
            <button
              type="button"
              onClick={() => loadCity(weather.city)}
              className="min-h-12 rounded-xl bg-navy-primary text-white text-[15px] font-bold"
            >
              Retry
            </button>
          </section>
        ) : (
          <>
            <section className="rounded-2xl bg-navy-primary text-white p-5 flex flex-col gap-2 shadow-sm">
              <div className="text-5xl font-extrabold">{weather.tempC}°C</div>
              <div className="text-lg font-semibold text-blue-100">{weather.condition}</div>
              <div className="grid grid-cols-3 gap-2 pt-2 text-[15px]">
                <div><span className="text-blue-200 block">Feels Like</span><strong>{weather.feelsLikeC}°C</strong></div>
                <div><span className="text-blue-200 block">Humidity</span><strong>{weather.humidity}%</strong></div>
                <div><span className="text-blue-200 block">Wind</span><strong>{weather.windKmh} km/h</strong></div>
              </div>
            </section>

            <section className="rounded-2xl border border-border-subtle bg-surface p-4 flex flex-col gap-1">
              <h2 className="text-lg font-bold">Air Quality Index</h2>
              <p className="text-[15px] text-muted">PM2.5 is {weather.aqi} ({weather.aqiLabel}).</p>
            </section>

            <section className="rounded-2xl border border-border-subtle bg-surface p-4 flex flex-col gap-3">
              <h2 className="text-lg font-bold">3-Day Forecast</h2>
              {weather.forecast.map((item) => (
                <div key={item.day} className="flex items-center justify-between border-t border-border-subtle pt-2.5 text-[15px]">
                  <span className="font-semibold w-24">{item.day}</span>
                  <span className="text-muted flex-1">{item.condition}</span>
                  <span className="font-bold">{item.highC}° / {item.lowC}°</span>
                </div>
              ))}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
