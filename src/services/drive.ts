import { useEffect, useRef, useState } from 'react';
import * as Speech from 'expo-speech';
import { emptyTrip, navigate, sampleRoute, trustworthy, updateTrip, type Fix, type Navigation, type Place, type Route } from '../domain';
import type { Preferences } from '../store';
import { navigationProvider } from './navigation';
import { demoWeather, forecastProvider, usWeatherAlerts, type Weather, type WeatherAlert } from './weather';

export function useDrive(settings: Preferences, fix: Fix | null) {
  const demo = settings.mode === 'demo';
  const [destination, setDestination] = useState<Place | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [active, setActive] = useState(false);
  const [navigation, setNavigation] = useState<Navigation | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [trip, setTrip] = useState(emptyTrip);
  const previous = useRef<Fix | null>(null);
  const request = useRef<AbortController | null>(null);
  const progress = useRef(0);
  const misses = useRef(0);
  const lastReroute = useRef(0);
  const announced = useRef('');
  const speak = (sentence: string) => {
    if (settings.voice) {
      void Speech.stop().catch(() => undefined);
      Speech.speak(sentence, { language: settings.voiceLanguage, rate: 0.94 });
    }
  };
  function clear() {
    request.current?.abort();
    request.current = null;
    setDestination(null);
    setRoute(null);
    setNavigation(null);
    setActive(false);
    setMessage('');
    setLoading(false);
    progress.current = 0;
    misses.current = 0;
    announced.current = '';
    lastReroute.current = 0;
    void Speech.stop().catch(() => undefined);
  }
  useEffect(() => {
    clear();
    previous.current = null;
    setTrip(emptyTrip);
    return () => request.current?.abort();
  }, [demo]);

  async function select(place: Place, autoStart = false) {
    clear();
    setDestination(place);
    if (demo) {
      const sample = sampleRoute(place);
      setRoute(sample);
      if (autoStart) {
        setActive(true);
        speak(sample.steps[0].instruction);
      }
      return;
    }
    if (!fix || !trustworthy(fix)) {
      setMessage('An accurate GPS fix is needed to preview this route.');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      const result = await navigationProvider.route(fix, place, controller.signal);
      if (!controller.signal.aborted) setRoute(result);
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error instanceof Error && error.message.includes('configured') ? error.message : 'Route unavailable. Check your connection and try again.');
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setLoading(false);
      }
    }
  }

  function start() {
    if (!route || !destination) return;
    setActive(true);
    announced.current = '';
    if (demo) speak(route.steps[0].instruction);
  }

  useEffect(() => {
    if (demo || !fix || !trustworthy(fix)) return;
    const last = previous.current;
    if (!last || fix.timestamp > last.timestamp) {
      previous.current = fix;
      setTrip((current) => updateTrip(current, last, fix));
    }
    if (!active || !route || !destination) return;
    const state = navigate(route, fix, progress.current);
    setNavigation(state);
    if (state.arrived) {
      setActive(false);
      setMessage(`Arrived at ${destination.name}`);
      speak(`You have arrived at ${destination.name}`);
      return;
    }
    if (state.offRoute) {
      misses.current++;
      if (misses.current < 3 || request.current || Date.now() - lastReroute.current < 25000) return;
      lastReroute.current = Date.now();
      const controller = new AbortController();
      request.current = controller;
      setMessage('Finding a new route…');
      void navigationProvider.route(fix, destination, controller.signal).then((result) => {
        if (controller.signal.aborted) return;
        progress.current = 0;
        misses.current = 0;
        announced.current = '';
        setNavigation(null);
        setRoute(result);
        setMessage('');
      }).catch(() => {
        if (!controller.signal.aborted) setMessage('Rerouting unavailable. Check your connection.');
      }).finally(() => {
        if (request.current === controller) request.current = null;
      });
      return;
    }
    misses.current = 0;
    if (!request.current) setMessage('');
    progress.current = state.index;
    const step = route.steps[state.index];
    const stage = state.toStep < 35 ? 'now' : state.toStep < 210 ? 'soon' : null;
    const key = `${state.index}-${stage}`;
    if (stage && key !== announced.current) {
      announced.current = key;
      speak(stage === 'soon' ? `In a moment, ${step.instruction}` : step.instruction);
    }
  }, [fix, active, route, destination, demo]);

  return { destination, route, active, navigation, loading, message, trip, select, start, clear,
    resetTrip: () => { previous.current = null; setTrip(emptyTrip); } };
}

export function useForecast(demo: boolean, fix: Fix | null) {
  const [weather, setWeather] = useState<Weather | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'error' | 'ready'>('idle');
  const [cycle, setCycle] = useState(0);
  const coordinate = useRef(fix);
  if (fix) coordinate.current = fix;
  const latitude = fix?.latitude.toFixed(1);
  const longitude = fix?.longitude.toFixed(1);
  useEffect(() => {
    if (demo || !latitude || !longitude || !coordinate.current) {
      setWeather(null);
      setStatus('idle');
      return;
    }
    const controller = new AbortController();
    setStatus('loading');
    void forecastProvider.current(coordinate.current, controller.signal).then((result) => {
      if (!controller.signal.aborted) {
        setWeather(result);
        setStatus('ready');
      }
    }).catch(() => {
      if (!controller.signal.aborted) setStatus('error');
    });
    return () => controller.abort();
  }, [demo, latitude, longitude, cycle]);
  useEffect(() => {
    if (demo) return;
    const timer = setInterval(() => setCycle((value) => value + 1), 15 * 60 * 1000);
    return () => clearInterval(timer);
  }, [demo]);
  return { weather: demo ? demoWeather : weather, status: demo ? 'ready' as const : status, refresh: () => setCycle((value) => value + 1) };
}

export function useWeatherAlerts(enabled: boolean, fix: Fix | null) {
  const [entries, setEntries] = useState<WeatherAlert[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [cycle, setCycle] = useState(0);
  const latitude = fix?.latitude.toFixed(2);
  const longitude = fix?.longitude.toFixed(2);
  useEffect(() => {
    setEntries(null);
    if (!enabled || latitude === undefined || longitude === undefined) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    void usWeatherAlerts({ latitude: Number(latitude), longitude: Number(longitude) }, controller.signal)
      .then((alerts) => { if (!controller.signal.aborted) setEntries(alerts); })
      .catch(() => undefined)
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [enabled, latitude, longitude, cycle]);
  return { entries, loading, refresh: () => setCycle((value) => value + 1) };
}
