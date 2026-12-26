import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ArrowUpRight, BriefcaseBusiness, Cloud, CloudFog, CloudRain, CloudSnow, CloudSun, Compass, Gauge,
  House, Music2, Pause, Phone, Play, Route, Settings2, SkipBack, SkipForward, Sun,
} from 'lucide-react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { compass, durationText, formatDistance, speedValue, type Trip, type Units } from '../domain';
import { temperatureText, weatherLabel, type Weather } from '../services/weather';
import type { Preferences, Shortcut } from '../store';
import { common, type Theme } from '../theme';
import { Action, Caption, IconButton, Panel, Pill } from './ui';

const cover = require('../../assets/twilight.jpg');
const demoTracks = [
  { title: 'After Hours', artist: 'Violet Signal', duration: 224 },
  { title: 'Pacific Static', artist: 'Violet Signal', duration: 236 },
  { title: 'City Lights', artist: 'Violet Signal', duration: 192 },
];

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function useSamplePlayer(demo: boolean) {
  const [index, setIndex] = useState(0);
  const [seconds, setSeconds] = useState(84);
  const [playing, setPlaying] = useState(false);
  const track = demoTracks[index];
  function skip(amount: number) {
    setIndex((current) => (current + amount + demoTracks.length) % demoTracks.length);
    setSeconds(0);
  }
  useEffect(() => {
    if (!demo) setPlaying(false);
    if (!demo || !playing) return;
    const timer = setInterval(() => setSeconds((current) => current + 1), 1000);
    return () => clearInterval(timer);
  }, [demo, playing]);
  useEffect(() => { if (seconds >= track.duration) skip(1); }, [seconds, track]);
  return { track, seconds, playing, skip, toggle: () => setPlaying((current) => !current) };
}

function pointOnGauge(angle: number, radius: number) {
  const radians = angle * Math.PI / 180;
  return { x: 118 + Math.cos(radians) * radius, y: 100 + Math.sin(radians) * radius };
}

function arc(end: number, radius: number) {
  const start = pointOnGauge(154, radius);
  const finish = pointOnGauge(end, radius);
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${end - 154 > 180 ? 1 : 0} 1 ${finish.x} ${finish.y}`;
}

export function SpeedCard({ theme, speed, units, heading, demo, onOpen, compact, dense = false }: {
  theme: Theme; speed: number | null; units: Units; heading: number | null; demo: boolean; onOpen: () => void; compact: boolean; dense?: boolean;
}) {
  const fraction = Math.min(1, Math.max(0, (speed ?? 0) / 44.7));
  const end = 154 + fraction * 232;
  const marker = pointOnGauge(end, 77);
  const limit = units === 'metric' ? '89' : '55';
  return <Panel theme={theme} style={[styles.card, dense && { padding: 10 }, { paddingBottom: dense ? 8 : 13 }]}>
    <View style={styles.cardHeading}>
      <View style={styles.headerLabel}><Gauge size={17} color={theme.accent} /><Caption theme={theme}>DRIVING</Caption></View>
      <Pill theme={theme} label={demo ? 'GPS DEMO' : 'GPS'} color={theme.accent} />
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={`Driving details, speed ${speedValue(speed, units)} ${units === 'metric' ? 'kilometers per hour' : 'miles per hour'}`} onPress={onOpen}
      style={{ height: dense ? 108 : compact ? 135 : 168, alignItems: 'center', justifyContent: 'center', marginTop: 3 }}>
      <View style={{ position: 'absolute', width: dense ? 158 : compact ? 200 : 236, height: dense ? 108 : compact ? 135 : 164 }}>
        <Svg viewBox="0 0 236 164" width="100%" height="100%">
          <Defs><LinearGradient id="speed-arc" x1="0%" y1="55%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={theme.accent} stopOpacity={0.32} />
            <Stop offset="80%" stopColor={theme.accent} />
          </LinearGradient></Defs>
          <Path d={arc(386, 77)} stroke={theme.inset} strokeWidth={8} strokeLinecap="round" fill="none" />
          {fraction > 0 && <G>
            <Path d={arc(end, 77)} stroke={theme.accent} opacity={0.12} strokeWidth={19} strokeLinecap="round" fill="none" />
            <Path d={arc(end, 77)} stroke="url(#speed-arc)" strokeWidth={8} strokeLinecap="round" fill="none" />
            <Circle cx={marker.x} cy={marker.y} r={4.7} fill={theme.text} />
          </G>}
          {Array.from({ length: 25 }, (_, index) => {
            const angle = 154 + index * (232 / 24);
            const start = pointOnGauge(angle, index % 6 === 0 ? 59 : 64);
            const finish = pointOnGauge(angle, 67);
            return <Line key={index} x1={start.x} y1={start.y} x2={finish.x} y2={finish.y}
              stroke={angle < end ? theme.accent : theme.subtle} strokeOpacity={index % 6 === 0 ? 0.8 : 0.4} strokeWidth={index % 6 === 0 ? 1.5 : 1} />;
          })}
        </Svg>
      </View>
      <View style={{ alignItems: 'center', marginTop: compact ? 14 : 18 }}>
        <Text style={[common.digits, { color: theme.text, fontSize: dense ? 38 : compact ? 49 : 58, fontWeight: '700', lineHeight: dense ? 40 : compact ? 52 : 60, letterSpacing: -3 }]}>{speedValue(speed, units)}</Text>
        <Text style={{ color: theme.muted, fontSize: 11, fontWeight: '700', letterSpacing: 2.2 }}>{units === 'metric' ? 'KM/H' : 'MPH'}</Text>
      </View>
      <Text style={{ position: 'absolute', bottom: compact ? 11 : 15, left: '18%', fontSize: 10, color: theme.subtle }}>0</Text>
      <Text style={{ position: 'absolute', bottom: compact ? 11 : 15, right: '16%', fontSize: 10, color: theme.subtle }}>{units === 'metric' ? 160 : 100}</Text>
    </Pressable>
    <View style={[styles.speedFooter, { borderTopColor: theme.border }]}>
      <View style={styles.headerLabel}>
        <View style={[styles.limit, { borderColor: demo ? '#e67589' : theme.subtle }]}><Text style={{ fontSize: 11, fontWeight: '800', color: theme.text }}>{demo ? limit : '–'}</Text></View>
        <Text style={{ color: theme.muted, fontSize: 11, fontWeight: '600' }}>SPEED LIMIT</Text>
      </View>
      <View style={styles.headerLabel}><Compass size={15} color={theme.accent} /><Text style={{ color: theme.text, fontSize: 12, fontWeight: '700' }}>{compass(heading)}</Text></View>
    </View>
  </Panel>;
}

export function MediaCard({ theme, demo, provider, player, onOpen, launch, detailed = false, dense = false }: {
  theme: Theme; demo: boolean; provider: Preferences['provider']; player: ReturnType<typeof useSamplePlayer>;
  onOpen: () => void; launch: () => void; detailed?: boolean; dense?: boolean;
}) {
  const track = player.track;
  return <Panel theme={theme} style={[styles.card, dense && { padding: 11 }]}>
    <View style={styles.cardHeading}>
      <View style={styles.headerLabel}><Music2 size={17} color={theme.accent} /><Caption theme={theme}>{demo ? 'NOW PLAYING' : 'MEDIA'}</Caption></View>
      {!detailed && <IconButton theme={theme} bare label="Open media" icon={ArrowUpRight} onPress={onOpen} style={{ width: 44, height: 44, marginVertical: -12, marginRight: -12 }} size={16} />}
    </View>
    {demo ? <>
      <View style={[styles.track, { marginTop: dense ? 8 : 14 }]}>
        <Image source={cover} accessibilityLabel="Artwork for the demo track" style={{ width: dense ? 40 : 56, height: dense ? 40 : 56, borderRadius: 11 }} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ color: theme.text, fontSize: 18, fontWeight: '700', letterSpacing: -0.3 }}>{track.title}</Text>
          <Text numberOfLines={1} style={{ color: theme.muted, fontSize: 12, marginTop: 4 }}>{track.artist} · Demo preview</Text>
        </View>
      </View>
      <View style={{ marginTop: dense ? 7 : 13, gap: 6 }}>
        <View style={{ height: 4, backgroundColor: theme.inset, borderRadius: 8 }}>
          <View style={{ width: `${Math.min(100, player.seconds / track.duration * 100)}%`, height: 4, backgroundColor: theme.accent, borderRadius: 8 }} />
        </View>
        {!dense && <View style={styles.cardHeading}>
          <Text style={[common.digits, { color: theme.muted, fontSize: 10 }]}>{clock(player.seconds)}</Text>
          <Text style={[common.digits, { color: theme.muted, fontSize: 10 }]}>{clock(track.duration)}</Text>
        </View>}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 11, marginTop: 3 }}>
        <IconButton theme={theme} bare icon={SkipBack} label="Previous sample track" onPress={() => player.skip(-1)} size={19} />
        <Pressable accessibilityRole="button" accessibilityLabel={player.playing ? 'Pause silent demo playback' : 'Play silent demo preview'} onPress={player.toggle}
          style={({ pressed }) => ({ opacity: pressed ? 0.72 : 1, borderRadius: 24, width: 46, height: 46, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' })}>
          {player.playing ? <Pause size={19} color={theme.colorMode === 'dark' ? '#211635' : '#fff'} fill={theme.colorMode === 'dark' ? '#211635' : '#fff'} /> :
            <Play size={18} color={theme.colorMode === 'dark' ? '#211635' : '#fff'} fill={theme.colorMode === 'dark' ? '#211635' : '#fff'} style={{ marginLeft: 2 }} />}
        </Pressable>
        <IconButton theme={theme} bare icon={SkipForward} label="Next sample track" onPress={() => player.skip(1)} size={19} />
      </View>
      {detailed && <Text style={{ color: theme.muted, marginTop: 12 }}>Demo controls simulate playback silently.</Text>}
    </> : <View style={{ gap: 11, marginTop: 15 }}>
      <Text style={{ color: theme.text, fontSize: 17, fontWeight: '700' }}>{provider}</Text>
      <Text style={{ color: theme.muted, fontSize: 13, lineHeight: 19 }}>Playback is managed by your music app.</Text>
      <Action theme={theme} label={`Open ${provider}`} icon={ArrowUpRight} onPress={launch} />
    </View>}
  </Panel>;
}

export function WeatherGlyph({ code, theme, size = 29 }: { code: number; theme: Theme; size?: number }) {
  const Icon = code === 0 ? Sun : code < 3 ? CloudSun : code === 3 ? Cloud : code < 50 ? CloudFog : code < 71 ? CloudRain : code < 80 ? CloudSnow : CloudRain;
  return <Icon size={size} color={theme.accent} strokeWidth={1.7} />;
}

export function WeatherCard({ theme, weather, units, status, demo, onOpen }: {
  theme: Theme; weather: Weather | null; units: Units; status: string; demo: boolean; onOpen: () => void;
}) {
  return <Panel theme={theme} style={styles.card}>
    <View style={styles.cardHeading}>
      <View style={styles.headerLabel}><CloudSun size={17} color={theme.accent} /><Caption theme={theme}>WEATHER</Caption></View>
      <IconButton theme={theme} bare label="Open weather forecast" icon={ArrowUpRight} onPress={onOpen} style={{ width: 44, height: 44, marginVertical: -12, marginRight: -12 }} size={16} />
    </View>
    <View style={[styles.track, { marginTop: 13 }]}>
      <View style={{ height: 48, width: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.tint }}>
        <WeatherGlyph theme={theme} code={weather?.code ?? 2} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.text, fontSize: 14, fontWeight: '700' }}>{weather ? weatherLabel(weather.code) : status === 'loading' ? 'Updating weather…' : 'Weather unavailable'}</Text>
        <Text style={{ color: theme.muted, fontSize: 11, marginTop: 3 }}>{demo ? 'San Francisco, CA' : status === 'error' && weather ? 'Last forecast' : 'Current location'}</Text>
      </View>
      <Text style={[common.digits, { color: theme.text, fontSize: 35, fontWeight: '700', letterSpacing: -1.8 }]}>{weather ? temperatureText(weather.temperature, units) : '–'}</Text>
    </View>
  </Panel>;
}

export const shortcutIcons = { Home: House, Work: BriefcaseBusiness, Phone, Music: Music2, Settings: Settings2 };

export function Shortcuts({ theme, entries, select, compact }: {
  theme: Theme; entries: Shortcut[]; select: (shortcut: Shortcut) => void; compact: boolean;
}) {
  if (!entries.length) return null;
  return <Panel theme={theme} style={{ padding: compact ? 12 : 15, gap: 9 }}>
    <Caption theme={theme}>QUICK SHORTCUTS</Caption>
    <View style={{ flexDirection: 'row', gap: compact ? 6 : 8, flexWrap: 'wrap' }}>
      {entries.map((item) => {
        const Icon = shortcutIcons[item];
        return <Pressable key={item} accessibilityRole="button" onPress={() => select(item)} style={({ pressed }) => ({
          minHeight: 44, flexGrow: 1, minWidth: compact ? 65 : 85, backgroundColor: theme.inset, opacity: pressed ? 0.7 : 1, borderRadius: 10,
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 8,
        })}>
          <Icon size={16} color={theme.accent} strokeWidth={1.7} /><Text style={{ color: theme.text, fontSize: 12, fontWeight: '600' }}>{item}</Text>
        </Pressable>;
      })}
    </View>
  </Panel>;
}

export function TripSummary({ theme, units, demo, trip, onOpen }: {
  theme: Theme; units: Units; demo: boolean; trip: Trip; onOpen: () => void;
}) {
  const distance = demo ? 21320 : trip.distance;
  const elapsed = demo ? 1530 : trip.elapsed;
  return <Panel theme={theme} style={styles.card}>
    <View style={styles.cardHeading}>
      <View style={styles.headerLabel}><Route size={17} color={theme.accent} /><Caption theme={theme}>CURRENT TRIP</Caption></View>
      <IconButton theme={theme} bare label="Open trip computer" icon={ArrowUpRight} onPress={onOpen} size={16} style={{ marginVertical: -12, marginRight: -12 }} />
    </View>
    <View style={{ marginTop: 13, flexDirection: 'row', gap: 12 }}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[common.digits, { color: theme.text, fontSize: 20, fontWeight: '700' }]}>{formatDistance(distance, units)}</Text>
        <Text style={{ color: theme.muted, fontSize: 10, fontWeight: '700', letterSpacing: 0.7 }}>DISTANCE</Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[common.digits, { color: theme.text, fontSize: 20, fontWeight: '700' }]}>{elapsed ? durationText(elapsed) : '0 min'}</Text>
        <Text style={{ color: theme.muted, fontSize: 10, fontWeight: '700', letterSpacing: 0.7 }}>DURATION</Text>
      </View>
    </View>
  </Panel>;
}
const styles = StyleSheet.create({
  card: { padding: 17 },
  cardHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  headerLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  track: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  speedFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, paddingTop: 10, paddingHorizontal: 2 },
  limit: { width: 25, height: 25, borderWidth: 1.5, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
