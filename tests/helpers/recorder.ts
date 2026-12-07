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
  /** Цвета обводок в порядке вызовов. */
  strokes: string[];
  /**
   * Прозрачность каждой заливки и обводки в порядке вызовов: длина совпадает
   * с суммой `fills` и `strokes`, но в общем порядке вызовов.
   */
  alphas: number[];
  /** Картинки, нарисованные на холсте, в порядке вызовов. */
  images: DrawnImage[];
  /** Самая большая прозрачность среди заливок и обводок; 0, если ничего не нарисовано. */
  maxAlpha(): number;
  /** True, если в координатах встретился NaN. */
  hasNaN: boolean;
}

/** Картинка, нарисованная на холсте: путь к файлу и место на экране. */
export interface DrawnImage {
  /** Путь к файлу пакета: по нему видно, что именно нарисовано. */
  path: string;
  /** Левый край, экранные координаты. */
  x: number;
  /** Верхний край, экранные координаты. */
  y: number;
  /** Ширина, экранные координаты. */
  w: number;
  /** Высота, экранные координаты. */
  h: number;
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

/** Состояние, которое `save` кладёт в стек, а `restore` достаёт обратно. */
interface State {
  matrix: Matrix;
  fillStyle: string;
  strokeStyle: string;
  globalAlpha: number;
  font: string;
}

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
  imageSmoothingEnabled = false;

  /** Цвета заливок в порядке вызовов fill, fillRect и fillText. */
  readonly fills: string[] = [];

  /** Цвета обводок в порядке вызовов stroke и strokeRect. */
  readonly strokes: string[] = [];

  /** Прозрачность каждой заливки и обводки в порядке вызовов. */
  readonly alphas: number[] = [];

  /** Картинки, нарисованные на холсте, в порядке вызовов. */
  readonly images: DrawnImage[] = [];

  private matrix: Matrix = { ...IDENTITY };
  private readonly stack: State[] = [];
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

  /** Самая большая прозрачность среди заливок и обводок. */
  maxAlpha(): number {
    return this.alphas.reduce((max, alpha) => Math.max(max, alpha), 0);
  }

  save(): void {
    this.stack.push({
      matrix: { ...this.matrix },
      fillStyle: this.fillStyle,
      strokeStyle: this.strokeStyle,
      globalAlpha: this.globalAlpha,
      font: this.font,
    });
  }

  restore(): void {
    const saved = this.stack.pop();
    if (!saved) return;
    this.matrix = saved.matrix;
    this.fillStyle = saved.fillStyle;
    this.strokeStyle = saved.strokeStyle;
    this.globalAlpha = saved.globalAlpha;
    this.font = saved.font;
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
    this.circle(x, y, radius);
  }

  ellipse(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    rotation: number,
    _startAngle: number,
    _endAngle: number,
    _counterclockwise?: boolean,
  ): void {
    this.ellipseAt(x, y, radiusX, radiusY, rotation);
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
    this.alphas.push(this.globalAlpha);
  }

  stroke(): void {
    this.strokes.push(this.strokeStyle);
    this.alphas.push(this.globalAlpha);
  }

  fillRect(x: number, y: number, w: number, h: number): void {
    this.fills.push(this.fillStyle);
    this.alphas.push(this.globalAlpha);
    this.box(x, y, w, h);
  }

  /**
   * Рисует картинку.
   *
   * Запоминается путь к файлу и прямоугольник на экране: так видно, какую
   * картинку выбрал рендер и куда её поставил.
   */
  drawImage(image: CanvasImageSource, dx: number, dy: number, dw: number, dh: number): void {
    const path = (image as { path?: string }).path ?? '';
    const corners = [
      this.apply(dx, dy),
      this.apply(dx + dw, dy),
      this.apply(dx + dw, dy + dh),
      this.apply(dx, dy + dh),
    ];
    const xs = corners.map((corner) => corner.x);
    const ys = corners.map((corner) => corner.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    this.images.push({ path, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y });
    for (const corner of corners) this.include(corner.x, corner.y);
  }

  strokeRect(x: number, y: number, w: number, h: number): void {
    this.strokes.push(this.strokeStyle);
    this.alphas.push(this.globalAlpha);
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
    this.alphas.push(this.globalAlpha);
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

  /** Линейная часть преобразования — без переноса. */
  private linear(x: number, y: number): { x: number; y: number } {
    const { a, b, c, d } = this.matrix;
    return { x: a * x + c * y, y: b * x + d * y };
  }

  /** Круг: полуразмер по X — r·√(a² + c²), по Y — r·√(b² + d²). */
  private circle(x: number, y: number, radius: number): void {
    const { a, b, c, d } = this.matrix;
    const hx = Math.abs(radius) * Math.hypot(a, c);
    const hy = Math.abs(radius) * Math.hypot(b, d);
    this.discBounds(x, y, hx, hy);
  }

  /** Эллипс: полуразмеры считаются по его осям после преобразования. */
  private ellipseAt(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    rotation: number,
  ): void {
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    const v1 = this.linear(radiusX * cos, radiusX * sin);
    const v2 = this.linear(-radiusY * sin, radiusY * cos);
    const hx = Math.hypot(v1.x, v2.x);
    const hy = Math.hypot(v1.y, v2.y);
    this.discBounds(x, y, hx, hy);
  }

  /** Границы круга или эллипса с центром в (x, y). */
  private discBounds(x: number, y: number, halfX: number, halfY: number): void {
    const p = this.apply(x, y);
    this.include(p.x - halfX, p.y - halfY);
    this.include(p.x + halfX, p.y + halfY);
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
    strokes: ctx.strokes,
    alphas: ctx.alphas,
    images: ctx.images,
    maxAlpha: () => ctx.maxAlpha(),
    get hasNaN() {
      return ctx.hasNaN;
    },
  };
}
