/**
 * Фигуры пиксельных спрайтов и единый контур силуэта.
 *
 * Фигура — это эллипс, прямоугольник или ломаная. Все координаты целочисленные:
 * ни одна фигура не подмешивает цвета по соседям, поэтому результат — честная
 * пиксельная сетка, а не сглаженный вектор.
 *
 * Контур делается одним проходом по силуэту: сначала все части заливаются
 * цветом контура, затем — на пиксель меньше — своими цветами. Благодаря этому
 * внешний контур получается единым, а внутренних чёрных швов на стыках частей
 * не остаётся.
 */

/** Точка в пикселях сетки. */
export interface Point {
  x: number;
  y: number;
}

/** Фигура спрайта. */
export type Part =
  | { kind: 'ellipse'; x: number; y: number; rx: number; ry: number }
  | { kind: 'rect'; x: number; y: number; w: number; h: number }
  | { kind: 'poly'; points: readonly Point[]; width: number };

/** Эллипс. */
export function ellipse(x: number, y: number, rx: number, ry: number): Part {
  return { kind: 'ellipse', x, y, rx, ry };
}

/** Прямоугольник. */
export function rect(x: number, y: number, w: number, h: number): Part {
  return { kind: 'rect', x, y, w, h };
}

/** Ломаная толщиной в пиксели. */
export function poly(points: readonly Point[], width: number): Part {
  return { kind: 'poly', points, width };
}

/** Заливает фигуру в холст. */
export function paintPart(
  canvas: { set(x: number, y: number, color: [number, number, number, number] | null): void },
  part: Part,
  color: [number, number, number, number] | null,
): void {
  if (part.kind === 'ellipse') {
    const { x, y, rx, ry } = part;
    if (rx <= 0 || ry <= 0) return;
    const x0 = Math.floor(x - rx);
    const x1 = Math.ceil(x + rx);
    const y0 = Math.floor(y - ry);
    const y1 = Math.ceil(y + ry);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = (px + 0.5 - x) / rx;
        const dy = (py + 0.5 - y) / ry;
        if (dx * dx + dy * dy <= 1) canvas.set(px, py, color);
      }
    }
    return;
  }

  if (part.kind === 'rect') {
    for (let j = 0; j < part.h; j++) {
      for (let i = 0; i < part.w; i++) canvas.set(part.x + i, part.y + j, color);
    }
    return;
  }

  for (let i = 0; i < part.points.length - 1; i++) {
    const a = part.points[i];
    const b = part.points[i + 1];
    thickLine(canvas, a.x, a.y, b.x, b.y, part.width, color);
  }
}

/** Линия толщиной в несколько пикселей: рисуется круглой «головкой» в каждой точке. */
export function thickLine(
  canvas: { set(x: number, y: number, color: [number, number, number, number] | null): void },
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
  color: [number, number, number, number] | null,
): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) * 2);
  const half = Math.max(0, Math.floor((width - 1) / 2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.round(x0 + (x1 - x0) * t);
    const y = Math.round(y0 + (y1 - y0) * t);
    for (let j = -half; j <= half; j++) {
      for (let k = -half; k <= half; k++) canvas.set(x + j, y + k, color);
    }
  }
}

/**
 * Рисует набор фигур в два прохода: контур силуэта, затем заливка.
 *
 * @param canvas холст
 * @param parts фигуры в порядке отрисовки
 * @param outline цвет контура
 * @param colors цвета заливки по индексу фигуры
 */
export function drawParts(
  canvas: {
    width: number;
    height: number;
    data: Uint8ClampedArray;
    set(x: number, y: number, color: [number, number, number, number] | null): void;
    get(x: number, y: number): [number, number, number, number] | null;
  },
  parts: readonly Part[],
  outline: [number, number, number, number] | null,
  colors: readonly ([number, number, number, number] | null)[],
): void {
  // Контур: все части целиком цветом контура.
  for (const part of parts) paintPart(canvas, part, outline);

  // Заливка: каждая часть на пиксель меньше, своим цветом.
  parts.forEach((part, index) => {
    paintPart(canvas, inset(part), colors[index] ?? null);
  });
}

/** Уменьшенная на пиксель копия фигуры: так заливка уходит внутрь контура. */
function inset(part: Part): Part {
  if (part.kind === 'ellipse') {
    return ellipse(part.x, part.y, part.rx - 1, part.ry - 1);
  }
  if (part.kind === 'rect') {
    return rect(part.x + 1, part.y + 1, part.w - 2, part.h - 2);
  }
  return part;
}
