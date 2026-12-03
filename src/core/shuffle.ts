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
