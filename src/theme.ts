import { StyleSheet, type TextStyle } from 'react-native';

export const dark = {
  page: '#111116', rail: '#14141a', panel: '#1b1b23', inset: '#23232d', border: '#2b2b37',
  text: '#f5f3fa', muted: '#a4a2b5', subtle: '#85839a', map: '#202230',
};
export const light: typeof dark = {
  page: '#f1f0f7', rail: '#fcfbff', panel: '#ffffff', inset: '#efedf7', border: '#dedbe9',
  text: '#211e32', muted: '#59556d', subtle: '#625e76', map: '#dad8e6',
};

export type Theme = typeof dark & { accent: string; colorMode: 'dark' | 'light'; tint: string };
export const accents = [
  { name: 'Iris', dark: '#b39aff', light: '#6445ca' },
  { name: 'Mint', dark: '#85e2bc', light: '#087958' },
  { name: 'Sky', dark: '#89c9ff', light: '#0868ac' },
  { name: 'Coral', dark: '#ffa791', light: '#a13e28' },
];

export function makeTheme(colorMode: Theme['colorMode'], accentIndex: number): Theme {
  const accent = (accents[accentIndex] ?? accents[0])[colorMode];
  return { ...(colorMode === 'dark' ? dark : light), accent, colorMode, tint: accent + '20' };
}

export const common = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1.65 },
  digits: { fontVariant: ['tabular-nums'] } as TextStyle,
});
