export type DrawTool = 'pen' | 'eraser';

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  tool: DrawTool;
  color: string;
  size: number;
  points: Point[];
}

/**
 * กระดานวาด/เขียนด้วย Pointer Events (รองรับเมาส์, นิ้ว, Apple Pencil/Stylus)
 * ใช้วาดต่อเส้นแบบ Incremental เพื่อความลื่นไหล และเก็บพิกัดแบบสัดส่วน 0..1 เพื่อ Resize ได้ไม่เพี้ยน
 */
export class DrawingBoard {
  private readonly canvas: HTMLCanvasElement;
  private readonly container: HTMLElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly resizeObserver: ResizeObserver;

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

  constructor(canvas: HTMLCanvasElement, container: HTMLElement) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Cannot initialize 2D canvas context');
    }

    this.canvas = canvas;
    this.container = container;
    this.ctx = context;

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => {
      this.resize();
    });
    this.resizeObserver.observe(this.container);
  }

  private bindEvents(): void {
    this.canvas.addEventListener('pointerdown', (e) => this.handlePointerDown(e));
    this.canvas.addEventListener('pointermove', (e) => this.handlePointerMove(e));
    this.canvas.addEventListener('pointerup', (e) => this.handlePointerEnd(e));
    this.canvas.addEventListener('pointercancel', (e) => this.handlePointerEnd(e));
  }

  private getPointerPos(e: PointerEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    const width = rect.width || 1;
    const height = rect.height || 1;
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

    const pos = this.getPointerPos(e);
    const stroke: Stroke = {
      tool: this.tool,
      color: this.tool === 'eraser' ? '#FFFFFF' : this.color,
      size: this.tool === 'eraser' ? Math.max(16, this.size * 3.5) : this.size,
      points: [pos],
    };

    this.currentStroke = stroke;
    this.strokes.push(stroke);
    this.drawDot(stroke, pos);
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.isDrawing || this.locked || !this.currentStroke) return;
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;

    e.preventDefault();
    const prev = this.currentStroke.points[this.currentStroke.points.length - 1];
    const next = this.getPointerPos(e);
    this.currentStroke.points.push(next);
    this.drawSegment(this.currentStroke, prev, next);
  }

  private handlePointerEnd(e: PointerEvent): void {
    if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
    if (this.canvas.hasPointerCapture(e.pointerId)) {
      this.canvas.releasePointerCapture(e.pointerId);
    }
    this.isDrawing = false;
    this.activePointerId = null;
    this.currentStroke = null;
  }

  private applyStrokeStyle(context: CanvasRenderingContext2D, stroke: Stroke): void {
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = stroke.color;
    context.lineWidth = stroke.size;
    context.globalCompositeOperation =
      stroke.tool === 'eraser' ? 'destination-out' : 'source-over';
  }

  private drawDot(stroke: Stroke, pt: Point): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width || this.lastRectWidth;
    const h = rect.height || this.lastRectHeight;

    this.ctx.save();
    this.applyStrokeStyle(this.ctx, stroke);
    this.ctx.beginPath();
    this.ctx.moveTo(pt.x * w, pt.y * h);
    this.ctx.lineTo(pt.x * w + 0.1, pt.y * h + 0.1);
    this.ctx.stroke();
    this.ctx.restore();
  }

  private drawSegment(stroke: Stroke, from: Point, to: Point): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width || this.lastRectWidth;
    const h = rect.height || this.lastRectHeight;

    this.ctx.save();
    this.applyStrokeStyle(this.ctx, stroke);
    this.ctx.beginPath();
    this.ctx.moveTo(from.x * w, from.y * h);
    this.ctx.lineTo(to.x * w, to.y * h);
    this.ctx.stroke();
    this.ctx.restore();
  }

  public resize(): void {
    const rect = this.container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    this.lastRectWidth = rect.width;
    this.lastRectHeight = rect.height;

    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.floor(rect.width * dpr);
    this.canvas.height = Math.floor(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.redrawAll();
  }

  public redrawAll(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width || this.lastRectWidth;
    const h = rect.height || this.lastRectHeight;

    this.ctx.clearRect(0, 0, w, h);

    for (const stroke of this.strokes) {
      if (stroke.points.length === 0) continue;
      this.ctx.save();
      this.applyStrokeStyle(this.ctx, stroke);
      this.ctx.beginPath();
      const first = stroke.points[0];
      this.ctx.moveTo(first.x * w, first.y * h);

      if (stroke.points.length === 1) {
        this.ctx.lineTo(first.x * w + 0.1, first.y * h + 0.1);
      } else {
        for (let i = 1; i < stroke.points.length; i++) {
          const pt = stroke.points[i];
          this.ctx.lineTo(pt.x * w, pt.y * h);
        }
      }
      this.ctx.stroke();
      this.ctx.restore();
    }
  }

  public setTool(tool: DrawTool): void {
    if (this.locked) return;
    this.tool = tool;
  }

  public setColor(hex: string): void {
    if (this.locked) return;
    this.color = hex;
    this.tool = 'pen';
  }

  public setSize(size: number): void {
    if (this.locked) return;
    this.size = size;
  }

  public setLocked(locked: boolean): void {
    this.locked = locked;
    if (locked) {
      this.isDrawing = false;
      this.activePointerId = null;
      this.currentStroke = null;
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
      if (stroke.points.length === 0) continue;
      ectx.save();
      ectx.lineCap = 'round';
      ectx.lineJoin = 'round';
      ectx.strokeStyle = stroke.tool === 'eraser' ? '#FFFFFF' : stroke.color;
      ectx.lineWidth = stroke.size * scaleFactor;
      ectx.beginPath();

      const first = stroke.points[0];
      ectx.moveTo(first.x * w, first.y * h);
      if (stroke.points.length === 1) {
        ectx.lineTo(first.x * w + 0.1, first.y * h + 0.1);
      } else {
        for (let i = 1; i < stroke.points.length; i++) {
          ectx.lineTo(stroke.points[i].x * w, stroke.points[i].y * h);
        }
      }
      ectx.stroke();
      ectx.restore();
    }

    return exportCanvas.toDataURL('image/png');
  }
}
