import {
  CHERCHELL_COORDS,
  classifySeaCondition,
  classifySkyCondition,
  type CherchellWeatherData,
} from '../src/lib/weather.ts';

const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;
const WEATHER_FORCE_REFRESH_COOLDOWN_MS = 30 * 1000;
let cachedWeather: { data: CherchellWeatherData; fetchedAt: number } | null = null;

function finiteNumberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function firstFiniteNumberOrNull(value: unknown): number | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  return finiteNumberOrNull(value[0]);
}

export function getCachedCherchellWeather(): CherchellWeatherData | null {
  return cachedWeather?.data ?? null;
}

export async function fetchCherchellWeather(forceRefresh = false): Promise<CherchellWeatherData> {
  const now = Date.now();
  const minTtl = forceRefresh ? WEATHER_FORCE_REFRESH_COOLDOWN_MS : WEATHER_CACHE_TTL_MS;
  if (cachedWeather && now - cachedWeather.fetchedAt < minTtl) {
    return cachedWeather.data;
  }

  const { latitude, longitude, elevation } = CHERCHELL_COORDS;
  const forecastUrl = new URL('https://api.open-meteo.com/v1/forecast');
  forecastUrl.searchParams.set('latitude', String(latitude));
  forecastUrl.searchParams.set('longitude', String(longitude));
  forecastUrl.searchParams.set('elevation', String(elevation));
  forecastUrl.searchParams.set(
    'current',
    'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day'
  );
  forecastUrl.searchParams.set('daily', 'temperature_2m_max,temperature_2m_min');
  forecastUrl.searchParams.set('forecast_days', '1');
  forecastUrl.searchParams.set('timezone', 'Africa/Algiers');

  const marineUrl = new URL('https://marine-api.open-meteo.com/v1/marine');
  marineUrl.searchParams.set('latitude', String(latitude));
  marineUrl.searchParams.set('longitude', String(longitude));
  marineUrl.searchParams.set('current', 'wave_height,sea_surface_temperature');
  marineUrl.searchParams.set('timezone', 'Africa/Algiers');

  const [forecastRes, marineRes] = await Promise.all([
    fetch(forecastUrl, { signal: AbortSignal.timeout(5000) }),
    fetch(marineUrl, { signal: AbortSignal.timeout(5000) }).catch(() => null),
  ]);

  if (!forecastRes.ok) {
    throw new Error(`Weather upstream returned ${forecastRes.status}`);
  }

  const forecastJson = (await forecastRes.json()) as any;
  const tempC = finiteNumberOrNull(forecastJson.current?.temperature_2m);
  if (tempC === null) {
    throw new Error('Invalid temperature payload from weather upstream');
  }

  const weatherCode = finiteNumberOrNull(forecastJson.current?.weather_code) ?? 0;
  let waveHeightM: number | null = null;
  let seaTemperatureC: number | null = null;

  if (marineRes && marineRes.ok) {
    const marineJson = (await marineRes.json()) as any;
    waveHeightM = finiteNumberOrNull(marineJson.current?.wave_height);
    seaTemperatureC = finiteNumberOrNull(marineJson.current?.sea_surface_temperature);
  }

  const data: CherchellWeatherData = {
    location: 'Cherchell, Algérie',
    temperatureC: tempC,
    apparentTemperatureC: finiteNumberOrNull(forecastJson.current?.apparent_temperature),
    humidityPct: finiteNumberOrNull(forecastJson.current?.relative_humidity_2m),
    tempMaxC: firstFiniteNumberOrNull(forecastJson.daily?.temperature_2m_max),
    tempMinC: firstFiniteNumberOrNull(forecastJson.daily?.temperature_2m_min),
    weatherCode,
    isDay: forecastJson.current?.is_day === 1,
    windKmh: finiteNumberOrNull(forecastJson.current?.wind_speed_10m),
    waveHeightM,
    seaTemperatureC,
    skyCondition: classifySkyCondition(weatherCode),
    seaCondition: classifySeaCondition(waveHeightM),
    observedAt:
      typeof forecastJson.current?.time === 'string'
        ? forecastJson.current.time
        : new Date().toISOString(),
  };

  cachedWeather = { data, fetchedAt: now };
  return data;
}
