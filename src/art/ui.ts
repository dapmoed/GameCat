/**
 * Пиксельные спрайты интерфейса: панели, кнопки, рамки шкал, иконки.
 *
 * Все спрайты живут на пиксельной сетке 270×480 (×2 к логическому полю
 * 540×960). Поэтому один пиксель спрайта = два логических пикселя игры:
 * кнопка 158×42 логических px — это ровно 79×21 пиксель сетки.
 *
 * Правила оформления:
 *   - контур чёрный, ровно один пиксель сетки;
 *   - фигура рисуется в два прохода: сначала силуэт цветом контура, затем тот
 *     же силуэт на пиксель меньше — внутренних чёрных швов не остаётся;
 *   - углы скруглены ступенчато, по пикселям: сглаживание сломало бы сетку;
 *   - в картинках нет ни текста, ни чисел: подписи рисует код игры.
 *
 * Размеры в сигнатурах функций — логические пиксели, как в `src/config/screen.ts`.
 */
import { PixelCanvas } from './pixel';
import type { Rgba } from './pixel';
import { MATERIALS, HUD_COLORS, EFFECT_COLORS, px } from './palette';

/**
 * Размер кнопки по умолчанию в логических px: 158×42 — это 79×21 пиксель сетки.
 *
 * Кнопку можно заказать любого размера: HUD рисует и большую кнопку крика, и
 * маленькую кнопку паузы.
 */
const BUTTON = { width: 158, height: 42 } as const;

/** Размер иконки в пикселях сетки: 24×24 логических px. */
const ICON = 12 as const;

/** Ступенька скругления угла: радиус углового квадрата в пикселях сетки. */
const CORNER = 2 as const;

/** Отступ выемки рамки шкалы: цвет полоски рисуется внутри, начиная с него. */
export const BAR_FRAME_INSET = 1 as const;

/** '#rrggbb' → [r, g, b, 255]. */
function toRgba(hex: string): Rgba {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
    255,
  ];
}

/** Готовые цвета интерфейса и материалов. */
const C = {
  outline: toRgba(HUD_COLORS.outline),
  text: toRgba(HUD_COLORS.text),
  panel: toRgba(HUD_COLORS.panel),
  panelShade: toRgba(HUD_COLORS.panelShade),
  health: toRgba(HUD_COLORS.health),
  bite: toRgba(EFFECT_COLORS.bite),
  xp: toRgba(HUD_COLORS.xp),
  cream: toRgba(MATERIALS.b),
  orange: toRgba(MATERIALS.f),
  orangeDark: toRgba(MATERIALS.d),
  pink: toRgba(MATERIALS.n),
  green: toRgba(MATERIALS.e),
  poison: toRgba(MATERIALS.G),
  poisonDark: toRgba(MATERIALS.H),
  grey: toRgba(MATERIALS.m),
  white: toRgba(MATERIALS.w),
  dark: toRgba(MATERIALS.p),
  spark: toRgba(MATERIALS.Y),
} satisfies Record<string, Rgba>;

/* ─────────────────────────── МАСКА ФИГУРЫ ─────────────────────────── */

/**
 * Растровая маска фигуры: попиксельно, без сглаживания.
 *
 * Маска нужна, чтобы контур и заливка считались от одного силуэта: если
 * считать их от разных фигур, между соседними деталями остаются чёрные швы.
 */
class Mask {
  readonly width: number;
  readonly height: number;
  private readonly cells: Uint8Array;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.cells = new Uint8Array(width * height);
  }

  /** Отмечает пиксель маски. */
  set(x: number, y: number): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    this.cells[y * this.width + x] = 1;
  }

  /** Убирает пиксель из маски. */
  clear(x: number, y: number): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    this.cells[y * this.width + x] = 0;
  }

  /** Пиксель входит в силуэт? */
  has(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false;
    return this.cells[y * this.width + x] === 1;
  }

  /** Прямоугольник в маске. */
  rect(x: number, y: number, w: number, h: number): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j);
  }

  /** Строка маски от x0 до x1 включительно. */
  span(y: number, x0: number, x1: number): void {
    for (let x = x0; x <= x1; x++) this.set(x, y);
  }

  /** Эллипс в маске: по тому же правилу, что и у `PixelCanvas.ellipse`. */
  ellipse(cx: number, cy: number, rx: number, ry: number): void {
    if (rx <= 0 || ry <= 0) return;
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y);
      }
    }
  }

  /** Нижний пиксель силуэта в колонке; -1, если колонка пуста. */
  bottomOf(x: number): number {
    for (let y = this.height - 1; y >= 0; y--) if (this.has(x, y)) return y;
    return -1;
  }
}

/**
 * Рисует фигуру по маске.
 *
 * Сначала проходим по краю силуэта и кладём контур, потом заливаем внутренние
 * пиксели — получается ровно один пиксель контура без внутренних швов.
 *
 * @param canvas холст
 * @param mask силуэт
 * @param fill цвет внутренности
 * @param outline цвет контура
 * @param dy сдвиг фигуры по вертикали, в пикселях сетки
 * @param clamp прижать фигуру к низу холста, а не обрезать её
 */
function paintMask(
  canvas: PixelCanvas,
  mask: Mask,
  fill: Rgba,
  outline: Rgba,
  dy = 0,
  clamp = false,
): void {
  for (let y = 0; y < mask.height; y++) {
    for (let x = 0; x < mask.width; x++) {
      if (!mask.has(x, y)) continue;
      const edge =
        !mask.has(x - 1, y) ||
        !mask.has(x + 1, y) ||
        !mask.has(x, y - 1) ||
        !mask.has(x, y + 1);
      let py = y + dy;
      if (py >= canvas.height) {
        if (!clamp) continue;
        py = canvas.height - 1;
      }
      canvas.set(x, py, edge ? outline : fill);
    }
  }
}

/**
 * Прямоугольник со ступенчато скруглёнными углами.
 *
 * Углы срезаются по диагонали на клетках, а не дугой: сглаженный угол размазал
 * бы пиксельную сетку и выглядел бы дырой в контуре.
 */
function roundedRectMask(width: number, height: number, radius: number): Mask {
  const mask = new Mask(width, height);
  mask.rect(0, 0, width, height);
  for (let cy = 0; cy < 2; cy++) {
    for (let cx = 0; cx < 2; cx++) {
      const ox = cx === 0 ? 0 : width - 1;
      const oy = cy === 0 ? 0 : height - 1;
      const sx = cx === 0 ? 1 : -1;
      const sy = cy === 0 ? 1 : -1;
      for (let j = 0; j < radius; j++) {
        for (let i = 0; i < radius; i++) {
          // Ступенька срезается по сумме смещений: чем дальше от угла, тем
          // меньше срезается.
          if (i + j < radius - 1) mask.clear(ox + sx * i, oy + sy * j);
        }
      }
    }
  }
  return mask;
}

/* ─────────────────────────── ПАНЕЛИ И КНОПКИ ─────────────────────────── */

/**
 * Панель интерфейса: светлая заливка, тёмная нижняя кромка, тёмная рамка.
 *
 * @param width ширина в логических px
 * @param height высота в логических px
 */
export function panelSprite(width: number, height: number): PixelCanvas {
  const w = Math.max(3, px(width));
  const h = Math.max(3, px(height));
  const canvas = new PixelCanvas(w, h);
  const mask = roundedRectMask(w, h, CORNER);

  paintMask(canvas, mask, C.panel, C.text);

  // Нижняя кромка темнее: панель читается объёмной, а не плоской заливкой.
  for (let x = 0; x < w; x++) {
    const bottom = mask.bottomOf(x);
    if (bottom > 0) canvas.set(x, bottom - 1, C.panelShade);
  }

  return canvas;
}

/**
 * Кнопка: та же рамка, что у панели, но фон темнее.
 *
 * В нажатом состоянии фон ещё темнее, а рамка сдвинута на пиксель вниз — так
 * кнопка выглядит утопленной. Подпись в картинку не входит: текст рисует код.
 *
 * @param label подпись кнопки (рисуется кодом, не спрайтом)
 * @param pressed нажатое состояние
 * @param width ширина в логических px
 * @param height высота в логических px
 */
export function buttonSprite(
  label: string,
  pressed: boolean,
  width: number = BUTTON.width,
  height: number = BUTTON.height,
): PixelCanvas {
  // Параметр нужен вызывающему коду, но в картинку подпись не попадает.
  void label;

  const w = Math.max(3, px(width));
  const h = Math.max(3, px(height));
  const canvas = new PixelCanvas(w, h);
  const mask = roundedRectMask(w, h, CORNER);

  if (pressed) {
    // Рамка уходит на пиксель вниз: верхний ряд освобождается, кнопка
    // выглядит утопленной. Низ прижат к холсту, чтобы рамка не обрезалась.
    paintMask(canvas, mask, C.grey, C.text, 1, true);
    // Тень сверху: у нажатой кнопки блик уходит вниз.
    canvas.rect(2, 2, Math.max(0, w - 4), 1, C.text);
  } else {
    paintMask(canvas, mask, C.panelShade, C.text);
    // Блик сверху и тень снизу — кнопка читается объёмной.
    canvas.rect(2, 1, Math.max(0, w - 4), 1, C.panel);
    canvas.rect(2, h - 2, Math.max(0, w - 4), 1, C.text);
  }

  return canvas;
}

/**
 * Рамка полоски состояния: тёмная обводка в один пиксель и пустота внутри.
 *
 * Внутри рамки ничего нет — цвет полоски и её долю рисует код поверх, начиная
 * с отступа `BAR_FRAME_INSET`.
 *
 * @param width ширина в логических px
 * @param height высота в логических px
 */
export function barFrameSprite(width: number, height: number): PixelCanvas {
  const w = Math.max(3, px(width));
  const h = Math.max(3, px(height));
  const canvas = new PixelCanvas(w, h);
  // Углы у полоски прямые: любая выемка съела бы часть заливки полоски.
  canvas.frame(0, 0, w, h, null, C.text);
  return canvas;
}

/* ─────────────────────────── ИКОНКИ УЛУЧШЕНИЙ ─────────────────────────── */

/** Идентификатор улучшения. */
export type UpgradeId =
  | 'health'
  | 'stomach'
  | 'paws'
  | 'hide'
  | 'gut'
  | 'sense'
  | 'luck'
  | 'accuracy'
  | 'voice'
  | 'laser';

/** Все улучшения по порядку показа на экране выбора. */
export const UPGRADE_IDS: readonly UpgradeId[] = [
  'health',
  'stomach',
  'paws',
  'hide',
  'gut',
  'sense',
  'luck',
  'accuracy',
  'voice',
  'laser',
];

/** Здоровье: красный крест. */
function healthIcon(): PixelCanvas {
  const canvas = new PixelCanvas(ICON, ICON);
  const mask = new Mask(ICON, ICON);
  mask.rect(5, 1, 3, 10);
  mask.rect(1, 5, 10, 3);
  paintMask(canvas, mask, C.health, C.outline);
  return canvas;
}

/** Сытость: миска с едой. */
function stomachIcon(): PixelCanvas {
  const canvas = new PixelCanvas(ICON, ICON);
  const bowl = new Mask(ICON, ICON);
  bowl.span(5, 2, 9);
  bowl.span(6, 2, 9);
  bowl.span(7, 3, 8);
  bowl.span(8, 3, 8);
  bowl.span(9, 4, 7);
  bowl.span(10, 4, 7);
  paintMask(canvas, bowl, C.cream, C.outline);

  const food = new Mask(ICON, ICON);
  food.span(1, 5, 6);
  food.span(2, 4, 7);
  food.span(3, 3, 8);
  food.span(4, 3, 8);
  paintMask(canvas, food, C.orange, C.outline);
  // Нижний ряд еды сливается с краем миски: разделяет их чёрная полоска рамки.
  canvas.rect(3, 4, 6, 1, C.orange);
  return canvas;
}

/** Лапы: отпечаток лапы с тремя пальцами и подушечкой. */
function pawsIcon(): PixelCanvas {
  const canvas = new PixelCanvas(ICON, ICON);
  const mask = new Mask(ICON, ICON);
  mask.rect(0, 2, 3, 3);
  mask.rect(4, 1, 3, 3);
  mask.rect(8, 2, 3, 3);
  mask.ellipse(6, 8, 4, 3);
  paintMask(canvas, mask, C.pink, C.outline);
  return canvas;
}

/** Шкура: щит. */
function hideIcon(): PixelCanvas {
  const canvas = new PixelCanvas(ICON, ICON);
  const mask = new Mask(ICON, ICON);
  mask.span(1, 2, 9);
  mask.span(2, 2, 9);
  mask.span(3, 2, 9);
  mask.span(4, 3, 8);
  mask.span(5, 3, 8);
  mask.span(6, 4, 7);
  mask.span(7, 4, 7);
  mask.span(8, 5, 6);
  mask.span(9, 5, 6);
  paintMask(canvas, mask, C.grey, C.outline);
  // Блик на левой кромке щита.
  canvas.rect(3, 2, 1, 3, C.cream);
  return canvas;
}

/** Желудок: склянка с зелёным зельем. */
function gutIcon(): PixelCanvas {
  const canvas = new PixelCanvas(ICON, ICON);
  const flask = new Mask(ICON, ICON);
  flask.rect(4, 4, 4, 2);
  flask.ellipse(6, 8, 4, 3);
  paintMask(canvas, flask, C.poison, C.outline);

  const cork = new Mask(ICON, ICON);
  cork.rect(4, 1, 4, 4);
  paintMask(canvas, cork, C.orangeDark, C.outline);

  // Блик на стекле.
  canvas.rect(3, 7, 1, 2, C.cream);
  return canvas;
}

/** Чутьё: глаз. */
function senseIcon(): PixelCanvas {
  const canvas = new PixelCanvas(ICON, ICON);
  const eye = new Mask(ICON, ICON);
  eye.span(2, 4, 7);
  eye.span(3, 3, 8);
  eye.span(4, 2, 9);
  eye.span(5, 2, 9);
  eye.span(6, 2, 9);
  eye.span(7, 3, 8);
  eye.span(8, 4, 7);
  paintMask(canvas, eye, C.white, C.outline);

  // Радужка и зрачок лежат целиком внутри глаза и не задевают контур.
  canvas.ellipse(5.5, 5, 2, 2, C.green);
  canvas.ellipse(5.5, 5, 1, 1, C.dark);
  // Блик в зрачке.
  canvas.set(5, 4, C.white);
  return canvas;
}

/** Удача: клевер из четырёх листьев. */
function luckIcon(): PixelCanvas {
  const canvas = new PixelCanvas(ICON, ICON);
  const leaves: [number, number][] = [
    [3, 3],
    [8, 3],
    [3, 8],
    [8, 8],
  ];
  for (const [cx, cy] of leaves) {
    const leaf = new Mask(ICON, ICON);
    leaf.ellipse(cx, cy, 2, 2);
    paintMask(canvas, leaf, C.poison, C.outline);
  }
  // Стебель — тонкая линия, без контура: линия в один пиксель иначе стала бы
  // сплошной чёрной полосой.
  canvas.rect(5, 9, 2, 3, C.poisonDark);
  return canvas;
}

/** Меткость: мишень. */
function accuracyIcon(): PixelCanvas {
  const canvas = new PixelCanvas(ICON, ICON);
  const disc = new Mask(ICON, ICON);
  disc.ellipse(6, 6, 5, 5);
  paintMask(canvas, disc, C.white, C.outline);
  // Кольца мишени: белый, красный, белый и красный центр.
  canvas.ellipse(6, 6, 3, 3, C.health);
  canvas.ellipse(6, 6, 2, 2, C.white);
  canvas.ellipse(6, 6, 1, 1, C.health);
  return canvas;
}

/** Голос: нота. */
function voiceIcon(): PixelCanvas {
  const canvas = new PixelCanvas(ICON, ICON);
  const note = new Mask(ICON, ICON);
  note.ellipse(4, 9, 2, 2);
  note.rect(5, 2, 3, 8);
  note.span(2, 8, 11);
  note.span(3, 9, 11);
  note.span(4, 9, 11);
  note.span(5, 10, 11);
  paintMask(canvas, note, C.xp, C.outline);
  return canvas;
}

/** Лазер: глаз и широкий луч. */
function laserIcon(): PixelCanvas {
  const canvas = new PixelCanvas(ICON, ICON);
  const eye = new Mask(ICON, ICON);
  eye.ellipse(3, 6, 2, 2);
  paintMask(canvas, eye, C.white, C.outline);
  canvas.ellipse(3, 6, 1, 1, C.green);
  canvas.set(3, 6, C.dark);

  const beam = new Mask(ICON, ICON);
  beam.rect(6, 4, 5, 4);
  paintMask(canvas, beam, C.spark, C.outline);
  // Луч выходит из глаза: убираем его левый контур, иначе шов в два пикселя.
  canvas.rect(6, 5, 1, 2, C.spark);

  // Два штриха разгона по краям луча.
  canvas.rect(6, 2, 2, 1, C.spark);
  canvas.rect(8, 9, 2, 1, C.spark);
  return canvas;
}

/** Сборка иконок улучшений. */
const UPGRADE_ICONS: Record<UpgradeId, () => PixelCanvas> = {
  health: healthIcon,
  stomach: stomachIcon,
  paws: pawsIcon,
  hide: hideIcon,
  gut: gutIcon,
  sense: senseIcon,
  luck: luckIcon,
  accuracy: accuracyIcon,
  voice: voiceIcon,
  laser: laserIcon,
};

/**
 * Иконка улучшения.
 *
 * @param id улучшение
 */
export function upgradeIconSprite(id: UpgradeId): PixelCanvas {
  return UPGRADE_ICONS[id]();
}

/* ─────────────────────────── ИКОНКИ СПОСОБНОСТЕЙ ─────────────────────────── */

/** Вид способности. */
export type AbilityKind = 'ball' | 'yell' | 'laser';

/** Все способности по порядку получения. */
export const ABILITY_KINDS: readonly AbilityKind[] = ['ball', 'yell', 'laser'];

/** Клубок пряжи. */
function ballIcon(): PixelCanvas {
  const canvas = new PixelCanvas(ICON, ICON);
  const ball = new Mask(ICON, ICON);
  ball.ellipse(6, 6, 4, 4);
  paintMask(canvas, ball, C.orange, C.outline);
  // Кольцо пряжи и свободный конец нити.
  canvas.ellipse(6, 6, 3, 3, C.orangeDark);
  canvas.ellipse(6, 6, 2, 2, C.orange);
  canvas.line(8, 9, 10, 11, C.orangeDark);
  return canvas;
}

/** Мяу: раскрытая пасть и звуковые линии. */
function yellIcon(): PixelCanvas {
  const canvas = new PixelCanvas(ICON, ICON);
  const mouth = new Mask(ICON, ICON);
  mouth.span(5, 2, 6);
  mouth.span(6, 1, 7);
  mouth.span(7, 1, 7);
  mouth.span(8, 2, 6);
  mouth.span(9, 3, 5);
  paintMask(canvas, mouth, C.pink, C.outline);

  // Язык и два зуба.
  canvas.rect(3, 7, 3, 1, C.bite);
  canvas.rect(3, 6, 1, 1, C.white);
  canvas.rect(5, 6, 1, 1, C.white);

  // Звуковые линии.
  canvas.line(8, 3, 10, 1, C.grey);
  canvas.line(9, 5, 11, 3, C.grey);
  canvas.line(8, 7, 10, 5, C.grey);
  return canvas;
}

/** Лазер: круглый глаз, луч и вспышка на его конце. */
function laserAbilityIcon(): PixelCanvas {
  const canvas = new PixelCanvas(ICON, ICON);
  const eye = new Mask(ICON, ICON);
  eye.ellipse(3, 6, 2, 2);
  paintMask(canvas, eye, C.white, C.outline);
  canvas.ellipse(3, 6, 1, 1, C.green);
  canvas.set(3, 6, C.dark);

  const beam = new Mask(ICON, ICON);
  beam.rect(6, 5, 4, 3);
  paintMask(canvas, beam, C.health, C.outline);
  // Луч выходит из глаза: убираем его левый контур, иначе шов в два пикселя.
  canvas.rect(6, 6, 1, 1, C.health);

  // Вспышка на конце луча.
  canvas.set(10, 4, C.spark);
  canvas.set(11, 6, C.spark);
  canvas.set(10, 8, C.spark);
  return canvas;
}

/** Сборка иконок способностей. */
const ABILITY_ICONS: Record<AbilityKind, () => PixelCanvas> = {
  ball: ballIcon,
  yell: yellIcon,
  laser: laserAbilityIcon,
};

/**
 * Иконка способности.
 *
 * @param kind способность
 */
export function abilityIconSprite(kind: AbilityKind): PixelCanvas {
  return ABILITY_ICONS[kind]();
}
