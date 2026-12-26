import Storage from 'expo-sqlite/kv-store';
import type { Preferences } from '../store';

const key = 'apex.preferences.v1';
export async function loadSettings(): Promise<Partial<Preferences>> {
  const value = await Storage.getItem(key);
  return value ? JSON.parse(value) : {};
}
export async function saveSettings(settings: Preferences) {
  await Storage.setItem(key, JSON.stringify(settings));
}
