import type { MemoryItem } from '../data/items';

export interface WordMatchEntry {
  word: string;
  itemId: number | null;
  itemName: string | null;
  fromPreviousRound?: boolean;
  previousItemName?: string | null;
}

export interface MatchResult {
  matchedItemIds: Set<number>;
  wordMatches: WordMatchEntry[];
}

export function normalizeWord(word: string): string {
  return word
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[.,!?;:'"()[\]{}…]/g, '')
    .trim()
    .toLowerCase();
}

export function parseInputWords(raw: string): string[] {
  return raw
    .split(/[\s,،、;/\n\r]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function getSearchTerms(item: MemoryItem): string[] {
  const terms = new Set<string>();
  terms.add(normalizeWord(item.name));
  for (const alias of item.aliases) {
    const normalized = normalizeWord(alias);
    if (normalized) terms.add(normalized);
  }
  return [...terms];
}

/**
 * ตรวจจับคำตอบที่พิมพ์ให้ตรงกับภาพในรอบนั้นแบบ 2 รอบ (Exact ก่อน แล้วค่อย Fuzzy แบบ 1 ต่อ 1)
 * ป้องกันการติ๊กถูกซ้ำหลายภาพจากคำสั้นๆ เช่น "รถ" หรือ "ลูก"
 */
export function matchTypedWords(
  items: readonly MemoryItem[],
  typedWords: readonly string[]
): MatchResult {
  const matchedItemIds = new Set<number>();
  const wordMatches: WordMatchEntry[] = typedWords.map((word) => ({
    word,
    itemId: null,
    itemName: null,
  }));

  const itemTerms = items.map((item) => ({
    item,
    terms: getSearchTerms(item),
  }));

  // รอบที่ 1: Exact match กับชื่อหลักหรือ alias
  wordMatches.forEach((entry) => {
    const norm = normalizeWord(entry.word);
    if (!norm) return;

    const exact = itemTerms.find(({ terms }) => terms.includes(norm));
    if (exact) {
      entry.itemId = exact.item.id;
      entry.itemName = exact.item.name;
      matchedItemIds.add(exact.item.id);
    }
  });

  // รอบที่ 2: Substring match เฉพาะคำที่ยังไม่มีคู่ (ความยาว >= 3) โดยเลือกคู่ที่ตรงยาวที่สุด 1 รายการ
  wordMatches.forEach((entry) => {
    if (entry.itemId !== null) return;
    const norm = normalizeWord(entry.word);
    if (norm.length < 3) return;

    let bestCandidate: { item: MemoryItem; score: number } | null = null;

    for (const { item, terms } of itemTerms) {
      for (const term of terms) {
        if (term.length < 3) continue;
        const isSubMatch = norm.includes(term) || term.includes(norm);
        if (!isSubMatch) continue;

        const overlapLen = Math.min(norm.length, term.length);
        const unmatchedBonus = matchedItemIds.has(item.id) ? 0 : 100;
        const score = unmatchedBonus + overlapLen;

        if (!bestCandidate || score > bestCandidate.score) {
          bestCandidate = { item, score };
        }
      }
    }

    if (bestCandidate) {
      entry.itemId = bestCandidate.item.id;
      entry.itemName = bestCandidate.item.name;
      matchedItemIds.add(bestCandidate.item.id);
    }
  });

  return { matchedItemIds, wordMatches };
}

/**
 * ตรวจสอบคำที่ไม่ได้ตรงกับรอบปัจจุบันว่าเผลอจำมาจากรอบก่อนหน้าหรือไม่ (Proactive Interference)
 */
export function annotatePreviousRoundMatches(
  wordMatches: readonly WordMatchEntry[],
  previousItems: readonly MemoryItem[]
): WordMatchEntry[] {
  if (previousItems.length === 0) {
    return wordMatches.map((entry) => ({ ...entry }));
  }

  return wordMatches.map((entry) => {
    if (entry.itemId !== null) {
      return { ...entry };
    }
    const prevCheck = matchTypedWords(previousItems, [entry.word]);
    const prevHit = prevCheck.wordMatches[0];
    if (prevHit && prevHit.itemId !== null) {
      return {
        ...entry,
        fromPreviousRound: true,
        previousItemName: prevHit.itemName,
      };
    }
    return { ...entry };
  });
}
