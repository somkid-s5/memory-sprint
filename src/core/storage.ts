import type { ItemCategory } from '../data/items';

export type RecallMode = 'both' | 'type' | 'draw';

export interface GameSettings {
  itemCount: number;
  memorizeSeconds: number;
  recallSeconds: number;
  category: ItemCategory;
  preferredMode: RecallMode;
  soundEnabled: boolean;
}

export interface RoundRecord {
  id: string;
  playedAt: string;
  score: number;
  total: number;
  percent: number;
  memorizeSeconds: number;
  recallSeconds: number;
  category: ItemCategory;
  typedCount: number;
  strokeCount: number;
}

export interface StatsSummary {
  gamesPlayed: number;
  bestScore: number;
  bestTotal: number;
  bestPercent: number;
  averagePercent: number;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const SETTINGS_KEY = 'jamgeng_v1_settings';
const HISTORY_KEY = 'jamgeng_v1_history';
const DECK_KEY = 'jamgeng_v1_deck';
const MAX_HISTORY_RECORDS = 30;

export const DEFAULT_SETTINGS: GameSettings = {
  itemCount: 20,
  memorizeSeconds: 20,
  recallSeconds: 20,
  category: 'all',
  preferredMode: 'both',
  soundEnabled: true,
};

function resolveStorage(customStorage?: StorageLike): StorageLike | null {
  if (customStorage) return customStorage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadSettings(customStorage?: StorageLike): GameSettings {
  const storage = resolveStorage(customStorage);
  if (!storage) return { ...DEFAULT_SETTINGS };

  try {
    const raw = storage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      itemCount: Number.isFinite(parsed.itemCount) ? Number(parsed.itemCount) : DEFAULT_SETTINGS.itemCount,
      memorizeSeconds: Number.isFinite(parsed.memorizeSeconds)
        ? Number(parsed.memorizeSeconds)
        : DEFAULT_SETTINGS.memorizeSeconds,
      recallSeconds: Number.isFinite(parsed.recallSeconds)
        ? Number(parsed.recallSeconds)
        : DEFAULT_SETTINGS.recallSeconds,
      category: parsed.category ?? DEFAULT_SETTINGS.category,
      preferredMode: parsed.preferredMode ?? DEFAULT_SETTINGS.preferredMode,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings, customStorage?: StorageLike): void {
  const storage = resolveStorage(customStorage);
  if (!storage) return;
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ข้ามหากพื้นที่เก็บข้อมูลเต็มหรือถูกจำกัด
  }
}

export function loadHistory(customStorage?: StorageLike): RoundRecord[] {
  const storage = resolveStorage(customStorage);
  if (!storage) return [];

  try {
    const raw = storage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RoundRecord[]) : [];
  } catch {
    return [];
  }
}

function writeHistory(records: readonly RoundRecord[], storage: StorageLike | null): void {
  if (!storage) return;
  try {
    storage.setItem(HISTORY_KEY, JSON.stringify(records.slice(0, MAX_HISTORY_RECORDS)));
  } catch {
    // ข้ามหากพื้นที่เก็บข้อมูลเต็ม
  }
}

export function recordRound(round: RoundRecord, customStorage?: StorageLike): RoundRecord[] {
  const storage = resolveStorage(customStorage);
  const current = loadHistory(storage ?? undefined);
  const next = [round, ...current].slice(0, MAX_HISTORY_RECORDS);
  writeHistory(next, storage);
  return next;
}

export function updateRoundScore(
  roundId: string,
  score: number,
  total: number,
  customStorage?: StorageLike
): RoundRecord[] {
  const storage = resolveStorage(customStorage);
  const current = loadHistory(storage ?? undefined);
  const percent = total > 0 ? Math.round((score / total) * 100) : 0;
  const next = current.map((item) =>
    item.id === roundId ? { ...item, score, total, percent } : item
  );
  writeHistory(next, storage);
  return next;
}

export function clearHistory(customStorage?: StorageLike): void {
  const storage = resolveStorage(customStorage);
  if (!storage) return;
  try {
    storage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}

export function getStatsSummary(history: readonly RoundRecord[]): StatsSummary {
  if (history.length === 0) {
    return {
      gamesPlayed: 0,
      bestScore: 0,
      bestTotal: 20,
      bestPercent: 0,
      averagePercent: 0,
    };
  }

  let best = history[0];
  let sumPercent = 0;

  for (const record of history) {
    sumPercent += record.percent;
    if (
      record.percent > best.percent ||
      (record.percent === best.percent && record.score > best.score)
    ) {
      best = record;
    }
  }

  return {
    gamesPlayed: history.length,
    bestScore: best.score,
    bestTotal: best.total,
    bestPercent: best.percent,
    averagePercent: Math.round(sumPercent / history.length),
  };
}

type DeckMap = Partial<Record<ItemCategory, number[]>>;

function loadDeckMap(storage: StorageLike | null): DeckMap {
  if (!storage) return {};
  try {
    const raw = storage.getItem(DECK_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as DeckMap) : {};
  } catch {
    return {};
  }
}

export function loadUsedDeck(category: ItemCategory, customStorage?: StorageLike): number[] {
  const storage = resolveStorage(customStorage);
  const map = loadDeckMap(storage);
  const arr = map[category];
  return Array.isArray(arr) ? arr.filter((n) => typeof n === 'number') : [];
}

export function saveUsedDeck(
  category: ItemCategory,
  usedIds: readonly number[],
  customStorage?: StorageLike
): void {
  const storage = resolveStorage(customStorage);
  if (!storage) return;
  try {
    const map = loadDeckMap(storage);
    map[category] = [...usedIds];
    storage.setItem(DECK_KEY, JSON.stringify(map));
  } catch {
    // ข้ามหากพื้นที่เก็บข้อมูลเต็ม
  }
}

export function resetUsedDeck(category?: ItemCategory, customStorage?: StorageLike): void {
  const storage = resolveStorage(customStorage);
  if (!storage) return;
  try {
    if (!category) {
      storage.removeItem(DECK_KEY);
      return;
    }
    const map = loadDeckMap(storage);
    delete map[category];
    storage.setItem(DECK_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}
