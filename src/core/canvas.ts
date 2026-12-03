import {
  computeDynamicWidth,
  deterministicHash,
  type DrawTool,
  type StrokePoint,
} from './strokeMath';

export type { DrawTool };

export interface DrawingBoardHooks {
  onDrawStart?: (tool: DrawTool) => void;
  onDrawMove?: (speedPxPerMs: number, tool: DrawTool) => void;
  onDrawEnd?: () => void;
}

interface Stroke {
  tool: DrawTool;
  color: string;
  size: number;
  points: StrokePoint[];
}

/**
 * กระดานวาด/เขียนด้วย Pointer Events (รองรับเมาส์, นิ้ว, Apple Pencil/Stylus)
 * ใช้ Quadratic Bézier Smoothing + getCoalescedEvents + Offscreen committedCanvas
 * รองรับหัวแปรง ปากกา (เรียวตามแรงกด/ความเร็ว), ดินสอ (เนื้อกราไฟต์), เมจิก (โปร่งแสง), ยางลบ
 */
export class DrawingBoard {
  private readonly canvas: HTMLCanvasElement;
  private readonly container: HTMLElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly committedCanvas: HTMLCanvasElement;
  private readonly committedCtx: CanvasRenderingContext2D;
  private readonly resizeObserver: ResizeObserver;
  private readonly hooks: DrawingBoardHooks;

  private isDrawing = false;
  private activePointerId: number | null = null;
  private locked = false;
  private tool: DrawTool = 'pen';
  private color = '#5C4742';
  private size = 3;
  private strokes: Stroke[] = [];
  private currentStroke: Stroke | null = null;
  private lastRectWidth = 1;
  private lastRectHeight = 1;
  private lastEventTimeMs = 0;
  private resizeRafId: number | null = null;
  private pendingResizeAfterStroke = false;

  constructor(canvas: HTMLCanvasElement, container: HTMLElement, hooks: DrawingBoardHooks = {}) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Cannot initialize 2D canvas context');
    }

    const offscreen = document.createElement('canvas');
    const offscreenCtx = offscreen.getContext('2d');
    if (!offscreenCtx) {
      throw new Error('Cannot initialize offscreen 2D canvas context');
    }

    this.canvas = canvas;
    this.container = container;
    this.ctx = context;
    this.committedCanvas = offscreen;
    this.committedCtx = offscreenCtx;
    this.hooks = hooks;

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => {
      if (this.isDrawing) {
        this.pendingResizeAfterStroke = true;
        return;
      }
      if (this.resizeRafId !== null) {
        cancelAnimationFrame(this.resizeRafId);
      }
      this.resizeRafId = requestAnimationFrame(() => {
        this.resizeRafId = null;
        this.resize();
      });
    });
    this.resizeObserver.observe(this.container);
  }

  private bindEvents(): void {
    this.canvas.addEventListener('pointerdown', (e) => this.handlePointerDown(e));
    this.canvas.addEventListener('pointermove', (e) => this.handlePointerMove(e));
    this.canvas.addEventListener('pointerup', (e) => this.handlePointerEnd(e));
    this.canvas.addEventListener('pointercancel', (e) => this.handlePointerEnd(e));
  }

  private getPointerCoords(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const width = rect.width || this.lastRectWidth || 1;
    const height = rect.height || this.lastRectHeight || 1;
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / height)),
    };
  }

  private handlePointerDown(e: PointerEvent): void {
    if (this.locked) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);
    this.activePointerId = e.pointerId;
    this.isDrawing = true;
    this.lastEventTimeMs = e.timeStamp || performance.now();

    const pos = this.getPointerCoords(e);
    const isStylus = e.pointerType === 'pen';
    const initialWidth = computeDynamicWidth({
      baseSize: this.size,
      tool: this.tool,
      speedPxPerMs: 0.4,
      pressure: e.pressure,
      prevWidth: 0,
      isStylus,
    });

    const stroke: Stroke = {
      tool: this.tool,
      color: this.tool === 'eraser' ? '#FFFFFF' : this.color,
      size: this.size,
      points: [
        {
          x: pos.x,
          y: pos.y,
          width: initialWidth,
          seed: Math.random(),
        },
      ],
    };

    this.currentStroke = stroke;
    this.strokes.push(stroke);
    this.renderFrame();
    this.hooks.onDrawStart?.(this.tool);
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.isDrawing || this.locked || !this.currentStroke) return;
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

    e.preventDefault();
    const coalesced =
      typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    const samples = coalesced.length > 0 ? coalesced : [e];

    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width || this.lastRectWidth || 1;
    const h = rect.height || this.lastRectHeight || 1;

    let added = false;
    let latestSpeed = 0;

    for (const sample of samples) {
      const raw = this.getPointerCoords(sample);
      const pts = this.currentStroke.points;
      const prev = pts[pts.length - 1];

      const dxPx = (raw.x - prev.x) * w;
      const dyPx = (raw.y - prev.y) * h;
      const distPx = Math.hypot(dxPx, dyPx);

      if (distPx < 1.5) continue;

      const sampleTime = sample.timeStamp || performance.now();
      const dtMs = Math.max(4, sampleTime - this.lastEventTimeMs);
      this.lastEventTimeMs = sampleTime;

      const speedPxPerMs = distPx / dtMs;
      latestSpeed = speedPxPerMs;

      // หน่วงพิกัดเล็กน้อยช่วยให้เส้นโค้งสมูทขึ้นเวลาวาดด้วยเมาส์หรือนิ้ว
      const smoothX = this.tool === 'eraser' ? raw.x : prev.x * 0.22 + raw.x * 0.78;
      const smoothY = this.tool === 'eraser' ? raw.y : prev.y * 0.22 + raw.y * 0.78;

      const width = computeDynamicWidth({
        baseSize: this.currentStroke.size,
        tool: this.currentStroke.tool,
        speedPxPerMs,
        pressure: sample.pressure,
        prevWidth: prev.width,
        isStylus: sample.pointerType === 'pen',
      });

      pts.push({
        x: smoothX,
        y: smoothY,
        width,
        seed: Math.random(),
      });
      added = true;
    }

    if (added) {
      this.renderFrame();
      this.hooks.onDrawMove?.(latestSpeed, this.currentStroke.tool);
    }
  }

  private handlePointerEnd(e: PointerEvent): void {
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    if (this.canvas.hasPointerCapture(e.pointerId)) {
      this.canvas.releasePointerCapture(e.pointerId);
    }

    if (this.currentStroke) {
      this.bakeStrokeToCommitted(this.currentStroke);
      this.currentStroke = null;
      this.renderFrame();
    }

    this.isDrawing = false;
    this.activePointerId = null;
    this.hooks.onDrawEnd?.();

    if (this.pendingResizeAfterStroke) {
      this.pendingResizeAfterStroke = false;
      this.resize();
    }
  }

  private bakeStrokeToCommitted(stroke: Stroke): void {
    const w = this.lastRectWidth || 1;
    const h = this.lastRectHeight || 1;
    this.renderStroke(this.committedCtx, stroke, w, h, 1, false);
  }

  private renderFrame(): void {
    const w = this.lastRectWidth || 1;
    const h = this.lastRectHeight || 1;

    this.ctx.clearRect(0, 0, w, h);

    if (this.committedCanvas.width > 0 && this.committedCanvas.height > 0) {
      this.ctx.save();
      this.ctx.globalCompositeOperation = 'source-over';
      this.ctx.drawImage(this.committedCanvas, 0, 0, w, h);
      this.ctx.restore();
    }

    if (this.currentStroke) {
      this.renderStroke(this.ctx, this.currentStroke, w, h, 1, false);
    }
  }

  /**
   * วาดเส้น 1 เส้นตามชนิดหัวแปรง ใช้ร่วมกันทั้ง Live Draw, Offscreen Bake, Redraw และ PNG Export
   */
  private renderStroke(
    targetCtx: CanvasRenderingContext2D,
    stroke: Stroke,
    w: number,
    h: number,
    scaleFactor: number,
    isExport: boolean
  ): void {
    const pts = stroke.points;
    if (pts.length === 0) return;

    targetCtx.save();
    targetCtx.lineCap = 'round';
    targetCtx.lineJoin = 'round';

    if (stroke.tool === 'eraser') {
      targetCtx.globalCompositeOperation = isExport ? 'source-over' : 'destination-out';
      targetCtx.strokeStyle = isExport ? '#FFFFFF' : 'rgba(0,0,0,1)';
      targetCtx.fillStyle = isExport ? '#FFFFFF' : 'rgba(0,0,0,1)';
      const width = Math.max(18, stroke.size * 4) * scaleFactor;
      this.strokeSmoothPath(targetCtx, pts, w, h, width);
      targetCtx.restore();
      return;
    }

    targetCtx.globalCompositeOperation = 'source-over';

    if (stroke.tool === 'marker') {
      targetCtx.globalAlpha = 0.42;
      targetCtx.strokeStyle = stroke.color;
      targetCtx.fillStyle = stroke.color;
      const width = Math.max(10, stroke.size * 2.6) * scaleFactor;
      this.strokeSmoothPath(targetCtx, pts, w, h, width);
      targetCtx.restore();
      return;
    }

    if (stroke.tool === 'pencil') {
      this.renderPencilStroke(targetCtx, stroke, w, h, scaleFactor);
      targetCtx.restore();
      return;
    }

    // 'pen': เส้นหมึกสมูทปรับความหนาตามความเร็ว/แรงกดด้วย Quadratic Bézier + Width Interpolation
    this.renderVariablePenStroke(targetCtx, stroke, w, h, scaleFactor);
    targetCtx.restore();
  }

  private strokeSmoothPath(
    targetCtx: CanvasRenderingContext2D,
    pts: readonly StrokePoint[],
    w: number,
    h: number,
    lineWidth: number
  ): void {
    if (pts.length === 1) {
      targetCtx.beginPath();
      targetCtx.arc(pts[0].x * w, pts[0].y * h, lineWidth / 2, 0, Math.PI * 2);
      targetCtx.fill();
      return;
    }

    targetCtx.lineWidth = lineWidth;
    targetCtx.beginPath();
    targetCtx.moveTo(pts[0].x * w, pts[0].y * h);

    if (pts.length === 2) {
      targetCtx.lineTo(pts[1].x * w, pts[1].y * h);
      targetCtx.stroke();
      return;
    }

    for (let i = 1; i < pts.length - 1; i++) {
      const curr = pts[i];
      const next = pts[i + 1];
      const midX = ((curr.x + next.x) / 2) * w;
      const midY = ((curr.y + next.y) / 2) * h;
      targetCtx.quadraticCurveTo(curr.x * w, curr.y * h, midX, midY);
    }

    const last = pts[pts.length - 1];
    targetCtx.lineTo(last.x * w, last.y * h);
    targetCtx.stroke();
  }

  private renderVariablePenStroke(
    targetCtx: CanvasRenderingContext2D,
    stroke: Stroke,
    w: number,
    h: number,
    scaleFactor: number
  ): void {
    const pts = stroke.points;
    targetCtx.strokeStyle = stroke.color;
    targetCtx.fillStyle = stroke.color;

    if (pts.length === 1) {
      const r = (pts[0].width * scaleFactor) / 2;
      targetCtx.beginPath();
      targetCtx.arc(pts[0].x * w, pts[0].y * h, r, 0, Math.PI * 2);
      targetCtx.fill();
      return;
    }

    if (pts.length === 2) {
      const avgW = ((pts[0].width + pts[1].width) / 2) * scaleFactor;
      targetCtx.lineWidth = avgW;
      targetCtx.beginPath();
      targetCtx.moveTo(pts[0].x * w, pts[0].y * h);
      targetCtx.lineTo(pts[1].x * w, pts[1].y * h);
      targetCtx.stroke();
      return;
    }

    let p0x = pts[0].x * w;
    let p0y = pts[0].y * h;
    let p0w = pts[0].width * scaleFactor;

    for (let i = 1; i < pts.length; i++) {
      const curr = pts[i];
      const isLast = i === pts.length - 1;
      const ctrlX = curr.x * w;
      const ctrlY = curr.y * h;
      const endX = isLast ? ctrlX : ((curr.x + pts[i + 1].x) / 2) * w;
      const endY = isLast ? ctrlY : ((curr.y + pts[i + 1].y) / 2) * h;
      const endW = (isLast ? curr.width : (curr.width + pts[i + 1].width) / 2) * scaleFactor;

      const approxLen = Math.hypot(ctrlX - p0x, ctrlY - p0y) + Math.hypot(endX - ctrlX, endY - ctrlY);
      const steps = Math.max(2, Math.min(18, Math.ceil(approxLen / 2.5)));

      let prevX = p0x;
      let prevY = p0y;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const inv = 1 - t;
        const qx = inv * inv * p0x + 2 * inv * t * ctrlX + t * t * endX;
        const qy = inv * inv * p0y + 2 * inv * t * ctrlY + t * t * endY;
        const qw = p0w + (endW - p0w) * t;

        targetCtx.lineWidth = Math.max(0.8, qw);
        targetCtx.beginPath();
        targetCtx.moveTo(prevX, prevY);
        targetCtx.lineTo(qx, qy);
        targetCtx.stroke();

        prevX = qx;
        prevY = qy;
      }

      p0x = endX;
      p0y = endY;
      p0w = endW;
    }
  }

  private renderPencilStroke(
    targetCtx: CanvasRenderingContext2D,
    stroke: Stroke,
    w: number,
    h: number,
    scaleFactor: number
  ): void {
    const pts = stroke.points;
    targetCtx.fillStyle = stroke.color;

    const stampGrain = (cx: number, cy: number, widthPx: number, seed: number, stepIdx: number) => {
      const dabCount = Math.max(3, Math.min(6, Math.round(widthPx * 0.9)));
      const spread = Math.max(1.2, widthPx * 0.55);

      for (let k = 0; k < dabCount; k++) {
        const h1 = deterministicHash(seed, stepIdx * 11 + k * 3);
        const h2 = deterministicHash(seed, stepIdx * 17 + k * 5 + 1);
        const h3 = deterministicHash(seed, stepIdx * 23 + k * 7 + 2);
        const angle = h1 * Math.PI * 2;
        const radius = Math.sqrt(h2) * spread;
        const dx = Math.cos(angle) * radius;
        const dy = Math.sin(angle) * radius;
        const dabR = Math.max(0.65, widthPx * (0.2 + h3 * 0.25));

        targetCtx.globalAlpha = 0.18 + h3 * 0.2;
        targetCtx.beginPath();
        targetCtx.arc(cx + dx, cy + dy, dabR, 0, Math.PI * 2);
        targetCtx.fill();
      }
    };

    if (pts.length === 1) {
      stampGrain(pts[0].x * w, pts[0].y * h, pts[0].width * scaleFactor, pts[0].seed, 0);
      return;
    }

    let p0x = pts[0].x * w;
    let p0y = pts[0].y * h;
    let p0w = pts[0].width * scaleFactor;
    let globalStep = 0;

    for (let i = 1; i < pts.length; i++) {
      const curr = pts[i];
      const isLast = i === pts.length - 1;
      const ctrlX = curr.x * w;
      const ctrlY = curr.y * h;
      const endX = isLast ? ctrlX : ((curr.x + pts[i + 1].x) / 2) * w;
      const endY = isLast ? ctrlY : ((curr.y + pts[i + 1].y) / 2) * h;
      const endW = (isLast ? curr.width : (curr.width + pts[i + 1].width) / 2) * scaleFactor;

      const approxLen = Math.hypot(ctrlX - p0x, ctrlY - p0y) + Math.hypot(endX - ctrlX, endY - ctrlY);
      const steps = Math.max(2, Math.min(36, Math.ceil(approxLen / 1.6)));

      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const inv = 1 - t;
        const qx = inv * inv * p0x + 2 * inv * t * ctrlX + t * t * endX;
        const qy = inv * inv * p0y + 2 * inv * t * ctrlY + t * t * endY;
        const qw = p0w + (endW - p0w) * t;

        stampGrain(qx, qy, qw, curr.seed, globalStep++);
      }

      p0x = endX;
      p0y = endY;
      p0w = endW;
    }
  }

  public resize(): void {
    const rect = this.container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const pixelW = Math.round(rect.width * dpr);
    const pixelH = Math.round(rect.height * dpr);

    // ป้องกันการเคลียร์ Canvas ทิ้งเมื่อขนาดจริงยังไม่เปลี่ยนแปลง
    if (
      pixelW === this.canvas.width &&
      pixelH === this.canvas.height &&
      Math.abs(rect.width - this.lastRectWidth) < 0.5 &&
      Math.abs(rect.height - this.lastRectHeight) < 0.5
    ) {
      return;
    }

    this.lastRectWidth = rect.width;
    this.lastRectHeight = rect.height;

    this.canvas.width = pixelW;
    this.canvas.height = pixelH;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.committedCanvas.width = pixelW;
    this.committedCanvas.height = pixelH;
    this.committedCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.redrawAll();
  }

  public redrawAll(): void {
    const w = this.lastRectWidth || 1;
    const h = this.lastRectHeight || 1;

    this.committedCtx.clearRect(0, 0, w, h);

    for (const stroke of this.strokes) {
      if (stroke === this.currentStroke) continue;
      this.renderStroke(this.committedCtx, stroke, w, h, 1, false);
    }

    this.renderFrame();
  }

  public setTool(tool: DrawTool): void {
    if (this.locked) return;
    this.tool = tool;
  }

  public setColor(hex: string, restoreBrush?: Exclude<DrawTool, 'eraser'>): void {
    if (this.locked) return;
    this.color = hex;
    if (this.tool === 'eraser') {
      this.tool = restoreBrush ?? 'pen';
    }
  }

  public setSize(size: number): void {
    if (this.locked) return;
    this.size = size;
  }

  public setLocked(locked: boolean): void {
    this.locked = locked;
    if (locked) {
      if (this.currentStroke) {
        this.bakeStrokeToCommitted(this.currentStroke);
        this.currentStroke = null;
        this.renderFrame();
      }
      this.isDrawing = false;
      this.activePointerId = null;
      this.hooks.onDrawEnd?.();
    }
  }

  public undo(): boolean {
    if (this.locked || this.strokes.length === 0) return false;
    this.strokes.pop();
    this.redrawAll();
    return true;
  }

  public clear(): void {
    this.strokes = [];
    this.currentStroke = null;
    this.hooks.onDrawEnd?.();
    this.redrawAll();
  }

  public hasStrokes(): boolean {
    return this.strokes.length > 0;
  }

  public getStrokeCount(): number {
    return this.strokes.length;
  }

  /**
   * ส่งออกภาพวาดโดยรักษาสัดส่วนจริงของกระดาน พร้อมพื้นหลังกระดาษตารางสีขาว
   */
  public exportDataURL(): string | null {
    if (this.strokes.length === 0) return null;

    const aspect = this.lastRectWidth / Math.max(1, this.lastRectHeight);
    const maxDim = 960;
    const w = aspect >= 1 ? maxDim : Math.round(maxDim * aspect);
    const h = aspect >= 1 ? Math.round(maxDim / aspect) : maxDim;
    const scaleFactor = w / Math.max(1, this.lastRectWidth);

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = w;
    exportCanvas.height = h;
    const ectx = exportCanvas.getContext('2d');
    if (!ectx) return null;

    // พื้นหลังสีขาว + ลายตารางจางๆ
    ectx.fillStyle = '#FFFFFF';
    ectx.fillRect(0, 0, w, h);

    ectx.strokeStyle = '#F3F4F6';
    ectx.lineWidth = 1;
    const step = 32;
    for (let x = step; x < w; x += step) {
      ectx.beginPath();
      ectx.moveTo(x, 0);
      ectx.lineTo(x, h);
      ectx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ectx.beginPath();
      ectx.moveTo(0, y);
      ectx.lineTo(w, y);
      ectx.stroke();
    }

    for (const stroke of this.strokes) {
      this.renderStroke(ectx, stroke, w, h, scaleFactor, true);
    }

    return exportCanvas.toDataURL('image/png');
  }
}
