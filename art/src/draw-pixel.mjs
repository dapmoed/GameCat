/**
 * Пиксельные примитивы для спрайтов.
 *
 * Все координаты целочисленные: ни одна фигура не смешивает цвета по соседям,
 * поэтому результат — честная пиксельная сетка, а не сглаженный вектор.
 *
 * Приём оформления: сначала все части силуэта заливаются цветом контура,
 * затем те же части — на пиксель меньше — заливаются своим цветом. Внешний
 * контур получается единым и без внутренних чёрных швов.
 */

/** Фигура: эллипс, прямоугольник или ломаная. */
export function ellipse(x, y, rx, ry, color) {
  return { kind: 'ellipse', x, y, rx, ry, color };
}

/** Прямоугольник. */
export function rect(x, y, w, h, color) {
  return { kind: 'rect', x, y, w, h, color };
}

/** Ломаная: точки и толщина линии. */
export function poly(points, width, color) {
  return { kind: 'poly', points, width, color };
}

/** Заливает фигуру в холст. */
export function paint(canvas, shape) {
  if (shape.kind === 'ellipse') {
    const { x, y, rx, ry } = shape;
    const x0 = Math.floor(x - rx);
    const x1 = Math.ceil(x + rx);
    const y0 = Math.floor(y - ry);
    const y1 = Math.ceil(y + ry);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = (px + 0.5 - x) / rx;
        const dy = (py + 0.5 - y) / ry;
        if (dx * dx + dy * dy <= 1) canvas.set(px, py, shape.color);
      }
    }
    return;
  }

  if (shape.kind === 'rect') {
    for (let j = 0; j < shape.h; j++) {
      for (let i = 0; i < shape.w; i++) canvas.set(shape.x + i, shape.y + j, shape.color);
    }
    return;
  }

  if (shape.kind === 'poly') {
    for (let i = 0; i < shape.points.length - 1; i++) {
      const [x0, y0] = shape.points[i];
      const [x1, y1] = shape.points[i + 1];
      thickLine(canvas, x0, y0, x1, y1, shape.width, shape.color);
    }
    return;
  }
}

/** Рисует фигуру, уменьшенную на пиксель: так получается заливка внутри контура. */
function paintInset(canvas, shape) {
  if (shape.kind === 'ellipse') {
    if (shape.rx < 1 || shape.ry < 1) return;
    paint(canvas, ellipse(shape.x, shape.y, shape.rx - 1, shape.ry - 1, shape.color));
    return;
  }
  if (shape.kind === 'rect') {
    if (shape.w < 2 || shape.h < 2) return;
    paint(canvas, rect(shape.x + 1, shape.y + 1, shape.w - 2, shape.h - 2, shape.color));
    return;
  }
  paint(canvas, shape);
}

/**
 * Рисует набор фигур в два прохода: контур силуэта, затем заливка.
 *
 * @param {import('./canvas.mjs').PixelCanvas} canvas холст
 * @param {object[]} shapes фигуры в порядке отрисовки
 * @param {number[]} outline цвет контура
 */
export function drawParts(canvas, shapes, outline) {
  const filled = shapes.map((shape) => ({ ...shape, color: outline }));
  for (const shape of filled) paint(canvas, shape);
  for (const shape of shapes) paintInset(canvas, shape);
}

/** Линия толщиной в несколько пикселей: рисуется круглой «головкой» в каждой точке. */
export function thickLine(canvas, x0, y0, x1, y1, width, color) {
  const steps = Math.max(
    1,
    Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) * 2,
  );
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

/** Заливает эллипс по центру, без сглаживания. */
export function fillEllipse(canvas, cx, cy, rx, ry, color) {
  paint(canvas, ellipse(cx, cy, rx, ry, color));
}

/** Заливает прямоугольник. */
export function fillRect(canvas, x, y, w, h, color) {
  paint(canvas, rect(x, y, w, h, color));
}

/** Рисует линию толщиной в пиксель. */
export function drawLine(canvas, x0, y0, x1, y1, color) {
  thickLine(canvas, x0, y0, x1, y1, 1, color);
}

/**
 * Симметрично зеркалит фигуру относительно вертикальной оси.
 *
 * @param {object} shape фигура
 * @param {number} axis ось зеркала в пикселях
 * @returns {object} зеркальная фигура
 */
export function mirror(shape, axis) {
  if (shape.kind === 'ellipse') return ellipse(axis * 2 - shape.x, shape.y, shape.rx, shape.ry, shape.color);
  if (shape.kind === 'rect') {
    return rect(axis * 2 - shape.x - shape.w, shape.y, shape.w, shape.h, shape.color);
  }
  return poly(
    shape.points.map(([x, y]) => [axis * 2 - x, y]),
    shape.width,
    shape.color,
  );
}
