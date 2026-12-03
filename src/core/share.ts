import type { MemoryItem } from '../data/items';

export interface ShareSummaryParams {
  score: number;
  total: number;
  percent: number;
  memorizeSeconds: number;
  recallSeconds: number;
}

export interface ResultCardParams extends ShareSummaryParams {
  items: readonly MemoryItem[];
  checkedIds: ReadonlySet<number>;
}

export function buildShareSummaryText(params: ShareSummaryParams): string {
  return [
    '🧠 น้องจำเก่ง (Memory Sprint)',
    `🏆 คะแนนรอบนี้: ${params.score}/${params.total} ภาพ (${params.percent}%)`,
    `⏱️ เวลาจำ ${params.memorizeSeconds} วิ | เวลาจด ${params.recallSeconds} วิ`,
    '🎯 มาซ้อมแข่งความจำกันได้ที่ https://jamgeng.smart-th.com',
  ].join('\n');
}

export async function copyShareSummary(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback ด้านล่าง
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function downloadDataURL(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * สร้างการ์ดรูปภาพสรุปผลคะแนน (PNG) สำหรับดาวน์โหลดไปแชร์ต่อ
 */
export function renderResultCardDataURL(params: ResultCardParams): string | null {
  const cols = 4;
  const rows = Math.ceil(params.items.length / cols);
  const width = 900;
  const height = 430 + rows * 126;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // พื้นหลังครีมลายจุด
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#FFE0E9';
  for (let x = 24; x < width; x += 36) {
    for (let y = 24; y < height; y += 36) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // การ์ดหลัก
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 36);
  ctx.fill();
  ctx.strokeStyle = '#FFCAD4';
  ctx.lineWidth = 4;
  ctx.stroke();

  // หัวข้อ
  ctx.fillStyle = '#5C4742';
  ctx.font = '700 34px "Mali", "Prompt", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🧠 น้องจำเก่ง — ผลฝึกความจำ', width / 2, 102);

  // คะแนนเด่น
  ctx.fillStyle = '#059669';
  ctx.font = '700 58px "Mali", "Prompt", sans-serif';
  ctx.fillText(`${params.score} / ${params.total} ภาพ (${params.percent}%)`, width / 2, 180);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 22px "Prompt", sans-serif';
  ctx.fillText(
    `เวลาจำ ${params.memorizeSeconds} วินาที  •  เวลาจด ${params.recallSeconds} วินาที`,
    width / 2,
    224
  );

  // ตารางภาพ
  const startX = 72;
  const startY = 264;
  const gap = 16;
  const cardW = (width - startX * 2 - gap * (cols - 1)) / cols;
  const cardH = 110;

  params.items.forEach((item, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = startX + col * (cardW + gap);
    const y = startY + row * (cardH + gap);
    const checked = params.checkedIds.has(item.id);

    ctx.fillStyle = checked ? '#ECFDF5' : '#FFF5F8';
    drawRoundedRect(ctx, x, y, cardW, cardH, 20);
    ctx.fill();
    ctx.strokeStyle = checked ? '#34D399' : '#FECDD3';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.font = '38px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.emoji, x + cardW / 2, y + 52);

    ctx.fillStyle = '#5C4742';
    ctx.font = '600 18px "Mali", "Prompt", sans-serif';
    ctx.fillText(item.name, x + cardW / 2, y + 86);

    ctx.font = '18px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(checked ? '✅' : '⬜', x + cardW - 10, y + 26);
  });

  // Footer
  ctx.fillStyle = '#F48FB1';
  ctx.font = '700 22px "Prompt", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('jamgeng.smart-th.com', width / 2, height - 68);

  return canvas.toDataURL('image/png');
}
