import { create } from 'zustand';
import type { Place, Units } from './domain';

export type Widget = 'speed' | 'music' | 'weather' | 'shortcuts';
export type Shortcut = 'Home' | 'Work' | 'Phone' | 'Music' | 'Settings';
export type Preferences = {
  mode: 'demo' | 'live';
  theme: 'dark' | 'light' | 'system';
  accent: number;
  units: Units;
  widgets: Record<Widget, boolean>;
  shortcuts: Shortcut[];
  layout: 'map' | 'balanced';
  provider: 'Spotify' | 'Apple Music' | 'YouTube Music';
  orientation: 'auto' | 'portrait' | 'landscape';
  mapStyle: 'auto' | 'dark' | 'light';
  perspective: boolean;
  headingUp: boolean;
  voice: boolean;
  voiceLanguage: string;
  awake: boolean;
  saved: Place[];
  recent: Place[];
  home: Place | null;
  work: Place | null;
};

export const defaults: Preferences = {
  mode: 'demo', theme: 'dark', accent: 0, units: 'imperial',
  widgets: { speed: true, music: true, weather: true, shortcuts: true },
  shortcuts: ['Home', 'Work', 'Phone', 'Music'],
  layout: 'map', provider: 'Spotify', orientation: 'auto', mapStyle: 'auto',
  perspective: false, headingUp: false, voice: true, voiceLanguage: 'en-US', awake: true,
  saved: [], recent: [], home: null, work: null,
};

export const usePreferences = create<{ settings: Preferences; set: (values: Partial<Preferences>) => void }>((set) => ({
  settings: defaults,
  set: (values) => set((state) => ({
    settings: { ...state.settings, ...values, widgets: { ...state.settings.widgets, ...values.widgets } },
  })),
}));
