export interface CherchellWeatherData {
  location: string;
  temperatureC: number;
  apparentTemperatureC: number | null;
  humidityPct: number | null;
  tempMaxC: number | null;
  tempMinC: number | null;
  weatherCode: number;
  isDay: boolean;
  windKmh: number | null;
  waveHeightM: number | null;
  seaTemperatureC: number | null;
  skyCondition: 'clear' | 'partly_cloudy' | 'overcast' | 'fog' | 'rain' | 'storm';
  seaCondition: 'calm' | 'gentle' | 'moderate' | 'rough' | 'unknown';
  observedAt: string;
}

export const CHERCHELL_COORDS = {
  latitude: 36.6064,
  longitude: 2.1876,
  elevation: 28,
};

export function classifySkyCondition(code: number): CherchellWeatherData['skyCondition'] {
  if (code === 0 || code === 1) return 'clear';
  if (code === 2) return 'partly_cloudy';
  if (code === 3) return 'overcast';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 95) return 'storm';
  return 'rain';
}

export function classifySeaCondition(waveM: number | null): CherchellWeatherData['seaCondition'] {
  if (waveM === null) return 'unknown';
  if (waveM < 0.4) return 'calm';
  if (waveM < 1.0) return 'gentle';
  if (waveM < 2.0) return 'moderate';
  return 'rough';
}
