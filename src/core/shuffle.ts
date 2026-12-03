import type { ItemCategory, MemoryItem } from '../data/items';

export function shuffleArray<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * สุ่มภาพสำหรับรอบการเล่น โดยกรองตามหมวดหมู่และหลีกเลี่ยงการซ้ำกับรอบก่อนหน้าเท่าที่เป็นไปได้
 */
export function pickRoundItems(
  pool: readonly MemoryItem[],
  count: number,
  category: ItemCategory = 'all',
  previousIds: readonly number[] = [],
  rng: () => number = Math.random
): MemoryItem[] {
  const safeCount = Math.max(1, Math.min(count, pool.length));
  const categoryItems =
    category === 'all' ? [...pool] : pool.filter((item) => item.category === category);

  // หากหมวดหมู่ที่เลือกมีจำนวนน้อยกว่าจำนวนที่ขอ ให้เติมจากคลังรวม
  let workingPool = categoryItems;
  if (workingPool.length < safeCount) {
    const existingIds = new Set(workingPool.map((item) => item.id));
    const supplement = shuffleArray(
      pool.filter((item) => !existingIds.has(item.id)),
      rng
    );
    workingPool = [...workingPool, ...supplement.slice(0, safeCount - workingPool.length)];
  }

  const prevSet = new Set(previousIds);
  const freshItems = shuffleArray(
    workingPool.filter((item) => !prevSet.has(item.id)),
    rng
  );
  const repeatItems = shuffleArray(
    workingPool.filter((item) => prevSet.has(item.id)),
    rng
  );

  const selected = [...freshItems, ...repeatItems].slice(0, safeCount);
  return shuffleArray(selected, rng);
}

export interface DeckPickResult {
  items: MemoryItem[];
  nextUsedIds: number[];
  remainingAfter: number;
  totalInPool: number;
  deckReshuffled: boolean;
}

/**
 * แจกภาพแบบสำรับไพ่ไม่ซ้ำ (No-Repeat Deck):
 * ดึงเฉพาะภาพที่ยังไม่เคยออกในสำรับจนกว่าจะไม่พอ แล้วค่อยสับสำรับใหม่โดยเลี่ยงรอบล่าสุด
 */
export function pickDeckItems(
  pool: readonly MemoryItem[],
  count: number,
  category: ItemCategory = 'all',
  usedIds: readonly number[] = [],
  lastRoundIds: readonly number[] = [],
  rng: () => number = Math.random
): DeckPickResult {
  const safeCount = Math.max(1, Math.min(count, pool.length));
  const categoryItems =
    category === 'all' ? [...pool] : pool.filter((item) => item.category === category);

  let workingPool = categoryItems;
  if (workingPool.length < safeCount) {
    const existingIds = new Set(workingPool.map((item) => item.id));
    const supplement = shuffleArray(
      pool.filter((item) => !existingIds.has(item.id)),
      rng
    );
    workingPool = [...workingPool, ...supplement.slice(0, safeCount - workingPool.length)];
  }

  const validPoolIds = new Set(workingPool.map((item) => item.id));
  const validUsedIds = usedIds.filter((id) => validPoolIds.has(id));
  const usedSet = new Set(validUsedIds);
  const fresh = workingPool.filter((item) => !usedSet.has(item.id));

  if (fresh.length >= safeCount) {
    const items = shuffleArray(fresh, rng).slice(0, safeCount);
    const nextUsedSet = new Set([...validUsedIds, ...items.map((item) => item.id)]);
    const nextUsedIds = [...nextUsedSet];
    return {
      items,
      nextUsedIds,
      remainingAfter: Math.max(0, workingPool.length - nextUsedIds.length),
      totalInPool: workingPool.length,
      deckReshuffled: false,
    };
  }

  // สำรับเดิมเหลือไม่พอสำหรับ 1 รอบ -> ใช้ภาพที่เหลือทั้งหมดก่อน แล้วสับรอบใหม่โดยเลี่ยงภาพรอบก่อนหน้า
  const fromOldCycle = shuffleArray(fresh, rng);
  const fromOldIds = new Set(fromOldCycle.map((item) => item.id));
  const lastRoundSet = new Set(lastRoundIds);

  const newCycleCandidates = workingPool.filter((item) => !fromOldIds.has(item.id));
  const nonLastRound = shuffleArray(
    newCycleCandidates.filter((item) => !lastRoundSet.has(item.id)),
    rng
  );
  const fromLastRound = shuffleArray(
    newCycleCandidates.filter((item) => lastRoundSet.has(item.id)),
    rng
  );

  const needed = safeCount - fromOldCycle.length;
  const fromNewCycle = [...nonLastRound, ...fromLastRound].slice(0, needed);
  const items = shuffleArray([...fromOldCycle, ...fromNewCycle], rng);
  const nextUsedIds = items.map((item) => item.id);

  return {
    items,
    nextUsedIds,
    remainingAfter: Math.max(0, workingPool.length - nextUsedIds.length),
    totalInPool: workingPool.length,
    deckReshuffled: true,
  };
}
