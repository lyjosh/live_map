import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  ArrowRight, ArrowUp, CornerUpRight, CornerUpLeft, Crosshair, Flag, MapPin,
  Minus, Navigation2, Plus, Search, Volume2, VolumeX, X,
} from 'lucide-react-native';
import { demoPlaces, demoRoute, durationText, formatDistance, type Fix } from '../domain';
import type { GpsStatus } from '../services/device';
import type { useDrive } from '../services/drive';
import type { Preferences } from '../store';
import { makeTheme, common, type Theme } from '../theme';
import { LiveMap } from './LiveMap';
import { SampleMap } from './SampleMap';
import { Action, IconButton, Pill } from './ui';

const defaultLine: typeof demoRoute.line = [];
const startPosition = { x: 0, y: 0 };
const mapStyles = {
  dark: process.env.EXPO_PUBLIC_MAP_STYLE_DARK || 'https://tiles.openfreemap.org/styles/dark',
  light: process.env.EXPO_PUBLIC_MAP_STYLE || 'https://tiles.openfreemap.org/styles/positron',
};
const gpsLabels: Record<GpsStatus, string> = {
  idle: 'GPS PAUSED', locating: 'LOCATING', unavailable: 'GPS UNAVAILABLE', denied: 'GPS PERMISSION', weak: 'WEAK GPS', ready: 'LIVE GPS',
};

export function MapCard({ theme, settings, set, height, fix, heading, gps, drive, onSearch, onRetry, searching, now }: {
  theme: Theme; settings: Preferences; set: (values: Partial<Preferences>) => void; height: number; fix: Fix | null;
  heading: number | null; gps: GpsStatus; drive: ReturnType<typeof useDrive>; onSearch: () => void;
  onRetry: () => void; searching?: boolean; now: Date;
}) {
  const demo = settings.mode === 'demo';
  const mapMode = settings.mapStyle === 'auto' ? theme.colorMode : settings.mapStyle;
  const mapTheme = makeTheme(mapMode, settings.accent);
  const [zoom, setZoom] = useState(13);
  const [position, setPosition] = useState(startPosition);
  const [follow, setFollow] = useState(true);
  const [recenter, setRecenter] = useState(0);
  const [mapError, setMapError] = useState(false);
  const hasPreview = Boolean(drive.route);
  const route = drive.route ?? (demo && !searching ? demoRoute : null);
  const destination = drive.destination ?? (demo && !searching ? demoPlaces[0] : null);
  const step = route?.steps[drive.navigation?.index ?? 0];
  const toStep = demo ? 322 : drive.navigation?.toStep;
  const duration = drive.navigation?.duration ?? route?.duration;
  const distance = drive.navigation?.distance ?? route?.distance;
  const arrival = duration === undefined ? '–' : new Date(now.getTime() + duration * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const TurnIcon = step?.modifier?.includes('left') ? CornerUpLeft : step?.modifier?.includes('right') ? CornerUpRight : step?.type === 'arrive' ? Flag : ArrowUp;
  const mapButton = [styles.mapControl, { backgroundColor: mapTheme.panel, borderColor: mapTheme.border }];

  useEffect(() => {
    if (drive.active) {
      setFollow(true);
      setZoom(demo ? 13 : 16);
    } else if (hasPreview && !demo) setFollow(false);
  }, [drive.active, hasPreview, demo]);
  useEffect(() => {
    setPosition(startPosition);
    setFollow(true);
    setZoom(13);
    setMapError(false);
  }, [demo]);
  function reset() {
    setPosition(startPosition);
    setFollow(true);
    setRecenter((value) => value + 1);
  }
  const start = () => {
    if (hasPreview) drive.start();
    else if (demo) void drive.select(demoPlaces[0], true);
  };
  const changeZoom = (amount: number) => setZoom((value) => Math.min(demo ? 17 : 20, Math.max(demo ? 11 : 2, value + amount)));
  return <View style={[styles.map, { height, backgroundColor: mapTheme.map, borderColor: theme.border }]}>
    {demo ? <SampleMap accent={mapTheme.accent} light={mapMode === 'light'} zoom={zoom} tilted={settings.perspective}
      rotated={settings.headingUp} position={position} setPosition={setPosition} destination={route ? destination : null} /> :
      <LiveMap center={fix} line={route?.line ?? defaultLine} bearing={settings.headingUp ? Math.max(0, heading ?? 0) : 0}
        pitch={settings.perspective ? 52 : 0} zoom={zoom} follow={follow} recenter={recenter} color={mapTheme.accent}
        onMove={() => { if (!drive.active) setFollow(false); }} onError={setMapError} styleUrl={mapStyles[mapMode]} />}
    <View style={styles.topArea} pointerEvents="box-none">
      {step && !searching ? <View style={[styles.maneuver, { backgroundColor: mapTheme.panel, borderColor: mapTheme.border }]}>
        <View style={[styles.turnBadge, { backgroundColor: mapTheme.tint }]}><TurnIcon size={29} color={mapTheme.accent} strokeWidth={2.5} /></View>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ color: mapTheme.accent, fontSize: 12, fontWeight: '800', letterSpacing: 0.35 }}>
            {toStep !== undefined ? `In ${formatDistance(toStep, settings.units, settings.units === 'metric')}` : drive.active ? 'NEXT MANEUVER' : 'ROUTE PREVIEW'}
          </Text>
          <Text numberOfLines={2} style={{ color: mapTheme.text, fontSize: 16, fontWeight: '700', marginTop: 4, letterSpacing: -0.2 }}>{step.instruction}</Text>
        </View>
      </View> : !searching && <Action theme={mapTheme} label="Where to?" icon={Search} onPress={onSearch} style={mapButton} />}
      <View style={{ flex: 1 }} />
      {!searching && step && !drive.active && <IconButton theme={mapTheme} label="Find a destination" icon={Search} onPress={onSearch} style={mapButton} />}
      {drive.active && <IconButton theme={mapTheme} label={settings.voice ? 'Mute voice guidance' : 'Unmute voice guidance'} icon={settings.voice ? Volume2 : VolumeX}
        onPress={() => set({ voice: !settings.voice })} style={mapButton} />}
      {!step && !demo && <Pill theme={mapTheme} label={gpsLabels[gps]} color={mapTheme.accent} />}
    </View>

    {(mapError || (!demo && ['denied', 'unavailable', 'weak'].includes(gps)) || drive.message) && <View style={[styles.notice, { backgroundColor: mapTheme.panel, borderColor: mapTheme.border }]}>
      <Text style={{ color: mapTheme.text, flex: 1, fontSize: 12 }} numberOfLines={3}>
        {drive.message || (mapError ? 'Map tiles unavailable. Check your connection or graphics support.' : gps === 'denied' ? 'Allow location in device settings, then retry.' : gps === 'weak' ? 'GPS accuracy is low.' : 'GPS is unavailable.')}
      </Text>
      {(gps === 'denied' || gps === 'unavailable') && <Action theme={mapTheme} label="Retry" onPress={onRetry} />}
      {drive.destination && !drive.active && !drive.route && !drive.loading && <Action theme={mapTheme} label="Retry" onPress={() => { if (drive.destination) void drive.select(drive.destination); }} />}
    </View>}

    <View pointerEvents="box-none" style={styles.controlStack}>
      <IconButton theme={mapTheme} label={settings.headingUp ? 'Orient north up' : 'Rotate map with heading'} icon={Navigation2}
        onPress={() => set({ headingUp: !settings.headingUp })} active={settings.headingUp} style={mapButton} size={18} />
      <View style={[styles.zoomGroup, { backgroundColor: mapTheme.panel, borderColor: mapTheme.border }]}>
        <IconButton theme={mapTheme} bare label="Zoom in" icon={Plus} onPress={() => changeZoom(1)} size={19} />
        <View style={{ height: 1, backgroundColor: mapTheme.border, marginHorizontal: 8 }} />
        <IconButton theme={mapTheme} bare label="Zoom out" icon={Minus} onPress={() => changeZoom(-1)} size={19} />
      </View>
      <IconButton theme={mapTheme} label="Recenter map" icon={Crosshair} onPress={reset} style={mapButton} size={19} />
      <Action theme={mapTheme} label={settings.perspective ? '3D' : '2D'} onPress={() => set({ perspective: !settings.perspective })}
        style={[mapButton, { width: 44, paddingHorizontal: 0 }]} />
    </View>

    {(destination || drive.loading) && !searching && <View style={[styles.route, { backgroundColor: mapTheme.panel, borderColor: mapTheme.border }]}>
      <View style={styles.destination}>
        <View style={[styles.pin, { backgroundColor: mapTheme.tint }]}><MapPin size={16} color={mapTheme.accent} /></View>
        <Text numberOfLines={1} style={{ color: mapTheme.text, flex: 1, fontWeight: '700', fontSize: 14 }}>{drive.loading ? 'Calculating route…' : destination?.name}</Text>
        {drive.active ? <IconButton theme={mapTheme} bare label="End guidance" icon={X} onPress={drive.clear} style={{ marginVertical: -8, marginRight: -7 }} size={17} /> :
          route && <IconButton theme={mapTheme} active label="Start route guidance" icon={ArrowRight} onPress={start} style={{ marginVertical: -8, marginRight: -6 }} size={18} />}
      </View>
      {route && <View style={[styles.routeStats, { borderTopColor: mapTheme.border }]}>
        <RouteStat theme={mapTheme} value={duration === undefined ? '–' : durationText(duration)} label="TIME" accent />
        <RouteStat theme={mapTheme} value={distance === undefined ? '–' : formatDistance(distance, settings.units)} label="DISTANCE" />
        <RouteStat theme={mapTheme} value={arrival} label="ARRIVAL" />
      </View>}
    </View>}
    {demo && <Text style={{ position: 'absolute', bottom: 7, right: 12, color: mapTheme.muted, fontSize: 9 }} pointerEvents="none">Illustrated demo map</Text>}
  </View>;
}

function RouteStat({ theme, value, label, accent }: { theme: Theme; value: string; label: string; accent?: boolean }) {
  return <View style={{ flex: 1 }}>
    <Text numberOfLines={1} style={[common.digits, { color: accent ? theme.accent : theme.text, fontSize: 16, fontWeight: '800' }]}>{value}</Text>
    <Text style={{ color: theme.muted, fontSize: 9, fontWeight: '700', letterSpacing: 0.9, marginTop: 4 }}>{label}</Text>
  </View>;
}

const styles = StyleSheet.create({
  map: { borderWidth: 1, borderRadius: 23, overflow: 'hidden', position: 'relative', width: '100%' },
  topArea: { position: 'absolute', top: 13, left: 13, right: 13, flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  maneuver: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 10, borderRadius: 15, borderWidth: 1, width: 318, maxWidth: '82%' },
  turnBadge: { width: 48, height: 48, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  controlStack: { position: 'absolute', bottom: 25, right: 12, gap: 6, alignItems: 'center' },
  mapControl: { borderWidth: 1, borderRadius: 11 },
  zoomGroup: { borderWidth: 1, borderRadius: 11, overflow: 'hidden' },
  route: { position: 'absolute', left: 13, bottom: 16, width: 288, maxWidth: '79%', borderWidth: 1, borderRadius: 15, padding: 10 },
  pin: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  destination: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  routeStats: { borderTopWidth: 1, paddingTop: 9, marginTop: 9, flexDirection: 'row', gap: 6 },
  notice: { position: 'absolute', top: 89, left: 13, right: 64, minHeight: 45, borderWidth: 1, borderRadius: 11, gap: 8, padding: 8, flexDirection: 'row', alignItems: 'center' },
});
