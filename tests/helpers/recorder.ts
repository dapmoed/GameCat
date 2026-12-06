/** Записывающий контекст: считает границы нарисованного и цвета заливок. */
import type { DrawCtx } from '../../src/render/draw';

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface Recorder {
  /** Контекст, которым рисуют спрайт. */
  ctx: DrawCtx;
  /** Границы всего нарисованного в координатах экрана; null, если ничего не нарисовано. */
  bounds(): Bounds | null;
  /** Цвета заливок в порядке вызовов. */
  fills: string[];
  /** True, если в координатах встретился NaN. */
  hasNaN: boolean;
}

/** Аффинное преобразование: x' = a·x + c·y + e, y' = b·x + d·y + f. */
interface Matrix {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

const IDENTITY: Matrix = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

/** Контекст без холста: держит преобразование и запоминает, что нарисовано. */
class RecordingContext implements DrawCtx {
  fillStyle = '#000000';
  strokeStyle = '#000000';
  lineWidth = 1;
  lineCap: CanvasLineCap = 'butt';
  lineJoin: CanvasLineJoin = 'miter';
  lineDashOffset = 0;
  globalAlpha = 1;
  globalCompositeOperation: GlobalCompositeOperation = 'source-over';
  font = '10px sans-serif';
  textAlign: CanvasTextAlign = 'start';
  textBaseline: CanvasTextBaseline = 'alphabetic';
  shadowColor = 'rgba(0, 0, 0, 0)';
  shadowBlur = 0;
  shadowOffsetX = 0;
  shadowOffsetY = 0;

  /** Цвета заливок в порядке вызовов fill, fillRect и fillText. */
  readonly fills: string[] = [];

  private matrix: Matrix = { ...IDENTITY };
  private readonly stack: Matrix[] = [];
  private minX = Infinity;
  private maxX = -Infinity;
  private minY = Infinity;
  private maxY = -Infinity;
  private drawn = false;
  private nan = false;

  get hasNaN(): boolean {
    return this.nan;
  }

  bounds(): Bounds | null {
    if (!this.drawn) return null;
    return { minX: this.minX, maxX: this.maxX, minY: this.minY, maxY: this.maxY };
  }

  save(): void {
    this.stack.push({ ...this.matrix });
  }

  restore(): void {
    const saved = this.stack.pop();
    if (saved) this.matrix = saved;
  }

  translate(x: number, y: number): void {
    const { a, b, c, d, e, f } = this.matrix;
    this.matrix = { a, b, c, d, e: a * x + c * y + e, f: b * x + d * y + f };
  }

  rotate(angle: number): void {
    const { a, b, c, d, e, f } = this.matrix;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    this.matrix = {
      a: a * cos + c * sin,
      b: b * cos + d * sin,
      c: c * cos - a * sin,
      d: d * cos - b * sin,
      e,
      f,
    };
  }

  scale(x: number, y: number): void {
    const { a, b, c, d, e, f } = this.matrix;
    this.matrix = { a: a * x, b: b * x, c: c * y, d: d * y, e, f };
  }

  beginPath(): void {}

  closePath(): void {}

  moveTo(x: number, y: number): void {
    this.point(x, y);
  }

  lineTo(x: number, y: number): void {
    this.point(x, y);
  }

  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void {
    this.point(cpx, cpy);
    this.point(x, y);
  }

  bezierCurveTo(
    cp1x: number,
    cp1y: number,
    cp2x: number,
    cp2y: number,
    x: number,
    y: number,
  ): void {
    this.point(cp1x, cp1y);
    this.point(cp2x, cp2y);
    this.point(x, y);
  }

  arc(
    x: number,
    y: number,
    radius: number,
    _startAngle: number,
    _endAngle: number,
    _counterclockwise?: boolean,
  ): void {
    this.disc(x, y, radius, radius);
  }

  ellipse(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    _rotation: number,
    _startAngle: number,
    _endAngle: number,
    _counterclockwise?: boolean,
  ): void {
    this.disc(x, y, radiusX, radiusY);
  }

  rect(x: number, y: number, w: number, h: number): void {
    this.box(x, y, w, h);
  }

  roundRect(
    x: number,
    y: number,
    w: number,
    h: number,
    _radii?: number | DOMPointInit | (number | DOMPointInit)[],
  ): void {
    this.box(x, y, w, h);
  }

  fill(fillRule?: CanvasFillRule): void;
  fill(path: Path2D, fillRule?: CanvasFillRule): void;
  fill(_ruleOrPath?: CanvasFillRule | Path2D): void {
    this.fills.push(this.fillStyle);
  }

  stroke(): void {}

  fillRect(x: number, y: number, w: number, h: number): void {
    this.fills.push(this.fillStyle);
    this.box(x, y, w, h);
  }

  strokeRect(x: number, y: number, w: number, h: number): void {
    this.box(x, y, w, h);
  }

  clearRect(x: number, y: number, w: number, h: number): void {
    this.check(x, y, w, h);
  }

  clip(fillRule?: CanvasFillRule): void;
  clip(path: Path2D, fillRule?: CanvasFillRule): void;
  clip(_ruleOrPath?: CanvasFillRule | Path2D): void {}

  fillText(_text: string, x: number, y: number, _maxWidth?: number): void {
    this.fills.push(this.fillStyle);
    this.point(x, y);
  }

  strokeText(_text: string, x: number, y: number, _maxWidth?: number): void {
    this.point(x, y);
  }

  measureText(text: string): TextMetrics {
    // Ширина текста в тестах не важна, но измерять что-то нужно.
    return { width: text.length * 8 } as TextMetrics;
  }

  setLineDash(_segments: number[]): void {}

  /** Точка в координатах экрана. */
  private apply(x: number, y: number): { x: number; y: number } {
    const { a, b, c, d, e, f } = this.matrix;
    return { x: a * x + c * y + e, y: b * x + d * y + f };
  }

  /** Наибольший масштаб преобразования — им умножается радиус дуги. */
  private maxScale(): number {
    const { a, b, c, d } = this.matrix;
    return Math.max(Math.hypot(a, b), Math.hypot(c, d));
  }

  /** Проверяет числа на NaN и запоминает, что он встретился. */
  private check(...values: number[]): boolean {
    for (const value of values) {
      if (Number.isNaN(value)) {
        this.nan = true;
        return false;
      }
    }
    return true;
  }

  private include(x: number, y: number): void {
    if (!this.check(x, y)) return;
    this.minX = Math.min(this.minX, x);
    this.maxX = Math.max(this.maxX, x);
    this.minY = Math.min(this.minY, y);
    this.maxY = Math.max(this.maxY, y);
    this.drawn = true;
  }

  /** Точка пути. */
  private point(x: number, y: number): void {
    const p = this.apply(x, y);
    this.include(p.x, p.y);
  }

  /** Круг или эллипс: центр переносится, радиусы умножаются на масштаб. */
  private disc(x: number, y: number, radiusX: number, radiusY: number): void {
    const p = this.apply(x, y);
    const scale = this.maxScale();
    const rx = Math.abs(radiusX) * scale;
    const ry = Math.abs(radiusY) * scale;
    this.include(p.x - rx, p.y - ry);
    this.include(p.x + rx, p.y + ry);
  }

  /** Прямоугольник: учитываются все четыре угла. */
  private box(x: number, y: number, w: number, h: number): void {
    for (const corner of [
      this.apply(x, y),
      this.apply(x + w, y),
      this.apply(x + w, y + h),
      this.apply(x, y + h),
    ]) {
      this.include(corner.x, corner.y);
    }
  }
}

/** Создаёт записывающий контекст и счётчик границ. */
export function createRecorder(): Recorder {
  const ctx = new RecordingContext();
  return {
    ctx,
    bounds: () => ctx.bounds(),
    fills: ctx.fills,
    get hasNaN() {
      return ctx.hasNaN;
    },
  };
}
