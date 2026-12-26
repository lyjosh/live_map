import type { Preferences } from '../store';

const key = 'apex.preferences.v1';
export async function loadSettings(): Promise<Partial<Preferences>> {
  const value = globalThis.localStorage?.getItem(key);
  return value ? JSON.parse(value) : {};
}
export async function saveSettings(settings: Preferences) {
  globalThis.localStorage?.setItem(key, JSON.stringify(settings));
}
