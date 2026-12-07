/**
 * Пиксельный холст: буфер RGBA и операции, которые не размывают пиксели.
 *
 * Всё рисуется целыми пикселями: ни одна операция не подмешивает полупрозрачные
 * цвета по соседям, поэтому картинка остаётся честной пиксельной сеткой.
 * Спрайты хранятся как карты символов — их удобно править руками, и это же
 * готовый редактируемый исходник.
 */

/** Цвет: строка '#rrggbb' или null (прозрачно). */
export function rgba(hex, alpha = 1) {
  if (hex === null || hex === undefined) return null;
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return [r, g, b, Math.round(alpha * 255)];
}

/** Пиксельный холст. */
export class PixelCanvas {
  /**
   * @param {number} width ширина в пикселях
   * @param {number} height высота в пикселях
   */
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 4);
  }

  /** Кладёт цвет в пиксель; прозрачный цвет стирает пиксель. */
  set(x, y, color) {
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

  /** Читает пиксель. */
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return null;
    const i = (y * this.width + x) * 4;
    if (this.data[i + 3] === 0) return null;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }

  /** Заливает прямоугольник цветом. */
  rect(x, y, w, h, color) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, color);
  }

  /** Заливает прямоугольник, обведённый цветом контура. */
  frame(x, y, w, h, fill, edge) {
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

  /** Заливает эллипс цветом: без сглаживания, по правилу близкого к центру. */
  ellipse(cx, cy, rx, ry, color) {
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

  /** Рисует линию толщиной в 1 пиксель по шагам Брезенхэма. */
  line(x0, y0, x1, y1, color) {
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
  stamp(x, y, rows, palette) {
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
  blit(source, x, y) {
    for (let j = 0; j < source.height; j++) {
      for (let i = 0; i < source.width; i++) {
        const color = source.get(i, j);
        if (color) this.set(x + i, y + j, color);
      }
    }
  }

  /** Копирует прямоугольник холста, переворачивая по горизонтали. */
  blitMirrored(source, x, y) {
    for (let j = 0; j < source.height; j++) {
      for (let i = 0; i < source.width; i++) {
        const color = source.get(source.width - 1 - i, j);
        if (color) this.set(x + i, y + j, color);
      }
    }
  }

  /** Возвращает копию холста. */
  clone() {
    const copy = new PixelCanvas(this.width, this.height);
    copy.data.set(this.data);
    return copy;
  }
}

/**
 * Увеличивает холст во сколько-то раз ближайшим соседом.
 *
 * @param {PixelCanvas} source исходный холст
 * @param {number} factor целое число: во сколько раз
 * @returns {PixelCanvas} увеличенный холст
 */
export function scaleNearest(source, factor) {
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
 * Обрезает холст.
 *
 * @param {PixelCanvas} source исходный холст
 * @param {number} x левый край
 * @param {number} y верхний край
 * @param {number} w ширина
 * @param {number} h высота
 * @returns {PixelCanvas} обрезанный холст
 */
export function crop(source, x, y, w, h) {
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
 * Яркость считается по формуле Rec. 709, альфа сохраняется.
 *
 * @param {PixelCanvas} source исходный холст
 * @returns {PixelCanvas} серый холст
 */
export function grayscale(source) {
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

/**
 * Рисует карту символов в отдельный холст: удобно готовить спрайты.
 *
 * @param {string[]} rows строки карты
 * @param {Record<string, number[]>} palette цвета по символам
 * @returns {PixelCanvas} холст спрайта
 */
export function spriteCanvas(rows, palette) {
  const width = Math.max(...rows.map((row) => row.length));
  const canvas = new PixelCanvas(width, rows.length);
  canvas.stamp(0, 0, rows, palette);
  return canvas;
}

/** Высота карты символов в пикселях. */
export function spriteHeight(rows) {
  return rows.length;
}

/** Ширина карты символов в пикселях. */
export function spriteWidth(rows) {
  return Math.max(...rows.map((row) => row.length));
}
