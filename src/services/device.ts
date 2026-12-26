import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Battery from 'expo-battery';
import * as Location from 'expo-location';
import type { Fix } from '../domain';

export type GpsStatus = 'idle' | 'locating' | 'ready' | 'weak' | 'denied' | 'unavailable';
export function useDevice(live: boolean, retry: number, highAccuracy: boolean) {
  const [fix, setFix] = useState<Fix | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [status, setStatus] = useState<GpsStatus>('idle');
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');

  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => listener.remove();
  }, []);

  useEffect(() => {
    if (!live || !foreground) {
      setFix(null);
      setHeading(null);
      setStatus('idle');
      return;
    }
    let cancelled = false;
    let position: Location.LocationSubscription | undefined;
    let compass: Location.LocationSubscription | undefined;
    let stale: ReturnType<typeof setTimeout> | undefined;
    const subscribe = async () => {
      setStatus('locating');
      const access = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (!access.granted) {
        setStatus('denied');
        return;
      }
      const watcher = await Location.watchPositionAsync({
        accuracy: highAccuracy ? Location.Accuracy.BestForNavigation : Location.Accuracy.High,
        timeInterval: 2000, distanceInterval: highAccuracy ? 3 : 8,
      }, ({ coords, timestamp }) => {
        if (cancelled) return;
        setFix({ ...coords, timestamp });
        setStatus(coords.accuracy === null || coords.accuracy > 40 ? 'weak' : 'ready');
        clearTimeout(stale);
        stale = setTimeout(() => {
          setFix(null);
          setStatus('unavailable');
        }, 30000);
      }, () => {
        if (!cancelled) {
          setFix(null);
          setStatus('unavailable');
        }
      });
      if (cancelled) watcher.remove();
      else {
        position = watcher;
        stale ??= setTimeout(() => setStatus('unavailable'), 30000);
      }
      if (Platform.OS === 'web' || cancelled) return;
      const headingWatcher = await Location.watchHeadingAsync((value) => {
        if (!cancelled) setHeading(value.trueHeading >= 0 ? value.trueHeading : value.magHeading);
      }).catch(() => undefined);
      if (cancelled) headingWatcher?.remove();
      else compass = headingWatcher;
    };
    void subscribe().catch(() => {
      if (!cancelled) setStatus('unavailable');
    });
    return () => {
      cancelled = true;
      clearTimeout(stale);
      position?.remove();
      compass?.remove();
    };
  }, [live, retry, foreground, highAccuracy]);

  return { fix, heading, status };
}

export function useDeviceBattery() {
  const [battery, setBattery] = useState<number | null>(null);
  useEffect(() => {
    let mounted = true;
    const update = (level: number) => {
      if (mounted) setBattery(level >= 0 && level <= 1 ? Math.round(level * 100) : null);
    };
    void Battery.getBatteryLevelAsync().then(update).catch(() => undefined);
    let subscription: ReturnType<typeof Battery.addBatteryLevelListener> | undefined;
    if (Platform.OS !== 'web') subscription = Battery.addBatteryLevelListener(({ batteryLevel }) => update(batteryLevel));
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);
  return battery;
}
