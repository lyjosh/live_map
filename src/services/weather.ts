import type { Point, Units } from '../domain';
import { request } from './navigation';

export type Weather = { temperature: number; code: number; precipitation: number; visibility: number | null; hourly: { time: string; temperature: number; chance: number; code: number }[] };
type Forecast = {
  current: { temperature_2m: number; weather_code: number; precipitation: number; time: string };
  hourly: { time: string[]; temperature_2m: number[]; precipitation_probability: number[]; weather_code: number[]; visibility: number[] };
};
export interface ForecastProvider { current(point: Point, signal: AbortSignal): Promise<Weather> }
export type WeatherAlert = { id: string; event: string; headline: string; expires: string | null };
type AlertFeature = { id: string; properties: { event: string; headline?: string; expires?: string } };

const alertsEndpoint = (process.env.EXPO_PUBLIC_US_ALERTS_URL || 'https://api.weather.gov').replace(/\/$/, '');

export async function usWeatherAlerts(point: Point, signal: AbortSignal): Promise<WeatherAlert[]> {
  const coordinate = `${point.latitude.toFixed(2)},${point.longitude.toFixed(2)}`;
  // Resolve the point first because an empty alerts response does not establish forecast coverage.
  await request<unknown>(`${alertsEndpoint}/points/${coordinate}`, signal);
  const alerts = await request<{ features: AlertFeature[] }>(`${alertsEndpoint}/alerts/active?point=${coordinate}`, signal);
  return alerts.features.map(({ id, properties }) => ({
    id, event: properties.event, headline: properties.headline || properties.event, expires: properties.expires ?? null,
  }));
}

export const forecastProvider: ForecastProvider = {
  async current(point, signal) {
    const url = process.env.EXPO_PUBLIC_FORECAST_URL || 'https://api.open-meteo.com/v1/forecast';
    const params = 'current=temperature_2m,weather_code,precipitation&hourly=temperature_2m,precipitation_probability,weather_code,visibility&timezone=auto&forecast_days=2';
    const result = await request<Forecast>(`${url}?latitude=${point.latitude.toFixed(2)}&longitude=${point.longitude.toFixed(2)}&${params}`, signal);
    const { current, hourly } = result;
    const hour = current.time.slice(0, 13);
    const index = Math.max(0, hourly.time.findIndex((time) => time.slice(0, 13) === hour));
    return {
      temperature: current.temperature_2m, code: current.weather_code, precipitation: current.precipitation,
      visibility: hourly.visibility[index] ?? null,
      hourly: hourly.time.slice(index, index + 8).map((time, offset) => ({
        time: time.slice(11), temperature: hourly.temperature_2m[index + offset],
        chance: hourly.precipitation_probability[index + offset], code: hourly.weather_code[index + offset],
      })),
    };
  },
};

export const demoWeather: Weather = {
  temperature: 18, code: 2, precipitation: 0, visibility: 16000,
  hourly: [18, 18, 19, 19, 18, 17, 16, 16].map((temperature, i) => ({
    time: `${13 + i}:00`, temperature, chance: i * 3, code: i > 4 ? 3 : 2,
  })),
};

export function weatherLabel(code: number) {
  if (code === 0) return 'Clear';
  if (code < 3) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code < 50) return 'Fog';
  if (code < 60) return 'Drizzle';
  if (code < 68) return 'Rain';
  if (code < 80) return 'Snow';
  if (code < 90) return 'Showers';
  return 'Thunderstorms';
}

export function temperatureText(value: number, units: Units) {
  return `${Math.round(units === 'metric' ? value : value * 1.8 + 32)}°`;
}
