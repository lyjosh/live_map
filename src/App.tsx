import { useEffect, useRef, useState } from 'react';
import {
  Linking, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text,
  TextInput, View, useColorScheme, useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  BatteryMedium, CloudSun, Gauge, LayoutDashboard, Map, Music2, Navigation2, Phone, Settings2, X, type LucideIcon,
} from 'lucide-react-native';
import * as Orientation from 'expo-screen-orientation';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import Svg, { Path } from 'react-native-svg';
import { demoPlaces, trustworthy, type Place } from './domain';
import { usePreferences, type Preferences, type Shortcut } from './store';
import { common, makeTheme, type Theme } from './theme';
import { useDevice, useDeviceBattery } from './services/device';
import { useDrive, useForecast, useWeatherAlerts } from './services/drive';
import { loadSettings, saveSettings } from './services/persistence';
import { mediaService } from './services/media';
import { MapCard } from './components/MapCard';
import { Destinations, ForecastPage, SettingsPage, TripPage } from './components/pages';
import { Action, Choice, IconButton, Panel, Pill } from './components/ui';
import { MediaCard, Shortcuts, SpeedCard, TripSummary, WeatherCard, useSamplePlayer } from './components/widgets';

type Page = 'Dashboard' | 'Map' | 'Media' | 'Trips' | 'Weather' | 'Settings';
const pages: { name: Page; icon: LucideIcon }[] = [
  { name: 'Dashboard', icon: LayoutDashboard }, { name: 'Map', icon: Map }, { name: 'Media', icon: Music2 },
  { name: 'Trips', icon: Gauge }, { name: 'Weather', icon: CloudSun }, { name: 'Settings', icon: Settings2 },
];
const titles: Record<Page, string> = { Dashboard: 'Dashboard', Map: 'Navigation', Media: 'Media', Trips: 'Trip computer', Weather: 'Weather', Settings: 'Settings' };
const awakeTag = 'apex-driving';

function Mark({ theme }: { theme: Theme }) {
  return <View accessibilityLabel="Apex Drive" style={{ alignItems: 'center', gap: 6 }}>
    <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={25} height={25} viewBox="0 0 26 26">
        <Path d="M3 21 13 4l10 17h-5l-5-9-5 9Zm7-2 3-5 3 5Z" fill={theme.colorMode === 'dark' ? '#201435' : '#fff'} />
      </Svg>
    </View>
    <Text style={{ color: theme.text, fontWeight: '800', fontSize: 10, letterSpacing: 2.3 }}>APEX</Text>
  </View>;
}

function NavigationBar({ theme, page, select, vertical, compact, locked, dense = false }: {
  theme: Theme; page: Page; select: (page: Page) => void; vertical: boolean; compact: boolean; locked: boolean; dense?: boolean;
}) {
  return <View style={[vertical ? styles.rail : styles.bottomNav, {
    backgroundColor: theme.rail, borderColor: theme.border, width: vertical ? compact ? 72 : 86 : undefined,
    ...(dense ? { paddingTop: 8, paddingBottom: 7 } : {}),
  }]}>
    {vertical && <View style={{ marginBottom: dense ? 4 : compact ? 14 : 30 }}><Mark theme={theme} /></View>}
    <View style={{ flex: 1, alignSelf: 'stretch', flexDirection: vertical ? 'column' : 'row', alignItems: vertical ? 'center' : 'stretch', gap: vertical ? compact ? 2 : 8 : 0 }}>
      {pages.map(({ name, icon: Icon }) => {
        const selected = page === name;
        const disabled = locked && name === 'Settings';
        return <Pressable key={name} accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected, disabled }}
          disabled={disabled} onPress={() => select(name)} style={({ pressed }) => ({
            flex: vertical ? undefined : 1, width: vertical ? '88%' : undefined, alignItems: 'center', justifyContent: 'center',
            minHeight: compact ? 44 : 55, gap: compact ? 2 : 4, borderRadius: 13, marginTop: vertical && name === 'Settings' ? 'auto' : undefined,
            opacity: disabled ? 0.4 : pressed ? 0.67 : 1,
          })}>
          <View style={{ backgroundColor: selected ? theme.tint : 'transparent', borderRadius: 11, minWidth: vertical ? 48 : 36,
            height: compact ? 29 : 37, alignItems: 'center', justifyContent: 'center' }}>
            <Icon color={selected ? theme.accent : theme.muted} size={compact ? 18 : 21} strokeWidth={1.8} />
          </View>
          <Text numberOfLines={1} style={{ color: selected ? theme.accent : theme.muted, fontWeight: selected ? '700' : '500', fontSize: compact ? 9 : 10 }}>{name}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}

function Apex() {
  const { width, height } = useWindowDimensions();
  const systemTheme = useColorScheme();
  const { settings, set } = usePreferences();
  const [hydrated, setHydrated] = useState(false);
  const [page, setPage] = useState<Page>('Dashboard');
  const [searching, setSearching] = useState(false);
  const [assign, setAssign] = useState<'home' | 'work' | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [showPhone, setShowPhone] = useState(false);
  const [phone, setPhone] = useState('');
  const [notice, setNotice] = useState('');
  const [locationRetry, setLocationRetry] = useState(0);
  const [guidanceAccuracy, setGuidanceAccuracy] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const theme = makeTheme(settings.theme === 'system' ? (systemTheme === 'light' ? 'light' : 'dark') : settings.theme, settings.accent);
  const demo = settings.mode === 'demo';
  const landscape = width >= 660 && width > height || width >= 1050;
  const desktop = width >= 1050;
  const compact = !desktop || height < 780;
  const dense = landscape && height < 470;
  const horizontalPadding = desktop ? 25 : 13;
  const { fix, heading, status } = useDevice(hydrated && !demo, locationRetry, guidanceAccuracy);
  const battery = useDeviceBattery();
  const drive = useDrive(settings, fix);
  const forecast = useForecast(demo, fix);
  const alerts = useWeatherAlerts(hydrated && !demo && page === 'Weather', fix);
  const player = useSamplePlayer(demo);
  const rawSpeed = fix && trustworthy(fix) && (fix.speed ?? -1) >= 0 ? fix.speed : null;
  const speed = demo ? 21.46 : rawSpeed;
  const bearing = demo ? 45 : (fix?.heading != null && fix.heading >= 0 ? fix.heading : heading);
  const locked = drive.active || (!demo && (rawSpeed ?? 0) > 2.2);
  const date = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  const time = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const right = settings.widgets.speed || settings.widgets.music || settings.widgets.weather;
  const rightWidth = desktop ? (settings.layout === 'map' ? 318 : 380) : width >= 800 ? 250 : 212;
  const mapHeight = landscape ? (desktop ? Math.max(466, Math.min(720, height - (settings.widgets.shortcuts ? 226 : 122))) : Math.max(285, height - 83)) : Math.max(330, Math.min(465, height * 0.49));
  const widgetTheme = { theme, units: settings.units };
  const changeMode = (mode: Preferences['mode']) => {
    setPage('Dashboard');
    setSearching(false);
    setAssign(null);
    set({ mode });
  };

  useEffect(() => {
    let mounted = true;
    void loadSettings().then((value) => {
      if (mounted) set(value);
    }).catch((error: unknown) => console.warn('Could not load local preferences', error instanceof Error ? error.message : 'storage unavailable')).finally(() => {
      if (mounted) setHydrated(true);
    });
    return () => { mounted = false; };
  }, [set]);
  useEffect(() => {
    if (!hydrated) return;
    void saveSettings(settings).catch((error: unknown) => console.warn('Could not persist local preferences', error instanceof Error ? error.message : 'storage unavailable'));
  }, [settings, hydrated]);
  useEffect(() => {
    const clock = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(clock);
  }, []);
  useEffect(() => {
    setGuidanceAccuracy(drive.active);
    if (!drive.active && !locked) return;
    setSearching(false);
    setAssign(null);
    setShowPhone(false);
    setPage((current) => current === 'Settings' ? 'Dashboard' : current);
  }, [drive.active, locked]);
  useEffect(() => {
    if (!hydrated || Platform.OS === 'web') return;
    const lock = settings.orientation === 'portrait' ? Orientation.OrientationLock.PORTRAIT_UP :
      settings.orientation === 'landscape' ? Orientation.OrientationLock.LANDSCAPE : Orientation.OrientationLock.DEFAULT;
    void Orientation.lockAsync(lock).catch(() => setNotice('Orientation locking is unavailable on this device.'));
  }, [settings.orientation, hydrated]);
  useEffect(() => {
    if (!hydrated || !settings.awake || Platform.OS === 'web') return;
    let released = false;
    void activateKeepAwakeAsync(awakeTag).then(() => { if (released) void deactivateKeepAwake(awakeTag); }).catch(() => undefined);
    return () => {
      released = true;
      void deactivateKeepAwake(awakeTag).catch(() => undefined);
    };
  }, [settings.awake, hydrated]);
  useEffect(() => {
    if (!notice) return;
    const clear = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(clear);
  }, [notice]);

  function select(next: Page) {
    if (locked && next === 'Settings') return;
    setPage(next);
    setSearching(false);
    setAssign(null);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function showSearch(kind: 'home' | 'work' | null = null) {
    if (locked) {
      setNotice('Park to enter or edit a destination.');
      return;
    }
    setPage('Map');
    setSearching(true);
    setAssign(kind);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function choose(place: Place, confirmation = true) {
    if (locked) return;
    if (assign) set({ [assign]: place });
    if (!demo) set({ recent: [place, ...settings.recent.filter((item) => item.id !== place.id)].slice(0, 8) });
    setAssign(null);
    setSearching(confirmation && !demo);
    setPage('Map');
    void drive.select(place);
  }

  function launch() {
    void mediaService.launch(settings.provider).catch(() => setNotice(`${settings.provider} could not open on this device.`));
  }

  function shortcut(item: Shortcut) {
    switch (item) {
      case 'Phone':
        if (locked) setNotice('Park to open the dialer.');
        else if (Platform.OS === 'web') setNotice('The phone shortcut is available in the mobile app.');
        else setShowPhone(true);
        return;
      case 'Music':
        select('Media');
        return;
      case 'Settings':
        select('Settings');
        return;
      default: {
        const kind = item === 'Home' ? 'home' : 'work';
        const place = demo ? demoPlaces[kind === 'home' ? 1 : 2] : settings[kind];
        if (locked) setNotice('Park to change your destination.');
        else if (place) choose(place, false);
        else showSearch(kind);
      }
    }
  }

  function retryGps() {
    if (status === 'denied' && Platform.OS !== 'web') void Linking.openSettings().catch(() => undefined);
    setLocationRetry((value) => value + 1);
  }

  function callPhone() {
    const number = phone.replace(/[^+0-9]/g, '');
    if (!number) return;
    setShowPhone(false);
    void Linking.openURL(`tel:${number}`).catch(() => setNotice('This device could not open its dialer.'));
  }

  const map = <MapCard theme={theme} settings={settings} set={set} height={page === 'Map' && landscape ? mapHeight + 65 : mapHeight}
    fix={fix} heading={bearing} gps={status} drive={drive} onSearch={() => showSearch()} onRetry={retryGps} searching={searching && !drive.destination} now={now} />;

  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.page }}>
    <StatusBar barStyle={theme.colorMode === 'dark' ? 'light-content' : 'dark-content'} />
    <View style={{ flex: 1, flexDirection: landscape ? 'row' : 'column' }}>
      {landscape && <NavigationBar theme={theme} page={page} select={select} vertical compact={compact} dense={dense} locked={locked} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={[styles.header, { paddingHorizontal: horizontalPadding, minHeight: desktop ? 92 : 68, gap: desktop ? 16 : 7 }]}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text accessibilityRole="header" numberOfLines={1} style={{ color: theme.text, fontSize: desktop ? 32 : 24, fontWeight: '700', letterSpacing: desktop ? -1.2 : -0.8 }}>{titles[page]}</Text>
            <Text numberOfLines={1} style={{ color: theme.muted, marginTop: desktop ? 5 : 2, fontSize: desktop ? 13 : 11 }}>{page === 'Dashboard' ? date : 'Apex Drive'}</Text>
          </View>
          {drive.active ? <Pill theme={theme} label="DRIVING MODE" color={theme.accent} /> :
            !locked && <Choice theme={theme} value={settings.mode} change={changeMode} options={[{ value: 'demo', label: 'Demo' }, { value: 'live', label: 'Live' }]} />}
          <View style={{ alignItems: 'flex-end', gap: 3, marginLeft: desktop ? 7 : 0 }}>
            <Text style={[common.digits, { color: theme.text, fontWeight: '700', fontSize: desktop ? 19 : 14, letterSpacing: -0.3 }]}>{time}</Text>
            {battery !== null && <View style={[common.row, { gap: 4 }]}>
              <BatteryMedium size={desktop ? 15 : 12} color={theme.muted} />
              <Text style={{ color: theme.muted, fontSize: desktop ? 11 : 9 }}>{battery}%</Text>
            </View>}
          </View>
        </View>
        {!!notice && <View style={{ paddingHorizontal: horizontalPadding, paddingBottom: 8 }}><Text accessibilityLiveRegion="polite" style={{ color: theme.accent, fontSize: 13 }}>{notice}</Text></View>}
        <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: horizontalPadding, paddingBottom: 18 }}
          keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={!landscape}>
          {page === 'Dashboard' && <View style={{ flexDirection: landscape && right ? 'row' : 'column', gap: desktop ? 15 : 11, alignItems: 'flex-start' }}>
            <View style={{ flex: landscape && right ? 1 : undefined, width: landscape && right ? undefined : '100%', minWidth: 0, gap: desktop ? 14 : 10 }}>
              {map}
              {settings.widgets.shortcuts && (landscape || !right) && <Shortcuts theme={theme} entries={settings.shortcuts} select={shortcut} compact={compact} />}
            </View>
            {right && <View style={{ width: landscape ? rightWidth : '100%', gap: desktop ? 13 : 10 }}>
              {settings.widgets.speed && (landscape || !settings.widgets.music) && <SpeedCard {...widgetTheme} demo={demo} speed={speed} heading={bearing} onOpen={() => select('Trips')} compact={compact} dense={dense} />}
              {settings.widgets.music && <MediaCard theme={theme} demo={demo} provider={settings.provider} player={player} onOpen={() => select('Media')} launch={launch} dense={dense} />}
              {settings.widgets.shortcuts && !landscape && <Shortcuts theme={theme} entries={settings.shortcuts} select={shortcut} compact />}
              {settings.widgets.speed && !landscape && settings.widgets.music && <SpeedCard {...widgetTheme} demo={demo} speed={speed} heading={bearing} onOpen={() => select('Trips')} compact />}
              {settings.widgets.weather && <WeatherCard {...widgetTheme} demo={demo} weather={forecast.weather} status={forecast.status} onOpen={() => select('Weather')} />}
              {desktop && settings.widgets.speed && <TripSummary {...widgetTheme} demo={demo} trip={drive.trip} onOpen={() => select('Trips')} />}
            </View>}
          </View>}
          {page === 'Map' && <View style={{ flexDirection: landscape && searching ? 'row' : 'column', gap: 12, alignItems: 'flex-start' }}>
            {searching && !locked && <View style={{ width: landscape ? rightWidth : '100%' }}>
              <Destinations theme={theme} settings={settings} set={set} choose={choose} focused={drive.destination} assign={assign}
                close={() => { setSearching(false); setAssign(null); }} />
            </View>}
            <View style={{ flex: landscape && searching ? 1 : undefined, width: landscape && searching ? undefined : '100%', minWidth: 0, gap: 10 }}>
              {map}
              {!searching && !locked && <Action theme={theme} label="Search destinations" icon={Navigation2} onPress={() => showSearch()} />}
            </View>
          </View>}
          {page === 'Media' && <View style={{ maxWidth: 560, gap: 12 }}>
            <MediaCard theme={theme} demo={demo} provider={settings.provider} player={player} onOpen={() => undefined} launch={launch} detailed />
            {demo && <Action theme={theme} label={`Open ${settings.provider}`} icon={Music2} onPress={launch} />}
          </View>}
          {page === 'Trips' && <TripPage theme={theme} settings={settings} trip={drive.trip} fix={fix} heading={bearing} reset={drive.resetTrip} locked={locked} />}
          {page === 'Weather' && <ForecastPage theme={theme} settings={settings} weather={forecast.weather} status={forecast.status} alerts={alerts}
            refresh={() => { forecast.refresh(); alerts.refresh(); }} />}
          {page === 'Settings' && !locked && <SettingsPage theme={theme} settings={settings} set={set} wide={landscape} />}
        </ScrollView>
      </View>
      {!landscape && <NavigationBar theme={theme} page={page} select={select} vertical={false} compact locked={locked} />}
    </View>

    <Modal animationType="fade" transparent visible={showPhone} onRequestClose={() => setShowPhone(false)}>
      <View style={styles.modal}>
        <Panel theme={theme} style={{ padding: 16, gap: 13, width: '100%', maxWidth: 380 }}>
          <View style={[common.row, { justifyContent: 'space-between' }]}>
            <Text style={{ color: theme.text, fontSize: 19, fontWeight: '700' }}>Phone</Text>
            <IconButton theme={theme} bare label="Close phone shortcut" icon={X} onPress={() => setShowPhone(false)} />
          </View>
          <TextInput keyboardType="phone-pad" autoFocus accessibilityLabel="Phone number" placeholder="Phone number" placeholderTextColor={theme.muted} value={phone} onChangeText={setPhone}
            style={{ minHeight: 49, backgroundColor: theme.inset, borderRadius: 12, paddingHorizontal: 11, color: theme.text }} />
          <Action theme={theme} label="Open dialer" icon={Phone} primary disabled={!/[0-9]/.test(phone)} onPress={callPhone} />
        </Panel>
      </View>
    </Modal>
  </SafeAreaView>;
}

export default function App() {
  return <SafeAreaProvider><Apex /></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  rail: { borderRightWidth: 1, paddingTop: 22, paddingBottom: 16, alignItems: 'center' },
  bottomNav: { borderTopWidth: 1, flexDirection: 'row', minHeight: 55, paddingVertical: 3, paddingHorizontal: 3 },
  modal: { flex: 1, minWidth: 0, backgroundColor: '#0d0b15aa', alignItems: 'center', justifyContent: 'center', padding: 18 },
});
