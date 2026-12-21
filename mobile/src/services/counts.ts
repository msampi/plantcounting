import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CountRecord } from '../types/app';

const COUNTS_KEY = '@plantcensus/counts_v1';

export async function loadCountHistory(): Promise<CountRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(COUNTS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as CountRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveCountRecord(record: CountRecord): Promise<CountRecord[]> {
  const current = await loadCountHistory();
  const next = [record, ...current.filter((item) => item.id !== record.id)];
  await AsyncStorage.setItem(COUNTS_KEY, JSON.stringify(next));
  return next;
}
