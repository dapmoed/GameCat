/**
 * Пиксельный холст: буфер RGBA и операции, которые не размывают пиксели.
 *
 * Один источник правды для игры и для выгрузки PNG: спрайт рисуется один раз
 * в буфер, а дальше его либо рисуют на экран, либо кодируют в файл. Поэтому
 * картинка в игре и картинка в файле совпадают пиксель в пиксель.
 *
 * Игра работает на сетке 270×480 и умножает её на 2 — получается ровно
 * логическое поле 540×960.
 */

/** Цвет: [r, g, b, a] или null (прозрачно). */
export type Rgba = [number, number, number, number];

/** '#rrggbb' → [r, g, b, 255]. */
export function rgba(hex: string, alpha = 1): Rgba {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
    Math.round(alpha * 255),
  ];
}

/** Пиксельный холст. */
export class PixelCanvas {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;

  /**
   * Смещение холста относительно холста, из которого он получен.
   *
   * Появляется при обрезке: обрезанный спрайт помнит, где он был в исходном
   * холсте, — иначе опорную точку пришлось бы угадывать заново.
   */
  originX = 0;

  /** Смещение по вертикали; см. `originX`. */
  originY = 0;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  /** Кладёт цвет в пиксель; прозрачный цвет стирает пиксель. */
  set(x: number, y: number, color: Rgba | null): void {
    if (!color) return;
    const px = Math.round(x);
    const py = Math.round(y);
    if (px < 0 || py < 0 || px >= this.width || py >= this.height) return;
    const i = (py * this.width + px) * 4;
    this.data[i] = color[0];
    this.data[i + 1] = color[1];
    this.data[i + 2] = color[2];
    this.data[i + 3] = color[3];
  }

  /** Читает пиксель; null, если пиксель прозрачный. */
  get(x: number, y: number): Rgba | null {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return null;
    const i = (y * this.width + x) * 4;
    if (this.data[i + 3] === 0) return null;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }

  /** Заливает прямоугольник цветом. */
  rect(x: number, y: number, w: number, h: number, color: Rgba | null): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, color);
  }

  /** Заливает прямоугольник, обведённый цветом контура. */
  frame(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: Rgba | null,
    edge: Rgba | null,
  ): void {
    this.rect(x, y, w, h, fill);
    if (!edge) return;
    for (let i = 0; i < w; i++) {
      this.set(x + i, y, edge);
      this.set(x + i, y + h - 1, edge);
    }
    for (let j = 0; j < h; j++) {
      this.set(x, y + j, edge);
      this.set(x + w - 1, y + j, edge);
    }
  }

  /** Заливает эллипс: без сглаживания, по правилу близкого к центру. */
  ellipse(cx: number, cy: number, rx: number, ry: number, color: Rgba | null): void {
    if (rx <= 0 || ry <= 0) return;
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, color);
      }
    }
  }

  /** Рисует линию по шагам Брезенхэма. */
  line(x0: number, y0: number, x1: number, y1: number, color: Rgba | null): void {
    let x = Math.round(x0);
    let y = Math.round(y0);
    const tx = Math.round(x1);
    const ty = Math.round(y1);
    const dx = Math.abs(tx - x);
    const dy = Math.abs(ty - y);
    const sx = x < tx ? 1 : -1;
    const sy = y < ty ? 1 : -1;
    let err = dx - dy;
    for (;;) {
      this.set(x, y, color);
      if (x === tx && y === ty) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
    }
  }

  /** Рисует карту символов: спрайт из редактируемого источника. */
  stamp(x: number, y: number, rows: readonly string[], palette: Record<string, Rgba>): void {
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j];
      for (let i = 0; i < row.length; i++) {
        const symbol = row[i];
        if (symbol === '.' || symbol === ' ') continue;
        const color = palette[symbol];
        if (!color) continue;
        this.set(x + i, y + j, color);
      }
    }
  }

  /** Копирует прямоугольник холста в другой. */
  blit(source: PixelCanvas, x: number, y: number): void {
    for (let j = 0; j < source.height; j++) {
      for (let i = 0; i < source.width; i++) {
        const color = source.get(i, j);
        if (color) this.set(x + i, y + j, color);
      }
    }
  }

  /** Копирует прямоугольник холста, переворачивая по горизонтали. */
  blitMirrored(source: PixelCanvas, x: number, y: number): void {
    for (let j = 0; j < source.height; j++) {
      for (let i = 0; i < source.width; i++) {
        const color = source.get(source.width - 1 - i, j);
        if (color) this.set(x + i, y + j, color);
      }
    }
  }

  /** Смешивает цвет с пикселем, сохраняя прозрачность фона. */
  blend(x: number, y: number, color: Rgba, alpha: number): void {
    const base = this.get(x, y);
    if (!base) return;
    this.set(x, y, [
      Math.round(base[0] * (1 - alpha) + color[0] * alpha),
      Math.round(base[1] * (1 - alpha) + color[1] * alpha),
      Math.round(base[2] * (1 - alpha) + color[2] * alpha),
      base[3],
    ]);
  }

  /**
   * Рисует другой холст поверх текущего: смешивание «источник над приёмником».
   *
   * Нужен, чтобы собрать комнату из слоёв — пол, мебель, декор — в один холст.
   *
   * @param source холст-источник
   * @param x смещение по X
   * @param y смещение по Y
   */
  drawOver(source: PixelCanvas, x = 0, y = 0): void {
    for (let j = 0; j < source.height; j++) {
      for (let i = 0; i < source.width; i++) {
        const s = source.get(i, j);
        if (!s) continue;
        const sa = s[3] / 255;
        const d = this.get(x + i, y + j);
        if (!d) {
          this.set(x + i, y + j, s);
          continue;
        }
        const da = d[3] / 255;
        const oa = sa + da * (1 - sa);
        const mix = (sc: number, dc: number): number =>
          Math.round((sc * sa + dc * da * (1 - sa)) / oa);
        this.set(x + i, y + j, [
          mix(s[0], d[0]),
          mix(s[1], d[1]),
          mix(s[2], d[2]),
          Math.round(oa * 255),
        ]);
      }
    }
  }

  /** Копия холста. */
  clone(): PixelCanvas {
    const copy = new PixelCanvas(this.width, this.height);
    copy.data.set(this.data);
    copy.originX = this.originX;
    copy.originY = this.originY;
    return copy;
  }

  /**
   * Копия холста, перевёрнутая по горизонтали.
   *
   * Зеркало целыми пикселями: сетка не ломается, контур остаётся ровно в один
   * пиксель. Единственный способ показать спрайту другую сторону, не ломая
   * пиксель-арт.
   */
  mirror(): PixelCanvas {
    const out = new PixelCanvas(this.width, this.height);
    out.originX = this.originX;
    out.originY = this.originY;
    for (let j = 0; j < this.height; j++) {
      for (let i = 0; i < this.width; i++) {
        const color = this.get(this.width - 1 - i, j);
        if (color) out.set(i, j, color);
      }
    }
    return out;
  }
}

/**
 * Увеличивает холст во сколько-то раз ближайшим соседом.
 *
 * @param source исходный холст
 * @param factor целое число: во сколько раз
 */
export function scaleNearest(source: PixelCanvas, factor: number): PixelCanvas {
  const out = new PixelCanvas(source.width * factor, source.height * factor);
  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < source.width; x++) {
      const color = source.get(x, y);
      if (!color) continue;
      for (let j = 0; j < factor; j++) {
        for (let i = 0; i < factor; i++) out.set(x * factor + i, y * factor + j, color);
      }
    }
  }
  return out;
}

/**
 * Масштабирует холст под точный размер ближайшим соседом.
 *
 * В отличие от `scaleNearest` размер результата задаётся точно: спрайт пола
 * 270×480 превращается в поле любого размера без дробных масштабов, поэтому
 * края остаются чёткими.
 *
 * @param source исходный холст
 * @param width ширина результата
 * @param height высота результата
 */
export function scaleTo(source: PixelCanvas, width: number, height: number): PixelCanvas {
  const out = new PixelCanvas(width, height);
  for (let y = 0; y < height; y++) {
    const sy = Math.min(source.height - 1, Math.floor((y * source.height) / height));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(source.width - 1, Math.floor((x * source.width) / width));
      const color = source.get(sx, sy);
      if (color) out.set(x, y, color);
    }
  }
  return out;
}

/**
 * Обрезает холст.
 *
 * @param source исходный холст
 * @param x левый край
 * @param y верхний край
 * @param w ширина
 * @param h высота
 */
export function crop(source: PixelCanvas, x: number, y: number, w: number, h: number): PixelCanvas {
  const out = new PixelCanvas(w, h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const color = source.get(x + i, y + j);
      if (color) out.set(i, j, color);
    }
  }
  return out;
}

/**
 * Переводит холст в оттенки серого: проверка читаемости силуэтов.
 *
 * @param source исходный холст
 */
export function grayscale(source: PixelCanvas): PixelCanvas {
  const out = new PixelCanvas(source.width, source.height);
  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < source.width; x++) {
      const color = source.get(x, y);
      if (!color) continue;
      const luma = Math.round(0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2]);
      out.set(x, y, [luma, luma, luma, color[3]]);
    }
  }
  return out;
}

/** Ширина карты символов в пикселях. */
export function spriteWidth(rows: readonly string[]): number {
  return Math.max(...rows.map((row) => row.length));
}

/** Высота карты символов в пикселях. */
export function spriteHeight(rows: readonly string[]): number {
  return rows.length;
}
