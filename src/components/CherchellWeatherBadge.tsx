import React, { useEffect, useState } from 'react';
import { Cloud, CloudRain, Droplets, Sun, Waves, Wind } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';
import { fetchCherchellWeather } from '../services/api';
import type { CherchellWeatherData } from '../lib/weather';

export function CherchellWeatherBadge() {
  const { t, formatNumber } = useLocale();
  const [weather, setWeather] = useState<CherchellWeatherData | null>(null);

  useEffect(() => {
    let active = true;
    fetchCherchellWeather()
      .then((d) => {
        if (active) setWeather(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!weather) return null;

  const Icon =
    weather.skyCondition === 'clear'
      ? Sun
      : weather.skyCondition === 'rain' || weather.skyCondition === 'storm'
        ? CloudRain
        : Cloud;

  return (
    <div className="p-4 border border-hairline bg-alabaster flex flex-wrap items-center justify-between gap-4 text-sm">
      <div className="flex items-center gap-3">
        <Icon className="w-5 h-5 text-brass shrink-0" aria-hidden="true" />
        <div>
          <p className="text-xs text-stone-muted">{t.location.weatherTitle}</p>
          <p className="font-serif text-lg text-iron-ink tabular-nums">
            {formatNumber(Math.round(weather.temperatureC))}°C
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-stone-muted tabular-nums">
        {weather.seaTemperatureC !== null && (
          <span className="inline-flex items-center gap-1.5">
            <Waves className="w-3.5 h-3.5 text-brass" />
            {t.location.seaTemp}: {formatNumber(Math.round(weather.seaTemperatureC))}°C
          </span>
        )}
        {weather.windKmh !== null && (
          <span className="inline-flex items-center gap-1.5">
            <Wind className="w-3.5 h-3.5 text-brass" />
            {t.location.wind}: {formatNumber(Math.round(weather.windKmh))} km/h
          </span>
        )}
        {weather.humidityPct !== null && (
          <span className="inline-flex items-center gap-1.5">
            <Droplets className="w-3.5 h-3.5 text-brass" />
            {t.location.humidity}: {formatNumber(Math.round(weather.humidityPct))}%
          </span>
        )}
      </div>
    </div>
  );
}
