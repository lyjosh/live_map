import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import {
  ArrowRight, Bookmark, BriefcaseBusiness, Clock3, CloudSun, Compass, Droplet, Eye, House, MapPin, Mountain,
  RotateCcw, Search, Timer, Route as RouteIcon, Gauge, X,
} from 'lucide-react-native';
import { compass, demoPlaces, durationText, formatDistance, speedValue, type Place, type Trip, type Fix } from '../domain';
import { navigationProvider, navigationSetup } from '../services/navigation';
import type { useWeatherAlerts } from '../services/drive';
import { temperatureText, weatherLabel, type Weather } from '../services/weather';
import { type Preferences, type Shortcut, type Widget } from '../store';
import { accents, common, type Theme } from '../theme';
import { Action, Caption, Choice, IconButton, Panel, Pill } from './ui';
import { WeatherGlyph } from './widgets';

type SettingsProps = { theme: Theme; settings: Preferences; set: (values: Partial<Preferences>) => void };

export function Destinations({ theme, settings, set, choose, focused, assign, close }: SettingsProps & {
  choose: (place: Place) => void; focused?: Place | null; assign: 'home' | 'work' | null; close: () => void;
}) {
  const demo = settings.mode === 'demo';
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[] | null>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  useEffect(() => {
    current.current?.abort();
    setBusy(false);
    setResults(null);
    setStatus('');
  }, [demo]);
  async function search() {
    const value = query.trim();
    if (value.length < 2 || busy) return;
    setStatus('');
    setResults(null);
    if (demo) {
      setResults(demoPlaces.filter((item) => `${item.name} ${item.detail}`.toLowerCase().includes(value.toLowerCase())));
      return;
    }
    if (!navigationSetup.search) {
      setStatus('Live search needs a configured geocoder. Saved places are available below.');
      return;
    }
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    try {
      const places = await navigationProvider.search(value, controller.signal);
      if (!controller.signal.aborted) setResults(places);
    } catch {
      if (!controller.signal.aborted) setStatus('Search unavailable. Check your connection and try again.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  const kept = focused && settings.saved.some((place) => place.id === focused.id);
  const entries = results ?? (demo ? demoPlaces : settings.recent);
  return <Panel theme={theme} style={styles.section}>
    <View style={[common.row, { justifyContent: 'space-between' }]}>
      <Caption theme={theme}>{assign ? `SET ${assign.toUpperCase()}` : 'DESTINATIONS'}</Caption>
      <IconButton theme={theme} bare label="Close destination search" icon={X} onPress={close} style={{ marginVertical: -12, marginRight: -13 }} size={17} />
    </View>
    <View style={[styles.search, { backgroundColor: theme.inset, borderColor: theme.border }]}>
      <Search color={theme.accent} size={18} />
      <TextInput accessibilityLabel="Destination" placeholder={demo ? 'Search sample places' : 'Address or place'} placeholderTextColor={theme.muted}
        style={{ flex: 1, color: theme.text, minHeight: 44, fontSize: 14 }} autoCapitalize="none"
        value={query} onChangeText={setQuery} onSubmitEditing={() => void search()} returnKeyType="search" />
      <Action theme={theme} label={busy ? 'Searching…' : 'Search'} onPress={() => void search()} disabled={busy || query.trim().length < 2} primary />
    </View>
    {status ? <Description theme={theme}>{status}</Description> : null}
    {focused && !demo && !assign && <View style={{ gap: 8 }}>
      <Text style={[styles.heading, { color: theme.text }]}>{focused.name}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Action theme={theme} label={kept ? 'Unsave' : 'Save'} icon={Bookmark} onPress={() => set({
          saved: kept ? settings.saved.filter((item) => item.id !== focused.id) : [focused, ...settings.saved],
        })} />
        <Action theme={theme} label="Set home" icon={House} onPress={() => set({ home: focused })} />
        <Action theme={theme} label="Set work" icon={BriefcaseBusiness} onPress={() => set({ work: focused })} />
      </View>
    </View>}
    {!results && !demo && settings.saved.length > 0 && <>
      <Caption theme={theme}>SAVED</Caption>
      {settings.saved.map((place) => <PlaceRow key={place.id} theme={theme} place={place} choose={choose} saved />)}
    </>}
    <Caption theme={theme}>{results ? 'SEARCH RESULTS' : demo ? 'SAMPLE PLACES' : 'RECENT'}</Caption>
    {entries.length ? entries.map((place) => <PlaceRow key={place.id} theme={theme} place={place} choose={choose} />) :
      <Description theme={theme}>{results ? 'No places match this search.' : 'Search for a destination to build your recent places.'}</Description>}
  </Panel>;
}

function PlaceRow({ theme, place, choose, saved }: { theme: Theme; place: Place; choose: (place: Place) => void; saved?: boolean }) {
  const Icon = saved ? Bookmark : MapPin;
  return <Pressable accessibilityRole="button" onPress={() => choose(place)}
    style={({ pressed }) => [styles.placeRow, { backgroundColor: theme.inset, opacity: pressed ? 0.75 : 1 }]}>
    <Icon color={theme.accent} size={17} />
    <View style={{ flex: 1, gap: 3 }}>
      <Text numberOfLines={1} style={{ color: theme.text, fontWeight: '700', fontSize: 14 }}>{place.name}</Text>
      <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 12 }}>{place.detail}</Text>
    </View>
    <ArrowRight color={theme.muted} size={16} />
  </Pressable>;
}

function Description({ children, theme }: { children: React.ReactNode; theme: Theme }) {
  return <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 19 }}>{children}</Text>;
}

function Toggle({ theme, label, value, change }: { theme: Theme; label: string; value: boolean; change: (value: boolean) => void }) {
  return <View style={[styles.toggle, { borderBottomColor: theme.border }]}>
    <Text style={{ color: theme.text, fontSize: 14, flex: 1 }}>{label}</Text>
    <Switch accessibilityLabel={label} value={value} onValueChange={change} trackColor={{ true: theme.accent, false: theme.inset }}
      thumbColor={theme.colorMode === 'dark' ? '#ebe7fa' : undefined} />
  </View>;
}

const widgetLabels: Record<Widget, string> = { speed: 'Driving and speed', music: 'Now playing', weather: 'Weather', shortcuts: 'Quick shortcuts' };
const shortcutOptions: Shortcut[] = ['Home', 'Work', 'Phone', 'Music', 'Settings'];

export function SettingsPage({ theme, settings, set, wide }: SettingsProps & { wide: boolean }) {
  return <View style={{ gap: 14, flexDirection: wide ? 'row' : 'column', alignItems: 'flex-start' }}>
    <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', gap: 14 }}>
      <Panel theme={theme} style={styles.section}>
        <Text style={[styles.heading, { color: theme.text }]}>Appearance</Text>
        <Caption theme={theme}>THEME</Caption>
        <Choice theme={theme} value={settings.theme} change={(value) => set({ theme: value })} options={[
          { value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'system', label: 'Automatic' },
        ]} />
        <Caption theme={theme}>ACCENT COLOR</Caption>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {accents.map((accent, index) => <Pressable key={accent.name} accessibilityRole="button" accessibilityLabel={accent.name}
            accessibilityState={{ selected: settings.accent === index }} onPress={() => set({ accent: index })}
            style={{ width: 48, height: 46, borderWidth: 1, borderColor: settings.accent === index ? theme.accent : theme.border, backgroundColor: theme.inset, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: accent[theme.colorMode] }} />
          </Pressable>)}
        </View>
        <Caption theme={theme}>LANDSCAPE LAYOUT</Caption>
        <Choice theme={theme} value={settings.layout} change={(value) => set({ layout: value })} options={[{ value: 'map', label: 'Map first' }, { value: 'balanced', label: 'Balanced' }]} />
        <Caption theme={theme}>SCREEN ORIENTATION</Caption>
        <Choice theme={theme} value={settings.orientation} change={(value) => set({ orientation: value })} options={[
          { value: 'auto', label: 'Automatic' }, { value: 'portrait', label: 'Portrait' }, { value: 'landscape', label: 'Landscape' },
        ]} />
        <Toggle theme={theme} label="Keep screen awake" value={settings.awake} change={(awake) => set({ awake })} />
      </Panel>
      <Panel theme={theme} style={styles.section}>
        <Text style={[styles.heading, { color: theme.text }]}>Dashboard</Text>
        {(Object.keys(widgetLabels) as Widget[]).map((key) => <Toggle key={key} theme={theme} label={widgetLabels[key]}
          value={settings.widgets[key]} change={(value) => set({ widgets: { ...settings.widgets, [key]: value } })} />)}
        <Caption theme={theme}>QUICK SHORTCUTS</Caption>
        {shortcutOptions.map((shortcut) => <Toggle key={shortcut} theme={theme} label={shortcut} value={settings.shortcuts.includes(shortcut)}
          change={(value) => set({ shortcuts: value ? [...settings.shortcuts, shortcut] : settings.shortcuts.filter((entry) => entry !== shortcut) })} />)}
      </Panel>
    </View>
    <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', gap: 14 }}>
      <Panel theme={theme} style={styles.section}>
        <Text style={[styles.heading, { color: theme.text }]}>Navigation</Text>
        <Caption theme={theme}>UNITS</Caption>
        <Choice theme={theme} value={settings.units} change={(value) => set({ units: value })} options={[{ value: 'imperial', label: 'Imperial' }, { value: 'metric', label: 'Metric' }]} />
        <Caption theme={theme}>MAP APPEARANCE</Caption>
        <Choice theme={theme} value={settings.mapStyle} change={(value) => set({ mapStyle: value })} options={[
          { value: 'auto', label: 'Follow theme' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' },
        ]} />
        <Toggle theme={theme} label="3D perspective" value={settings.perspective} change={(perspective) => set({ perspective })} />
        <Toggle theme={theme} label="Rotate with heading" value={settings.headingUp} change={(headingUp) => set({ headingUp })} />
        <Toggle theme={theme} label="Voice guidance" value={settings.voice} change={(voice) => set({ voice })} />
        <Caption theme={theme}>VOICE LANGUAGE</Caption>
        <Choice theme={theme} value={settings.voiceLanguage} change={(voiceLanguage) => set({ voiceLanguage })} options={[
          { value: 'en-US', label: 'English (US)' }, { value: 'en-GB', label: 'English (UK)' }, { value: 'en-AU', label: 'English (AU)' },
        ]} />
      </Panel>
      <Panel theme={theme} style={styles.section}>
        <Text style={[styles.heading, { color: theme.text }]}>Media</Text>
        <Caption theme={theme}>DEFAULT MUSIC PROVIDER</Caption>
        <Choice theme={theme} value={settings.provider} change={(provider) => set({ provider })} options={[
          { value: 'Spotify', label: 'Spotify' }, { value: 'Apple Music', label: 'Apple Music' }, { value: 'YouTube Music', label: 'YouTube Music' },
        ]} />
      </Panel>
      <Panel theme={theme} style={styles.section}>
        <Text style={[styles.heading, { color: theme.text }]}>Live providers</Text>
        <Description theme={theme}>Location and weather run in the foreground. Configure a geocoder and routing endpoint for live destination guidance.</Description>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Pill theme={theme} label={navigationSetup.search ? 'SEARCH READY' : 'SEARCH UNCONFIGURED'} />
          <Pill theme={theme} label={navigationSetup.route ? 'ROUTER READY' : 'ROUTER UNCONFIGURED'} />
        </View>
      </Panel>
    </View>
  </View>;
}

export function TripPage({ theme, settings, trip, fix, heading, reset, locked }: {
  theme: Theme; settings: Preferences; trip: Trip; fix: Fix | null; heading: number | null; reset: () => void; locked: boolean;
}) {
  const demo = settings.mode === 'demo';
  const { units } = settings;
  const speedUnit = units === 'metric' ? 'km/h' : 'mph';
  const sample: Trip = { start: 1, elapsed: 1530, distance: 21320, maxSpeed: 26.37 };
  const values = demo ? sample : trip;
  const altitude = demo ? 23 : fix?.altitude;
  const tiles = [
    { icon: RouteIcon, label: 'TRIP DISTANCE', value: formatDistance(values.distance, units) },
    { icon: Timer, label: 'DURATION', value: values.elapsed ? durationText(values.elapsed) : '0 min' },
    { icon: Gauge, label: 'AVERAGE SPEED', value: values.elapsed ? `${speedValue(values.distance / values.elapsed, units)} ${speedUnit}` : '–' },
    { icon: Gauge, label: 'MAXIMUM SPEED', value: values.maxSpeed === null ? '–' : `${speedValue(values.maxSpeed, units)} ${speedUnit}` },
    { icon: Mountain, label: 'ELEVATION', value: altitude == null ? '–' : `${Math.round(altitude * (units === 'metric' ? 1 : 3.28084))} ${units === 'metric' ? 'm' : 'ft'}` },
    { icon: Compass, label: 'HEADING', value: compass(heading) },
  ];
  return <Panel theme={theme} style={styles.section}>
    <View style={[common.row, { justifyContent: 'space-between', gap: 7 }]}>
      <Pill theme={theme} label={demo ? 'SAMPLE TRIP' : 'GPS ESTIMATES'} color={theme.accent} />
      {!demo && <Action theme={theme} label="Reset trip" icon={RotateCcw} onPress={reset} disabled={locked || values.start === null} />}
    </View>
    <View style={styles.tiles}>
      {tiles.map(({ icon: Icon, label, value }) => <View key={label} style={[styles.tile, { backgroundColor: theme.inset }]}>
        <Icon color={theme.accent} size={21} /><Caption theme={theme}>{label}</Caption>
        <Text style={[common.digits, { color: theme.text, fontSize: 22, fontWeight: '700' }]}>{value}</Text>
      </View>)}
    </View>
  </Panel>;
}

export function ForecastPage({ theme, settings, weather, status, alerts, refresh }: {
  theme: Theme; settings: Preferences; weather: Weather | null; status: string;
  alerts: ReturnType<typeof useWeatherAlerts>; refresh: () => void;
}) {
  return <View style={{ gap: 14 }}>
    <Panel theme={theme} style={styles.section}>
      <View style={[common.row, { justifyContent: 'space-between', gap: 9 }]}>
        <View style={[common.row, { gap: 9 }]}><CloudSun color={theme.accent} size={21} /><Caption theme={theme}>CURRENT CONDITIONS</Caption></View>
        {settings.mode === 'live' && <IconButton theme={theme} label="Refresh weather" icon={RotateCcw} onPress={refresh} disabled={status === 'loading'} />}
      </View>
      {weather ? <>
        <Text style={{ color: theme.text, fontSize: 44, fontWeight: '700', letterSpacing: -2 }}>
          {temperatureText(weather.temperature, settings.units)} <Text style={{ color: theme.muted, fontSize: 18, letterSpacing: 0 }}>{weatherLabel(weather.code)}</Text>
        </Text>
        <View style={styles.tiles}>
          <View style={[styles.tile, { backgroundColor: theme.inset }]}><Droplet color={theme.accent} size={21} /><Caption theme={theme}>PRECIPITATION</Caption>
            <Text style={{ color: theme.text, fontSize: 20 }}>{settings.units === 'metric' ? `${weather.precipitation} mm` : `${(weather.precipitation / 25.4).toFixed(2)} in`}</Text></View>
          <View style={[styles.tile, { backgroundColor: theme.inset }]}><Eye color={theme.accent} size={21} /><Caption theme={theme}>VISIBILITY</Caption>
            <Text style={{ color: theme.text, fontSize: 20 }}>{weather.visibility === null ? '–' : formatDistance(weather.visibility, settings.units)}</Text></View>
        </View>
      </> : <Description theme={theme}>{status === 'loading' ? 'Updating forecast…' : status === 'error' ? 'Forecast unavailable. Check your connection and retry.' : 'Waiting for your location.'}</Description>}
      {weather && status === 'error' && <Description theme={theme}>Showing the last available forecast.</Description>}
      <Description theme={theme}>{settings.mode === 'demo' ? 'Sample forecast · San Francisco, CA' : 'Forecast by Open-Meteo'}</Description>
    </Panel>
    <Panel theme={theme} style={styles.section}>
      <Caption theme={theme}>WEATHER ALERTS</Caption>
      {alerts.entries?.length ? alerts.entries.map((alert) => <View key={alert.id} style={[styles.tile, { backgroundColor: theme.inset }]}>
        <Text style={{ color: theme.accent, fontSize: 15, fontWeight: '700' }}>{alert.event}</Text>
        <Description theme={theme}>{alert.headline}</Description>
        {alert.expires && <Description theme={theme}>Expires {new Date(alert.expires).toLocaleString()}</Description>}
      </View>) : <Description theme={theme}>
        {settings.mode === 'demo' ? 'Alert feed available in Live mode for locations covered by the U.S. National Weather Service.' :
          alerts.loading ? 'Checking the U.S. National Weather Service…' :
          alerts.entries ? 'No active alerts reported by the U.S. National Weather Service for this location.' : 'U.S. National Weather Service alerts are unavailable for this location.'}
      </Description>}
    </Panel>
    {weather && <Panel theme={theme} style={styles.section}>
      <View style={[common.row, { gap: 8 }]}><Clock3 color={theme.accent} size={18} /><Caption theme={theme}>HOURLY FORECAST</Caption></View>
      <View style={styles.tiles}>
        {weather.hourly.map((hour) => <View key={hour.time} style={[styles.tile, { backgroundColor: theme.inset, minWidth: 85, alignItems: 'center' }]}>
          <Text style={{ color: theme.muted, fontSize: 12 }}>{hour.time}</Text>
          <WeatherGlyph code={hour.code} theme={theme} size={22} />
          <Text style={{ color: theme.text, fontSize: 20, fontWeight: '700' }}>{temperatureText(hour.temperature, settings.units)}</Text>
          <Text style={{ color: theme.muted, fontSize: 12 }}>{hour.chance}% rain</Text>
        </View>)}
      </View>
    </Panel>}
  </View>;
}

const styles = StyleSheet.create({
  section: { padding: 16, gap: 13 },
  heading: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 9, borderWidth: 1, borderRadius: 12, padding: 5, paddingLeft: 9 },
  placeRow: { minHeight: 55, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, borderRadius: 11 },
  toggle: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, gap: 8, paddingBottom: 4 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flex: 1, minWidth: 135, borderRadius: 12, padding: 10, gap: 7 },
});
