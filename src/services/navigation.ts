import type { Place, Point, Route, Step } from '../domain';

export interface NavigationProvider {
  search(query: string, signal: AbortSignal): Promise<Place[]>;
  route(from: Point, to: Place, signal: AbortSignal): Promise<Route>;
}

const geocoder = process.env.EXPO_PUBLIC_GEOCODER_URL?.replace(/\/$/, '');
const router = process.env.EXPO_PUBLIC_ROUTER_URL?.replace(/\/$/, '');
export const navigationSetup = { search: Boolean(geocoder), route: Boolean(router) };

type GeocodeResult = { place_id: number; lat: string; lon: string; display_name: string; name?: string };
type OsrmStep = {
  name: string; distance: number; duration: number;
  maneuver: { type: string; modifier?: string; location: [number, number] };
};
type OsrmRoute = { distance: number; duration: number; geometry: { coordinates: [number, number][] }; legs: { steps: OsrmStep[] }[] };

export async function request<T>(url: string, outerSignal: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (outerSignal.aborted) abort();
  outerSignal.addEventListener('abort', abort, { once: true });
  const timeout = setTimeout(abort, 10000);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`Provider returned ${response.status}`);
    return await response.json() as T;
  } finally {
    clearTimeout(timeout);
    outerSignal.removeEventListener('abort', abort);
  }
}

export function stepInstruction(step: OsrmStep, place: Place) {
  const { type, modifier } = step.maneuver;
  const road = step.name ? ` onto ${step.name}` : '';
  switch (type) {
    case 'depart': return step.name ? `Head out on ${step.name}` : 'Head out';
    case 'arrive': return `Arrive at ${place.name}`;
    case 'roundabout':
    case 'rotary': return 'Enter the roundabout';
    case 'exit roundabout':
    case 'exit rotary': return `Exit the roundabout${road}`;
    case 'merge': return `Merge${modifier ? ' ' + modifier : ''}${road}`;
    case 'on ramp': return `Take the entrance ramp${road}`;
    case 'off ramp': return `Take the exit${road}`;
    case 'fork': return `Keep ${modifier ?? 'straight'}${road}`;
    case 'turn':
    case 'end of road': return modifier === 'uturn' ? 'Make a U-turn' : `Turn ${modifier ?? 'ahead'}${road}`;
    default: return `Continue${road}`;
  }
}

export const navigationProvider: NavigationProvider = {
  async search(query, signal) {
    if (!geocoder) throw new Error('Destination search needs a configured provider.');
    const data = await request<GeocodeResult[]>(`${geocoder}/search?format=jsonv2&limit=6&q=${encodeURIComponent(query)}`, signal);
    return data.map((item) => ({
      id: String(item.place_id), latitude: Number(item.lat), longitude: Number(item.lon),
      name: item.name || item.display_name.split(',')[0], detail: item.display_name,
    })).filter((item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude));
  },
  async route(from, to, signal) {
    if (!router) throw new Error('Live routing needs a configured provider.');
    const coordinates = `${from.longitude},${from.latitude};${to.longitude},${to.latitude}`;
    const data = await request<{ routes?: OsrmRoute[] }>(
      `${router}/route/v1/driving/${coordinates}?overview=full&geometries=geojson&steps=true`, signal,
    );
    const route = data.routes?.[0];
    if (!route || route.geometry.coordinates.length < 2) throw new Error('No driving route found.');
    const steps: Step[] = route.legs.flatMap((leg) => leg.steps).map((step) => ({
      point: { latitude: step.maneuver.location[1], longitude: step.maneuver.location[0] },
      instruction: stepInstruction(step, to), type: step.maneuver.type, modifier: step.maneuver.modifier,
      distance: step.distance, duration: step.duration,
    }));
    if (!steps.length) throw new Error('No guidance steps available.');
    return {
      distance: route.distance, duration: route.duration, steps,
      line: route.geometry.coordinates.map(([longitude, latitude]) => ({ longitude, latitude })),
    };
  },
};
