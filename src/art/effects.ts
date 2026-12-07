/**
 * Пиксельные спрайты игровых эффектов.
 *
 * Все эффекты рисуются на той же сетке, что и игровой слой: 270×480, один
 * пиксель сетки = два логических пикселя игры. Размеры ниже взяты из
 * `src/config/effects.ts` (длительность) и `src/game/effects.ts` (слой),
 * поэтому картинка эффекта совпадает с тем, что уже рисует игра.
 *
 * Правила оформления:
 *   - контур тёмно-коричневый, ровно один пиксель сетки: сначала силуэт
 *     цветом контура, затем те же фигуры на пиксель меньше;
 *   - контур ставится только «объектным» спрайтам (звёзды, значки, метки) —
 *     у светящихся вспышек и ореолов он только съедал бы форму;
 *   - ничего не сглаживается: каждая фигура ложится целыми пикселями;
 *   - в спрайтах нет ни текста, ни чисел: надписи рисует HUD.
 */
import { PixelCanvas } from './pixel';
import type { Rgba } from './pixel';
import { MATERIALS, EFFECT_COLORS, HUD_COLORS, GRID, px } from './palette';

/** '#rrggbb' → [r, g, b, a]. */
function toRgba(hex: string, alpha = 255): Rgba {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
    alpha,
  ];
}

/** Готовые цвета эффектов. */
const OUTLINE = toRgba(HUD_COLORS.outline);
const BITE = toRgba(EFFECT_COLORS.bite);
const BUFF = toRgba(EFFECT_COLORS.buff);
const MISS = toRgba(EFFECT_COLORS.miss);
const BADGE_BUFF = toRgba(HUD_COLORS.buff);
const LIGHT = toRgba(MATERIALS.x);
const WHITE = toRgba(MATERIALS.w);

/** Прозрачная зелёная пелена отравления: 40 из 255 ≈ 0,16. */
const POISON_VEIL = toRgba(EFFECT_COLORS.poison, 40);

/**
 * Кольцо по расстоянию до центра.
 *
 * @param canvas холст
 * @param cx центр по X
 * @param cy центр по Y
 * @param radius внешний радиус, пиксели сетки
 * @param thickness толщина кольца, пиксели сетки
 * @param color цвет кольца
 */
function ring(
  canvas: PixelCanvas,
  cx: number,
  cy: number,
  radius: number,
  thickness: number,
  color: Rgba,
): void {
  const outer = radius;
  const inner = radius - thickness;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance <= outer && distance >= inner) canvas.set(x, y, color);
    }
  }
}

/**
 * Обводит фигуру чёрным контуром в один пиксель сетки.
 *
 * Сначала кладётся силуэт (фигура плюс один пиксель во все стороны), затем
 * сама фигура — так чёрного шва внутри не остаётся.
 *
 * @param shape фигура, уже покрашенная в свой цвет
 * @param color цвет контура
 */
function withOutline(shape: PixelCanvas, color: Rgba = OUTLINE): PixelCanvas {
  const out = new PixelCanvas(shape.width + 2, shape.height + 2);
  for (let y = 0; y < shape.height; y++) {
    for (let x = 0; x < shape.width; x++) {
      if (!shape.get(x, y)) continue;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          out.set(x + 1 + dx, y + 1 + dy, color);
        }
      }
    }
  }
  out.blit(shape, 1, 1);
  return out;
}

/**
 * Пятиконечная звезда: многоугольник с чередующимися радиусами.
 *
 * @param canvas холст
 * @param cx центр по X
 * @param cy центр по Y
 * @param outer внешний радиус, пиксели сетки
 * @param inner внутренний радиус, пиксели сетки
 * @param color цвет звезды
 */
function star(
  canvas: PixelCanvas,
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  color: Rgba,
): void {
  const points: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]);
  }
  const x0 = Math.floor(cx - outer - 1);
  const x1 = Math.ceil(cx + outer + 1);
  const y0 = Math.floor(cy - outer - 1);
  const y1 = Math.ceil(cy + outer + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px0 = x + 0.5;
      const py0 = y + 0.5;
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i];
        const [xj, yj] = points[j];
        if (yi > py0 !== yj > py0) {
          const cut = ((xj - xi) * (py0 - yi)) / (yj - yi) + xi;
          if (px0 < cut) inside = !inside;
        }
      }
      if (inside) canvas.set(x, y, color);
    }
  }
}

/* ───────────────────────────── ЭФФЕКТЫ ───────────────────────────── */

/**
 * Вспышка укуса: рваное кольцо вокруг точки схватки.
 *
 * Триггер: кот догнал цель и укусил её. Длительность: 0,25 с (`EFFECTS.bite`).
 * Слой: поверх врага и кота, чтобы вспышку было видно над обоими.
 * Размер: радиус 14 логических px = 7 пикселей сетки, холст 15×15.
 *
 * @returns спрайт вспышки, центрированный в своём холсте
 */
export function biteSprite(): PixelCanvas {
  const radius = px(14);
  const size = radius * 2 + 1;
  const canvas = new PixelCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  // Рваный край: восемь секторов, у каждого свой сдвиг радиуса.
  const jitter = [0.4, -0.3, 0.5, -0.2, 0.3, -0.4, 0.2, -0.5];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance < radius - 1.4 || distance > radius + 1.4) continue;
      const angle = Math.atan2(dy, dx);
      const sector = Math.floor(((angle + Math.PI) / (Math.PI * 2)) * 8) % 8;
      if (Math.abs(distance - (radius + jitter[sector])) <= 1.1) {
        canvas.set(x, y, BITE);
      }
    }
  }
  return canvas;
}

/**
 * Промах: тонкое серое кольцо в точке нажатия.
 *
 * Триггер: нажатие на пустой пол. Длительность: 0,4 с (`EFFECTS.miss`).
 * Слой: поверх поля.
 * Размер: радиус 8 логических px = 4 пикселя сетки, холст 9×9.
 *
 * @returns спрайт метки промаха, центрированный в своём холсте
 */
export function missSprite(): PixelCanvas {
  const radius = px(8);
  const size = radius * 2 + 1;
  const canvas = new PixelCanvas(size, size);
  ring(canvas, size / 2, size / 2, radius, 1, MISS);
  return canvas;
}

/**
 * Урон коту: красное кольцо вокруг кота.
 *
 * Триггер: враг укусил кота. Длительность: 0,4 с (`EFFECTS.hurt`).
 * Слой: поверх кота.
 * Размер: радиус 34 логических px = 17 пикселей сетки, толщина 2 пикселя
 * сетки, холст 35×35.
 *
 * @returns спрайт кольца урона, центрированный в своём холсте
 */
export function hurtRingSprite(): PixelCanvas {
  const radius = px(34);
  const size = radius * 2 + 1;
  const canvas = new PixelCanvas(size, size);
  ring(canvas, size / 2, size / 2, radius, 2, BITE);
  return canvas;
}

/**
 * Отравление: зелёная пелена по всему полю.
 *
 * Триггер: кот съел ядовитого врага. Длительность: 1,2 с (`EFFECTS.poison`).
 * Слой: поверх всего поля.
 * Размер: вся сетка 270×480, альфа 40 (≈0,16).
 *
 * @returns холст-пелена на размер игрового поля
 */
export function poisonVeilSprite(): PixelCanvas {
  const canvas = new PixelCanvas(GRID.width, GRID.height);
  canvas.rect(0, 0, GRID.width, GRID.height, POISON_VEIL);
  return canvas;
}

/**
 * Подбор предмета: четыре расходящихся луча из центра.
 *
 * Триггер: нажатие на скрытый предмет. Длительность: около 0,5 с.
 * Слой: поверх предмета.
 * Размер: длина луча 12 логических px = 6 пикселей сетки, холст 13×13.
 *
 * @returns спрайт вспышки подбора, центрированный в своём холсте
 */
export function pickupSprite(): PixelCanvas {
  const radius = px(12);
  const size = radius * 2 + 1;
  const canvas = new PixelCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  // Четыре луча по диагоналям: ближе к центру — по ширине, дальше — тоньше.
  const directions: Array<[number, number]> = [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];
  for (const [dx, dy] of directions) {
    for (let step = 1; step <= radius; step++) {
      const wide = step <= 2;
      canvas.set(cx + dx * step - 0.5, cy + dy * step - 0.5, BUFF);
      if (wide) {
        canvas.set(cx + dx * step - 0.5, cy + dy * (step - 1) - 0.5, BUFF);
        canvas.set(cx + dx * (step - 1) - 0.5, cy + dy * step - 0.5, BUFF);
      }
    }
  }
  canvas.set(cx - 0.5, cy - 0.5, LIGHT);
  return canvas;
}

/**
 * Оглушение: три звёздочки над головой врага.
 *
 * Триггер: крик кота попал по врагу. Длительность: 3 с (`ABILITIES.yell.stunTime`).
 * Слой: поверх врага.
 * Размер: звезда 10 логических px = 5 пикселей сетки, холст 39×15.
 *
 * @returns спрайт звёздочек оглушения
 */
export function stunStarsSprite(): PixelCanvas {
  const radius = px(10);
  const inner = Math.max(1, Math.round(radius * 0.42));
  const span = radius * 2 + 1;
  const gap = 2;
  const shape = new PixelCanvas(span * 3 + gap * 2, span + 2);
  for (let i = 0; i < 3; i++) {
    const cx = radius + i * (span + gap);
    const cy = i === 1 ? radius : radius + 1;
    star(shape, cx, cy, radius, inner, BUFF);
    shape.set(cx, cy, LIGHT);
  }
  return withOutline(shape);
}

/**
 * Лазер: белое ядро с жёлтым ореолом.
 *
 * Триггер: пожилой кот выжигает врага глазами-лазерами.
 * Длительность: 0,35 с (`EFFECTS.laser`).
 * Слой: поверх поля у цели.
 * Размер: ореол 12 логических px = 6 пикселей сетки, холст 13×13.
 *
 * @returns спрайт вспышки лазера, центрированный в своём холсте
 */
export function laserBurstSprite(): PixelCanvas {
  const radius = px(12);
  const size = radius * 2 + 1;
  const canvas = new PixelCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  canvas.ellipse(cx, cy, radius, radius, BUFF);
  canvas.ellipse(cx, cy, radius / 2.6, radius / 2.6, WHITE);
  return canvas;
}

/**
 * Крик: два концентрических кольца вокруг кота.
 *
 * Триггер: нажатие на кнопку «Мяу!». Длительность: 0,6 с (`EFFECTS.yell`).
 * Слой: поверх кота.
 * Размер: внешний радиус 60 логических px = 30 пикселей сетки, холст 61×61.
 *
 * @returns спрайт колец крика, центрированный в своём холсте
 */
export function yellRingSprite(): PixelCanvas {
  const outer = px(60);
  const size = outer * 2 + 1;
  const canvas = new PixelCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  ring(canvas, cx, cy, outer, 1, BUFF);
  ring(canvas, cx, cy, Math.round(outer * 0.65), 1, BUFF);
  return canvas;
}

/**
 * Метка цели: угловые скобки вокруг врага.
 *
 * Триггер: враг стоит в очереди на бросок. Длительность: пока в очереди.
 * Слой: поверх врага.
 * Размер: 40 логических px = 20 пикселей сетки, холст 22×22.
 *
 * @returns спрайт метки цели, центрированный в своём холсте
 */
export function targetMarkSprite(): PixelCanvas {
  const box = px(40);
  const shape = new PixelCanvas(box, box);
  const arm = Math.round(box * 0.3);
  const last = box - 1;
  // Угловые скобки: горизонталь и вертикаль в каждом углу квадрата.
  for (let i = 0; i < arm; i++) {
    shape.set(i, 0, WHITE);
    shape.set(0, i, WHITE);
    shape.set(last - i, 0, WHITE);
    shape.set(last, i, WHITE);
    shape.set(i, last, WHITE);
    shape.set(0, last - i, WHITE);
    shape.set(last - i, last, WHITE);
    shape.set(last, last - i, WHITE);
  }
  return withOutline(shape);
}

/**
 * Метка броска: четыре коротких штриха по диагонали.
 *
 * Триггер: клубок готов — сюда можно кинуть. Длительность: пока клубок готов.
 * Слой: поверх врага.
 * Размер: 32 логических px = 16 пикселей сетки, холст 18×18.
 *
 * @returns спрайт метки броска, центрированный в своём холсте
 */
export function ballMarkSprite(): PixelCanvas {
  const box = px(32);
  const shape = new PixelCanvas(box, box);
  // Четыре коротких штриха у углов, каждый вдоль диагонали к центру.
  const offset = 2;
  const length = 2;
  const corners: Array<[number, number, number, number]> = [
    [offset, offset, 1, 1],
    [box - 1 - offset, offset, -1, 1],
    [offset, box - 1 - offset, 1, -1],
    [box - 1 - offset, box - 1 - offset, -1, -1],
  ];
  for (const [x0, y0, dx, dy] of corners) {
    for (let i = 0; i < length; i++) {
      shape.set(x0 + dx * i, y0 + dy * i, BUFF);
    }
  }
  return withOutline(shape);
}

/**
 * Смена возраста: расходящееся кольцо и круг в центре.
 *
 * Триггер: кот сменил возраст. Длительность: 1,6 с (`EFFECTS.age`).
 * Слой: поверх поля.
 * Размер: 40 логических px = 20 пикселей сетки, холст 41×41.
 *
 * @returns спрайт вспышки смены возраста, центрированный в своём холсте
 */
export function ageBurstSprite(): PixelCanvas {
  const radius = px(40);
  const size = radius * 2 + 1;
  const canvas = new PixelCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  ring(canvas, cx, cy, radius, 1, LIGHT);
  canvas.ellipse(cx, cy, radius * 0.3, radius * 0.3, LIGHT);
  return canvas;
}

/**
 * Смена комнаты: горизонтальная полоса через весь экран.
 *
 * Триггер: кот перешёл в другую комнату. Длительность: 1,6 с (`EFFECTS.room`).
 * Слой: поверх поля.
 * Размер: во всю ширину сетки 270 пикселей, высота 6 пикселей сетки.
 *
 * @returns полоса-«шторка» на всю ширину поля
 */
export function roomWipeSprite(): PixelCanvas {
  const height = 6;
  const canvas = new PixelCanvas(GRID.width, height);
  canvas.rect(0, 0, GRID.width, height, LIGHT);
  return canvas;
}

/** Вид значка баффа. */
export type BuffBadgeKind = 'haste' | 'full' | 'doubleXp';

/**
 * Значок баффа в HUD.
 *
 * Триггер: бафф активен. Длительность: пока бафф активен.
 * Слой: поверх панели HUD, поверх иконок предметов.
 * Размер: 16 логических px = 8 пикселей сетки, холст 8×8.
 *
 * Значок на 8 пикселях сетки не влезает контур в один пиксель, поэтому здесь
 * контур — это тёмная «тарелка» под знаком: сначала силуэт цветом контура,
 * затем сам знак на пиксель меньше.
 *
 * @param kind вид баффа: ускорение, сытость, двойной опыт
 * @returns спрайт значка
 */
export function buffBadgeSprite(kind: BuffBadgeKind): PixelCanvas {
  const box = px(16);
  const canvas = new PixelCanvas(box, box);
  const center = (box - 1) / 2;

  // Тёмная подложка-тарелка: она же контур знака.
  canvas.ellipse(center, center, box / 2 - 0.5, box / 2 - 0.5, OUTLINE);

  if (kind === 'haste') {
    // Молния.
    const bolt = [
      '...x..',
      '..xx..',
      '..xx..',
      '.xxx..',
      'bbbb..',
      '.xx...',
      'xx....',
    ];
    canvas.stamp(1, 1, bolt, { b: BADGE_BUFF, x: LIGHT });
  }

  if (kind === 'full') {
    // Тарелка с едой: жёлтый круг и светлая середина.
    canvas.ellipse(center, center, 2.5, 2.5, BADGE_BUFF);
    canvas.ellipse(center, center, 1.5, 1.5, LIGHT);
  }

  if (kind === 'doubleXp') {
    // Две звёздочки: двойной опыт.
    const sparkle = ['.x.', 'xxx', '.x.'];
    canvas.stamp(1, 2, sparkle, { x: BADGE_BUFF });
    canvas.stamp(4, 3, sparkle, { x: BADGE_BUFF });
  }

  return canvas;
}
