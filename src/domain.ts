export type Units = 'imperial' | 'metric';
export type Point = { latitude: number; longitude: number };
export type Fix = Point & { accuracy: number | null; speed: number | null; heading: number | null; altitude: number | null; timestamp: number };
export type Place = Point & { id: string; name: string; detail: string };
export type Step = { point: Point; instruction: string; distance: number; duration: number; type: string; modifier?: string };
export type Route = { line: Point[]; steps: Step[]; distance: number; duration: number };
export type Trip = { start: number | null; elapsed: number; distance: number; maxSpeed: number | null };
export type Navigation = { index: number; toStep: number; distance: number; duration: number; offRoute: boolean; arrived: boolean };
export const emptyTrip: Trip = { start: null, elapsed: 0, distance: 0, maxSpeed: null };
export const demoOrigin: Point = { latitude: 37.791, longitude: -122.424 };
export const demoPlaces: Place[] = [
  { id: 'waterfront', name: 'Ferry Building', detail: 'The Embarcadero, San Francisco', latitude: 37.7955, longitude: -122.3937 },
  { id: 'home', name: 'Home', detail: 'Marina District, San Francisco', latitude: 37.802, longitude: -122.436 },
  { id: 'work', name: 'Work', detail: 'Financial District, San Francisco', latitude: 37.794, longitude: -122.401 },
  { id: 'park', name: 'Golden Gate Park', detail: 'San Francisco, California', latitude: 37.7694, longitude: -122.4862 },
];
export const demoRoute: Route = {
  line: [demoOrigin, demoPlaces[0]],
  steps: [
    { point: { latitude: 37.792, longitude: -122.421 }, instruction: 'Turn right onto California St', type: 'turn', modifier: 'right', distance: 1500, duration: 300 },
    { point: demoPlaces[0], instruction: 'Arrive at Ferry Building', type: 'arrive', distance: 0, duration: 0 },
  ],
  distance: 3862, duration: 720,
};

export function sampleRoute(place: Place): Route {
  if (place.id === 'waterfront') return demoRoute;
  const sample = place.id === 'home' ? ['Turn left onto Fillmore St', 'left', 420, 2440] as const :
    place.id === 'work' ? ['Turn right onto Pine St', 'right', 660, 3350] as const :
      ['Continue onto Geary Blvd', 'straight', 960, 6200] as const;
  return {
    line: [demoOrigin, place], duration: sample[2], distance: sample[3],
    steps: [
      { ...demoRoute.steps[0], instruction: sample[0], modifier: sample[1] },
      { ...demoRoute.steps[1], point: place, instruction: `Arrive at ${place.name}` },
    ],
  };
}

const radians = Math.PI / 180;

export function metresBetween(a: Point, b: Point) {
  const latitude = (b.latitude - a.latitude) * radians;
  const longitude = (b.longitude - a.longitude) * radians;
  const h = Math.sin(latitude / 2) ** 2 +
    Math.cos(a.latitude * radians) * Math.cos(b.latitude * radians) * Math.sin(longitude / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function trustworthy(fix: Fix) {
  return fix.accuracy !== null && fix.accuracy >= 0 && fix.accuracy <= 40;
}

export function updateTrip(trip: Trip, previous: Fix | null, fix: Fix): Trip {
  if (!trustworthy(fix) || (previous && fix.timestamp <= previous.timestamp)) return trip;
  const start = trip.start ?? fix.timestamp;
  const elapsed = (fix.timestamp - start) / 1000;
  const gap = previous ? (fix.timestamp - previous.timestamp) / 1000 : 0;
  const delta = previous && gap > 0 && gap <= 25 ? metresBetween(previous, fix) : 0;
  const credible = delta >= Math.max(5, ((previous?.accuracy ?? 0) + (fix.accuracy ?? 0)) * 0.55) && delta / gap <= 85;
  const speed = fix.speed !== null && fix.speed >= 0 && fix.speed <= 85 ? fix.speed : null;
  return {
    start, elapsed, distance: trip.distance + (credible ? delta : 0),
    maxSpeed: speed === null ? trip.maxSpeed : Math.max(trip.maxSpeed ?? 0, speed),
  };
}

function nearestOnRoute(point: Point, line: Point[]) {
  const longitudeScale = Math.cos(point.latitude * radians) * 111195;
  let best = Infinity;
  let progress = 0;
  let length = 0;
  for (let i = 1; i < line.length; i++) {
    const start = line[i - 1];
    const end = line[i];
    const ax = (start.longitude - point.longitude) * longitudeScale;
    const ay = (start.latitude - point.latitude) * 111195;
    const dx = (end.longitude - start.longitude) * longitudeScale;
    const dy = (end.latitude - start.latitude) * 111195;
    const segment = Math.hypot(dx, dy);
    if (!segment) continue;
    const fraction = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / segment ** 2));
    const offset = Math.hypot(ax + dx * fraction, ay + dy * fraction);
    if (offset < best) {
      best = offset;
      progress = length + fraction * segment;
    }
    length += segment;
  }
  return { offset: best, progress, length };
}

export function navigate(route: Route, fix: Fix, lastIndex: number): Navigation {
  const current = nearestOnRoute(fix, route.line);
  const offRoute = current.offset > Math.max(65, (fix.accuracy ?? 40) * 2);
  const remaining = Math.max(0, current.length - current.progress);
  const ratio = current.length ? remaining / current.length : 1;
  let index = Math.min(lastIndex, route.steps.length - 1);
  let stepPosition = nearestOnRoute(route.steps[index].point, route.line).progress;
  while (!offRoute && index < route.steps.length - 1 && current.progress > stepPosition + 20) {
    index++;
    stepPosition = nearestOnRoute(route.steps[index].point, route.line).progress;
  }
  const arrived = !offRoute && remaining < 35 && metresBetween(fix, route.line[route.line.length - 1]) < 45;
  return {
    index, arrived, offRoute, toStep: Math.max(0, stepPosition - current.progress),
    distance: route.distance * ratio, duration: route.duration * ratio,
  };
}

export function formatDistance(metres: number, units: Units, short = false) {
  if (short && metres < (units === 'metric' ? 700 : 300)) {
    return units === 'metric' ? `${Math.max(0, Math.round(metres / 10) * 10)} m` : `${Math.max(0, Math.round(metres * 3.28084 / 10) * 10)} ft`;
  }
  return units === 'metric' ? `${(metres / 1000).toFixed(1)} km` : `${(metres / 1609.344).toFixed(1)} mi`;
}

export function speedValue(speed: number | null | undefined, units: Units) {
  return speed === null || speed === undefined || speed < 0 ? '–' : String(Math.round(speed * (units === 'metric' ? 3.6 : 2.236936)));
}

export function compass(heading: number | null | undefined) {
  return heading === null || heading === undefined || heading < 0 ? '–' : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(heading / 45) % 8];
}

export function durationText(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}
