import { describe, expect, it } from 'vitest';
import { ITEM_POOL } from '../src/data/items';
import { pickDeckItems, pickRoundItems } from '../src/core/shuffle';
import {
  annotatePreviousRoundMatches,
  matchTypedWords,
  parseInputWords,
} from '../src/core/matching';
import {
  computeDynamicWidth,
  deterministicHash,
  getBrushAudioProfile,
} from '../src/core/strokeMath';
import {
  clearHistory,
  DEFAULT_SETTINGS,
  getStatsSummary,
  loadHistory,
  loadSettings,
  loadUsedDeck,
  recordRound,
  resetUsedDeck,
  saveSettings,
  saveUsedDeck,
  updateRoundScore,
  type StorageLike,
} from '../src/core/storage';

function createMockStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('ITEM_POOL integrity', () => {
  it('contains at least 180 items with unique IDs, unique emojis, and expanded equipment/clothing', () => {
    expect(ITEM_POOL.length).toBeGreaterThanOrEqual(180);

    const ids = new Set(ITEM_POOL.map((item) => item.id));
    const emojis = new Set(ITEM_POOL.map((item) => item.emoji));

    expect(ids.size).toBe(ITEM_POOL.length);
    expect(emojis.size).toBe(ITEM_POOL.length);

    const objectItems = ITEM_POOL.filter((item) => item.category === 'objects');
    const clothingItems = ITEM_POOL.filter((item) => item.category === 'clothing');
    expect(objectItems.length).toBeGreaterThanOrEqual(60);
    expect(clothingItems.length).toBeGreaterThanOrEqual(20);

    for (const item of ITEM_POOL) {
      expect(item.name.trim().length).toBeGreaterThan(0);
      expect(item.aliases.length).toBeGreaterThan(0);
    }
  });
});

describe('pickRoundItems', () => {
  it('picks the exact requested count and avoids previous round items when possible', () => {
    const firstRound = pickRoundItems(ITEM_POOL, 20, 'all', []);
    expect(firstRound).toHaveLength(20);

    const firstIds = firstRound.map((i) => i.id);
    const secondRound = pickRoundItems(ITEM_POOL, 20, 'all', firstIds);
    expect(secondRound).toHaveLength(20);

    const overlap = secondRound.filter((item) => firstIds.includes(item.id));
    expect(overlap).toHaveLength(0);
  });

  it('filters by category when sufficient items exist including clothing', () => {
    const foodItems = pickRoundItems(ITEM_POOL, 12, 'food', []);
    expect(foodItems).toHaveLength(12);
    expect(foodItems.every((i) => i.category === 'food')).toBe(true);

    const clothingItems = pickRoundItems(ITEM_POOL, 20, 'clothing', []);
    expect(clothingItems).toHaveLength(20);
    expect(clothingItems.every((i) => i.category === 'clothing')).toBe(true);
  });
});

describe('matching typed answers', () => {
  const sampleItems = ITEM_POOL.filter((i) => [1, 15, 37, 42, 43, 59].includes(i.id));
  // 1: แอปเปิ้ล, 15: แมว, 37: รถยนต์, 42: รถไฟ, 43: โทรศัพท์มือถือ, 59: ลูกฟุตบอล

  it('parses Thai and English separated words cleanly', () => {
    expect(parseInputWords('แมว, กล้วย\napple   รถไฟ')).toEqual([
      'แมว',
      'กล้วย',
      'apple',
      'รถไฟ',
    ]);
  });

  it('matches exact aliases without falsely checking multiple items for short generic words', () => {
    const res = matchTypedWords(sampleItems, ['รถ', 'apple', 'แมว']);
    expect(res.matchedItemIds.has(37)).toBe(true); // รถ -> รถยนต์ (exact alias)
    expect(res.matchedItemIds.has(42)).toBe(false); // รถไฟ must NOT be matched by "รถ"
    expect(res.matchedItemIds.has(1)).toBe(true); // apple -> แอปเปิ้ล
    expect(res.matchedItemIds.has(15)).toBe(true); // แมว -> แมว
  });

  it('matches safe fuzzy substrings of length >= 3 once per word', () => {
    const res = matchTypedWords(sampleItems, ['สมาร์ทโฟน', 'ฟุตบอล']);
    expect(res.matchedItemIds.has(43)).toBe(true);
    expect(res.matchedItemIds.has(59)).toBe(true);
  });

  it('matches expanded equipment and clothing items cleanly without cross-matching piano', () => {
    const gearAndClothing = ITEM_POOL.filter((i) => [105, 110, 115, 125, 126, 161, 177, 180].includes(i.id));
    const res = matchTypedWords(gearAndClothing, [
      'คีย์บอร์ด',
      'เม้าส์',
      'ไขควง',
      'ไฟฉาย',
      'เสื้อยืด',
      'รองเท้าแตะ',
      'กระเป๋าตังค์',
    ]);
    expect(res.matchedItemIds.has(105)).toBe(false); // เปียโน must NOT match คีย์บอร์ด
    expect(res.matchedItemIds.has(125)).toBe(true); // คีย์บอร์ด
    expect(res.matchedItemIds.has(126)).toBe(true); // เม้าส์
    expect(res.matchedItemIds.has(110)).toBe(true); // ไขควง
    expect(res.matchedItemIds.has(115)).toBe(true); // ไฟฉาย
    expect(res.matchedItemIds.has(161)).toBe(true); // เสื้อยืด
    expect(res.matchedItemIds.has(177)).toBe(true); // รองเท้าแตะ
    expect(res.matchedItemIds.has(180)).toBe(true); // กระเป๋าตังค์
  });
});

describe('storage settings & history', () => {
  it('saves and loads settings safely', () => {
    const storage = createMockStorage();
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);

    saveSettings(
      {
        ...DEFAULT_SETTINGS,
        itemCount: 16,
        memorizeSeconds: 30,
        category: 'animals',
        soundEnabled: false,
      },
      storage
    );

    const loaded = loadSettings(storage);
    expect(loaded.itemCount).toBe(16);
    expect(loaded.memorizeSeconds).toBe(30);
    expect(loaded.category).toBe('animals');
    expect(loaded.soundEnabled).toBe(false);
  });

  it('records history, caps at 30 entries, updates scores, and computes stats', () => {
    const storage = createMockStorage();

    for (let i = 1; i <= 35; i++) {
      recordRound(
        {
          id: `r-${i}`,
          playedAt: '2026-12-03T12:00:00.000Z',
          score: i % 20,
          total: 20,
          percent: Math.round(((i % 20) / 20) * 100),
          memorizeSeconds: 20,
          recallSeconds: 20,
          category: 'all',
          typedCount: 10,
          strokeCount: 0,
        },
        storage
      );
    }

    const history = loadHistory(storage);
    expect(history).toHaveLength(30);
    expect(history[0].id).toBe('r-35');

    updateRoundScore('r-35', 20, 20, storage);
    const updated = loadHistory(storage);
    expect(updated[0].score).toBe(20);
    expect(updated[0].percent).toBe(100);

    const stats = getStatsSummary(updated);
    expect(stats.gamesPlayed).toBe(30);
    expect(stats.bestScore).toBe(20);
    expect(stats.bestPercent).toBe(100);

    clearHistory(storage);
    expect(loadHistory(storage)).toHaveLength(0);
  });
});

describe('strokeMath brushes & audio profiles', () => {
  it('tapers pen stroke thinner at higher velocity and responds to stylus pressure', () => {
    const slowPen = computeDynamicWidth({
      baseSize: 6,
      tool: 'pen',
      speedPxPerMs: 0.1,
      pressure: 0,
      prevWidth: 0,
      isStylus: false,
    });
    const fastPen = computeDynamicWidth({
      baseSize: 6,
      tool: 'pen',
      speedPxPerMs: 2.0,
      pressure: 0,
      prevWidth: 0,
      isStylus: false,
    });
    expect(slowPen).toBeGreaterThan(fastPen);

    const lightStylus = computeDynamicWidth({
      baseSize: 6,
      tool: 'pen',
      speedPxPerMs: 0.5,
      pressure: 0.2,
      prevWidth: 0,
      isStylus: true,
    });
    const heavyStylus = computeDynamicWidth({
      baseSize: 6,
      tool: 'pen',
      speedPxPerMs: 0.5,
      pressure: 0.9,
      prevWidth: 0,
      isStylus: true,
    });
    expect(heavyStylus).toBeGreaterThan(lightStylus);
  });

  it('scales marker and eraser widths appropriately and provides valid audio profiles', () => {
    const markerW = computeDynamicWidth({
      baseSize: 6,
      tool: 'marker',
      speedPxPerMs: 0.5,
      pressure: 0,
      prevWidth: 0,
      isStylus: false,
    });
    const eraserW = computeDynamicWidth({
      baseSize: 6,
      tool: 'eraser',
      speedPxPerMs: 0.5,
      pressure: 0,
      prevWidth: 0,
      isStylus: false,
    });
    expect(markerW).toBeGreaterThanOrEqual(15);
    expect(eraserW).toBeGreaterThanOrEqual(24);

    for (const tool of ['pen', 'pencil', 'marker', 'eraser'] as const) {
      const profile = getBrushAudioProfile(tool);
      expect(profile.maxFreq).toBeGreaterThan(profile.baseFreq);
      expect(profile.maxGain).toBeGreaterThan(0);
    }
  });

  it('produces reproducible deterministicHash values in [0, 1)', () => {
    const a = deterministicHash(0.42, 7);
    const b = deterministicHash(0.42, 7);
    const c = deterministicHash(0.42, 8);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThan(1);
  });
});

describe('no-repeat 180-item deck & previous-round interference hints', () => {
  it('deals 9 consecutive 20-item rounds (180 items) with zero repeats, then reshuffles cleanly on round 10', () => {
    const seenIds = new Set<number>();
    let usedIds: number[] = [];
    let lastRoundIds: number[] = [];

    for (let round = 1; round <= 9; round++) {
      const res = pickDeckItems(ITEM_POOL, 20, 'all', usedIds, lastRoundIds);
      expect(res.items).toHaveLength(20);
      expect(res.deckReshuffled).toBe(false);
      expect(res.remainingAfter).toBe(ITEM_POOL.length - round * 20);

      for (const item of res.items) {
        expect(seenIds.has(item.id)).toBe(false);
        seenIds.add(item.id);
      }
      usedIds = res.nextUsedIds;
      lastRoundIds = res.items.map((i) => i.id);
    }

    expect(seenIds.size).toBe(180);

    // Round 10 should trigger a reshuffle while avoiding Round 9's items
    const round10 = pickDeckItems(ITEM_POOL, 20, 'all', usedIds, lastRoundIds);
    expect(round10.items).toHaveLength(20);
    expect(round10.deckReshuffled).toBe(true);
    const overlapWithRound9 = round10.items.filter((i) => lastRoundIds.includes(i.id));
    expect(overlapWithRound9).toHaveLength(0);
  });

  it('persists and resets deck used IDs per category in storage', () => {
    const storage = createMockStorage();
    expect(loadUsedDeck('all', storage)).toEqual([]);

    saveUsedDeck('all', [1, 2, 3], storage);
    saveUsedDeck('clothing', [161, 162], storage);
    expect(loadUsedDeck('all', storage)).toEqual([1, 2, 3]);
    expect(loadUsedDeck('clothing', storage)).toEqual([161, 162]);

    resetUsedDeck('all', storage);
    expect(loadUsedDeck('all', storage)).toEqual([]);
    expect(loadUsedDeck('clothing', storage)).toEqual([161, 162]);

    resetUsedDeck(undefined, storage);
    expect(loadUsedDeck('clothing', storage)).toEqual([]);
  });

  it('flags missed words that came from the previous round without flagging current hits', () => {
    const currentItems = ITEM_POOL.filter((i) => [1, 2, 3].includes(i.id)); // แอปเปิ้ล, กล้วย, แตงโม
    const prevItems = ITEM_POOL.filter((i) => [15, 110].includes(i.id)); // แมว, ไขควง

    const match = matchTypedWords(currentItems, ['กล้วย', 'แมว', 'ช้าง']);
    const annotated = annotatePreviousRoundMatches(match.wordMatches, prevItems);

    expect(annotated[0].itemId).toBe(2);
    expect(annotated[0].fromPreviousRound).toBeUndefined();

    expect(annotated[1].itemId).toBeNull();
    expect(annotated[1].fromPreviousRound).toBe(true);
    expect(annotated[1].previousItemName).toBe('แมว');

    expect(annotated[2].itemId).toBeNull();
    expect(annotated[2].fromPreviousRound).toBeUndefined();
  });
});
