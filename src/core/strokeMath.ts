export type DrawTool = 'pen' | 'pencil' | 'marker' | 'eraser';

export interface StrokePoint {
  x: number;
  y: number;
  width: number;
  seed: number;
}

export interface DynamicWidthParams {
  baseSize: number;
  tool: DrawTool;
  speedPxPerMs: number;
  pressure: number;
  prevWidth: number;
  isStylus: boolean;
}

export interface BrushAudioProfile {
  baseFreq: number;
  maxFreq: number;
  q: number;
  maxGain: number;
}

/**
 * คำนวณความหนาของเส้นแบบไดนามิกตามชนิดปากกา ความเร็วในการลาก และแรงกด Stylus
 */
export function computeDynamicWidth(params: DynamicWidthParams): number {
  const { baseSize, tool, speedPxPerMs, pressure, prevWidth, isStylus } = params;
  const clampedBase = Math.max(1, baseSize);

  if (tool === 'eraser') {
    return Math.max(18, clampedBase * 4);
  }

  if (tool === 'marker') {
    return Math.max(10, clampedBase * 2.6);
  }

  let targetWidth: number;
  if (tool === 'pencil') {
    const clampedSpeed = Math.max(0, Math.min(2.2, speedPxPerMs));
    const speedFactor = 1.15 - (clampedSpeed / 2.2) * 0.3; // 1.15x -> 0.85x
    const pressureFactor = isStylus && pressure > 0 ? 0.75 + pressure * 0.5 : 1;
    targetWidth = Math.max(1.5, clampedBase * 0.95 * speedFactor * pressureFactor);
  } else {
    // 'pen': เส้นหมึกคม ลื่น และเรียวตามความเร็วหรือแรงกดปากกา
    if (isStylus && pressure > 0) {
      targetWidth = clampedBase * (0.55 + Math.min(1, pressure) * 0.9);
    } else {
      const clampedSpeed = Math.max(0, Math.min(2.2, speedPxPerMs));
      const speedFactor = 1.22 - (clampedSpeed / 2.2) * 0.67; // 1.22x -> 0.55x
      targetWidth = clampedBase * speedFactor;
    }
  }

  const safePrev = prevWidth > 0 ? prevWidth : targetWidth;
  return Math.max(1, 0.35 * targetWidth + 0.65 * safePrev);
}

/**
 * ค่าโปรไฟล์เสียงเสียดสีกระดาษตามชนิดของหัวปากกา
 */
export function getBrushAudioProfile(tool: DrawTool): BrushAudioProfile {
  switch (tool) {
    case 'pencil':
      return { baseFreq: 1500, maxFreq: 3100, q: 1.4, maxGain: 0.11 };
    case 'marker':
      return { baseFreq: 480, maxFreq: 980, q: 1.0, maxGain: 0.085 };
    case 'eraser':
      return { baseFreq: 300, maxFreq: 680, q: 1.2, maxGain: 0.095 };
    case 'pen':
    default:
      return { baseFreq: 950, maxFreq: 1850, q: 1.8, maxGain: 0.065 };
  }
}

/**
 * ค่าสุ่มแบบกำหนดตายตัว (Deterministic) ในช่วง [0, 1) เพื่อให้เนื้อดินสอเหมือนกันทั้งตอนวาด Resize และ Export
 */
export function deterministicHash(seed: number, step: number): number {
  const x = Math.sin(seed * 12.9898 + step * 78.233) * 43758.5453;
  return x - Math.floor(x);
}
