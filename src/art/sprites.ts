/**
 * Пиксельные спрайты GameCat.
 *
 * Спрайты рисуются на сетке игрового слоя 270×480 — это вдвое мельче
 * логического поля 540×960, поэтому один пиксель сетки равен двум логическим.
 * Пропорции взяты из нынешней игры (`src/config/`, `src/render/`): кот и враги
 * занимают на поле столько же места, сколько занимали раньше.
 *
 * Оформление:
 *   - контур чёрный, ровно один пиксель сетки, одинаковой толщины везде;
 *   - силуэт важнее деталей: у мыши ухо и хвост, у таракана плоское вытянутое
 *     тело, у ядовитой мыши горбатая спина и зубы;
 *   - объект строится в два прохода: сначала силуэт цветом контура, затем те
 *     же части на пиксель меньше — внутренних чёрных швов не остаётся;
 *   - ничего не сглаживается: каждая фигура ложится целыми пикселями.
 */
import { PixelCanvas } from './pixel';
import type { Rgba } from './pixel';
import { drawParts, ellipse, poly } from './draw';
import type { Part } from './draw';
import { PALETTE } from '../config/palette';
import { ROOM_IDS } from '../config/rooms';
import type { RoomId } from '../config/rooms';

/** Готовые цвета материалов. */
const C = {
  o: toRgba(PALETTE.cat.pupil),
  f: toRgba(PALETTE.cat.fur),
  d: toRgba(PALETTE.cat.stripe),
  b: toRgba(PALETTE.cat.belly),
  m: toRgba(PALETTE.cat.muzzle),
  n: toRgba(PALETTE.cat.nose),
  e: toRgba(PALETTE.cat.eye),
  p: toRgba(PALETTE.cat.pupil),
  g: toRgba(PALETTE.enemies.mouse),
  h: toRgba('#77828f'),
  /** Светлый низ грызуна. */
  L: toRgba('#e4eaf2'),
  G: toRgba(PALETTE.enemies.poison),
  H: toRgba('#2b7a2c'),
  c: toRgba(PALETTE.enemies.cockroach),
  k: toRgba('#5f2c0f'),
  Y: toRgba(PALETTE.enemies.boost),
  Z: toRgba('#a8841a'),
  F: toRgba(PALETTE.enemies.full),
  K: toRgba('#1e4f9c'),
  r: toRgba(PALETTE.enemies.gold),
  t: toRgba('#9c7418'),
  R: toRgba(PALETTE.enemies.rat),
  T: toRgba('#2b2632'),
  w: toRgba(PALETTE.badges.skull),
  x: toRgba(PALETTE.items.glint),
} satisfies Record<string, Rgba>;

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

/* ─────────────────────────────── КОТ ─────────────────────────────── */

/** Возраст кота. */
export type CatAge = 'kitten' | 'teen' | 'adult' | 'senior';

/** Поза кота. */
export type CatPose = 'sit' | 'pounce' | 'bite' | 'yell' | 'laser' | 'hurt' | 'sad';

/** Все позы в порядке показа на листе. */
export const CAT_POSES: readonly CatPose[] = [
  'sit',
  'pounce',
  'bite',
  'yell',
  'laser',
  'hurt',
  'sad',
];

/** Все возрасты в порядке показа на листе. */
export const CAT_AGES: readonly CatAge[] = ['kitten', 'teen', 'adult', 'senior'];

/** Пропорции кота: полуширина тела, доля головы, длина хвоста, полосы. */
interface CatShape {
  /** Полуширина тела, пиксели сетки. */
  body: number;
  /** Доля головы от полуширины тела. */
  head: number;
  /** Длина хвоста, пиксели сетки. */
  tail: number;
  /** Число полос на спине. */
  stripes: number;
  /** Цвет морды. */
  muzzle: 'b' | 'm';
  /** Длина усов, пиксели сетки. */
  whisker: number;
}

const CAT_SHAPES: Record<CatAge, CatShape> = {
  // Котёнок: маленький, большая голова, короткий хвост.
  kitten: { body: 10, head: 0.85, tail: 8, stripes: 2, muzzle: 'b', whisker: 5 },
  // Подросток: средний, длиннее лапы и хвост.
  teen: { body: 14, head: 0.66, tail: 11, stripes: 3, muzzle: 'b', whisker: 6 },
  // Взрослый: крупный, полосатый.
  adult: { body: 17, head: 0.6, tail: 13, stripes: 4, muzzle: 'b', whisker: 7 },
  // Пожилой: крупный, серая морда, длинные усы.
  senior: { body: 17, head: 0.62, tail: 12, stripes: 3, muzzle: 'm', whisker: 11 },
};

/** Параметры позы. */
interface Pose {
  /** Растяжение тела по горизонтали. */
  stretch: number;
  /** Смещение головы вперёд, доля полуширины тела. */
  headFwd: number;
  /** Смещение головы вниз, пиксели сетки. */
  headDown: number;
  /** Наклон ушей: больше — уши прижаты. */
  ears: number;
  /** Глаза. */
  eyes: 'open' | 'glow' | 'squint';
  /** Рот. */
  mouth: 'closed' | 'bite' | 'open';
  /** Передние лапы. */
  paws: 'down' | 'forward';
  /** Хвост загнут вверх. */
  tailUp: number;
}

const POSES: Record<CatPose, Pose> = {
  sit: { stretch: 1, headFwd: 0, headDown: 0, ears: 0, eyes: 'open', mouth: 'closed', paws: 'down', tailUp: 0 },
  pounce: { stretch: 1.18, headFwd: 0.42, headDown: 3, ears: 0.3, eyes: 'open', mouth: 'closed', paws: 'forward', tailUp: -3 },
  bite: { stretch: 1.1, headFwd: 0.48, headDown: 2, ears: 0.15, eyes: 'open', mouth: 'bite', paws: 'forward', tailUp: -2 },
  yell: { stretch: 0.98, headFwd: -0.05, headDown: -1, ears: 0.55, eyes: 'squint', mouth: 'open', paws: 'down', tailUp: -4 },
  laser: { stretch: 1, headFwd: 0.1, headDown: 0, ears: 0.2, eyes: 'glow', mouth: 'closed', paws: 'down', tailUp: 0 },
  hurt: { stretch: 0.96, headFwd: -0.08, headDown: 2, ears: 0.6, eyes: 'squint', mouth: 'closed', paws: 'down', tailUp: 2 },
  sad: { stretch: 0.92, headFwd: -0.12, headDown: 3, ears: 0.45, eyes: 'squint', mouth: 'closed', paws: 'down', tailUp: 4 },
};

/**
 * Спрайт кота.
 *
 * @param age возраст
 * @param pose поза
 * @param frame кадр анимации: 0 или 1 — покачивание хвоста
 */
export function catSprite(age: CatAge, pose: CatPose, frame = 0): PixelCanvas {
  const built = catBuild(age, pose, frame);
  return trim(built.canvas);
}

/**
 * Спрайт кота с опорной точкой в центре тела.
 *
 * @param age возраст
 * @param pose поза
 * @param frame кадр анимации
 * @param flip зеркалить по горизонтали: кот смотрит влево
 */
export function catSpriteAnchored(
  age: CatAge,
  pose: CatPose,
  frame = 0,
  flip = false,
): AnchoredSprite {
  return memoAnchored(`cat:${age}:${pose}:${frame}:${flip ? 1 : 0}`, () => {
    const built = catBuild(age, pose, frame);
    return finalize(built.canvas, built.anchor, flip);
  });
}

/** Собранный спрайт кота: холст до обрезки и точка тела в нём. */
function catBuild(
  age: CatAge,
  pose: CatPose,
  frame: number,
): { canvas: PixelCanvas; anchor: { x: number; y: number } } {
  const shape = CAT_SHAPES[age];
  const cfg = POSES[pose];

  const bodyRx = Math.max(4, Math.round(shape.body * cfg.stretch));
  const bodyRy = Math.max(3, Math.round(shape.body * 0.72));
  const headR = Math.max(3, Math.round(shape.body * shape.head));
  const tailLen = shape.tail;
  const tailW = Math.max(2, Math.round(shape.body * 0.22));
  const earR = Math.max(2, Math.round(headR * 0.5));

  // Холст с запасом: хвост уходит влево, уши — вверх. Обрезка уберёт запас
  // сама, а опорная точка пересчитается по обрезке.
  const width = Math.ceil(bodyRx * 2 + tailLen + tailW + headR * 1.2 + 8);
  const height = Math.ceil(bodyRy * 2 + headR * 2.2 + 10);
  const canvas = new PixelCanvas(width, height);
  // Центр тела: от него вправо и вверх идут голова и уши, влево — хвост.
  const cx = Math.round(bodyRx + tailLen + tailW + 4);
  const bodyY = height - bodyRy - 4;

  // Части силуэта: хвост, тело, голова с ушами.
  const silhouette: Part[] = [];
  const colors: (Rgba | null)[] = [];

  // Хвост: у котёнка короткий и прямой, у взрослого длинный загнутый.
  const swing = frame === 1 ? 1 : 0;
  const tailTipX = cx - bodyRx - tailLen + swing;
  const tailTipY = bodyY - bodyRy * 0.45 + cfg.tailUp + swing;
  silhouette.push(
    poly(
      [
        { x: cx - bodyRx * 0.5, y: bodyY + bodyRy * 0.35 },
        { x: tailTipX + tailW, y: tailTipY + tailW },
        { x: tailTipX, y: tailTipY },
      ],
      tailW,
    ),
  );
  colors.push(C.f);

  // Тело.
  silhouette.push(ellipse(cx, bodyY, bodyRx, bodyRy));
  colors.push(C.f);

  // Голова и уши.
  const headX = cx + Math.round(bodyRx * cfg.headFwd);
  const headY = bodyY - bodyRy - headR * 0.72 + cfg.headDown;
  const earTipY = headY - headR * 0.55 - earR * (1 - cfg.ears * 0.7);
  for (const dir of [-1, 1]) {
    silhouette.push(
      poly(
        [
          { x: headX + dir * headR * 0.85, y: headY - headR * 0.5 },
          { x: headX + dir * headR * 0.45, y: earTipY },
          { x: headX + dir * headR * 0.06, y: headY - headR * 0.72 },
        ],
        2,
      ),
    );
    colors.push(C.f);
  }
  silhouette.push(ellipse(headX, headY, headR, Math.round(headR * 0.9)));
  colors.push(C.f);

  // Задние лапы по бокам тела.
  for (const dir of [-1, 1]) {
    silhouette.push(ellipse(cx + dir * bodyRx * 0.74, bodyY + bodyRy * 0.5, 3, 2));
    colors.push(C.f);
  }

  // Передние лапы: светлые, как грудка.
  const pawX = cfg.paws === 'down' ? bodyRx * 0.44 : bodyRx * 0.82;
  const pawY = cfg.paws === 'down' ? bodyRy * 0.72 : bodyRy * 0.3;
  for (const dir of [-1, 1]) {
    silhouette.push(ellipse(cx + dir * pawX, bodyY + pawY, 3, 2));
    colors.push(C.b);
  }

  drawParts(canvas, silhouette, C.o, colors);

  // Полосы на спине.
  for (let i = 0; i < shape.stripes; i++) {
    const t = shape.stripes === 1 ? 0.5 : i / (shape.stripes - 1);
    const sx = Math.round(cx - bodyRx * 0.62 + t * bodyRx * 1.24);
    canvas.rect(sx, Math.round(bodyY - bodyRy * 0.6), Math.max(1, Math.round(bodyRx * 0.14)), Math.round(bodyRy * 0.5), C.d);
  }

  // Полосы на хвосте.
  for (let i = 0; i < 2; i++) {
    const t = 0.4 + i * 0.3;
    const sx = Math.round(cx - bodyRx * 0.55 - tailLen * t);
    const sy = Math.round(bodyY + bodyRy * 0.35 - tailLen * t * 0.5);
    canvas.rect(sx, sy, Math.max(1, Math.round(tailW * 0.9)), Math.max(1, Math.round(tailW * 0.8)), C.d);
  }

  // Светлый живот.
  canvas.ellipse(cx, bodyY + bodyRy * 0.5, Math.max(1, Math.round(bodyRx * 0.46)), Math.max(1, Math.round(bodyRy * 0.4)), C.b);

  // Внутренние уши: розовая вставка.
  for (const dir of [-1, 1]) {
    canvas.ellipse(headX + dir * headR * 0.56, headY - headR * 0.5, Math.max(1, Math.round(earR * 0.3)), Math.max(1, Math.round(earR * 0.26)), C.n);
  }

  // Полосы на голове.
  for (const dir of [-1, 0, 1]) {
    const sx = Math.round(headX + dir * headR * 0.34);
    canvas.rect(sx, Math.round(headY - headR * 0.86), Math.max(1, Math.round(headR * 0.14)), Math.round(headR * 0.2), C.d);
  }

  // Морда.
  const muzzleR = Math.max(2, Math.round(headR * 0.42));
  canvas.ellipse(headX, headY + headR * 0.38, muzzleR, Math.max(1, Math.round(muzzleR * 0.68)), C[shape.muzzle]);

  // Глаза.
  const eyeY = Math.round(headY - headR * 0.1);
  const eyeDX = Math.round(headR * 0.44);
  const eyeR = Math.max(1, Math.round(headR * 0.22));
  for (const dir of [-1, 1]) {
    const ex = headX + dir * eyeDX;
    if (cfg.eyes === 'glow') {
      canvas.ellipse(ex, eyeY, eyeR, eyeR, C.x);
      canvas.ellipse(ex, eyeY, Math.max(1, eyeR - 1), Math.max(1, eyeR - 1), C.w);
    } else if (cfg.eyes === 'squint') {
      canvas.rect(ex - eyeR, eyeY, eyeR * 2 + 1, 1, C.p);
    } else {
      canvas.ellipse(ex, eyeY, eyeR, eyeR, C.e);
      canvas.ellipse(ex, eyeY, Math.max(1, Math.round(eyeR * 0.45)), Math.max(1, Math.round(eyeR * 0.45)), C.p);
      if (eyeR > 1) canvas.set(ex - 1, eyeY - 1, C.w);
    }
  }

  // Нос и рот.
  const noseY = Math.round(headY + headR * 0.28);
  canvas.rect(headX - 1, noseY, 2, 1, C.n);
  if (cfg.mouth === 'open') {
    canvas.ellipse(headX, noseY + 2, Math.max(2, Math.round(headR * 0.3)), Math.max(2, Math.round(headR * 0.28)), C.p);
    canvas.rect(headX - 1, noseY + 1, 2, 1, C.w);
  } else if (cfg.mouth === 'bite') {
    canvas.rect(headX - 2, noseY + 1, 4, 1, C.p);
    canvas.rect(headX - 2, noseY, 1, 1, C.w);
    canvas.rect(headX + 1, noseY, 1, 1, C.w);
  }

  // Усы: у пожилого кота заметно длиннее.
  const wy = Math.round(headY + headR * 0.4);
  for (const dir of [-1, 1]) {
    const from = headX + dir * headR * 0.55;
    canvas.line(from, wy, from + dir * shape.whisker, wy - Math.round(shape.whisker * 0.4), C[shape.muzzle]);
    canvas.line(from, wy + 1, from + dir * Math.round(shape.whisker * 0.8), wy + 1 + Math.round(shape.whisker * 0.3), C[shape.muzzle]);
  }

  return { canvas, anchor: { x: cx, y: bodyY } };
}

/* ────────────────────────────── ВРАГИ ────────────────────────────── */

/** Вид врага. */
export type EnemyKind =
  | 'mouse'
  | 'cockroach'
  | 'poisonMouse'
  | 'poisonCockroach'
  | 'boostMouse'
  | 'fullCockroach'
  | 'goldMouse'
  | 'rat';

/** Все виды врагов. */
export const ENEMY_KINDS: readonly EnemyKind[] = [
  'mouse',
  'cockroach',
  'poisonMouse',
  'poisonCockroach',
  'boostMouse',
  'fullCockroach',
  'goldMouse',
  'rat',
];

/**
 * Направление движения врага.
 *
 * Минимальный набор, который держит пиксельную сетку: три нарисованных
 * направления, левое получается зеркалом правого. Восемь направлений с
 * диагоналями не дают выигрыша в чтении, но удваивают число спрайтов.
 */
export type EnemyDir = 'up' | 'right' | 'down' | 'left';

/** Все направления движения врага по порядку показа. */
export const ENEMY_DIRS: readonly EnemyDir[] = ['up', 'right', 'down', 'left'];

/** Форма тела, цвета и знак. */
interface EnemyShape {
  /** Форма тела. */
  form: 'mouse' | 'roach';
  /** Цвет тела. */
  body: keyof typeof C;
  /** Цвет тени. */
  shade: keyof typeof C;
  /** Знак поверх спины. */
  badge: 'skull' | 'bolt' | 'glow' | 'shimmer' | null;
  /** Горбатая спина — признак яда. */
  humped: boolean;
  /** Зубы — признак яда. */
  teeth: boolean;
}

const ENEMY_SHAPES: Record<EnemyKind, EnemyShape> = {
  mouse: { form: 'mouse', body: 'g', shade: 'h', badge: null, humped: false, teeth: false },
  cockroach: { form: 'roach', body: 'c', shade: 'k', badge: null, humped: false, teeth: false },
  poisonMouse: { form: 'mouse', body: 'G', shade: 'H', badge: 'skull', humped: true, teeth: true },
  poisonCockroach: { form: 'roach', body: 'G', shade: 'H', badge: 'skull', humped: false, teeth: false },
  boostMouse: { form: 'mouse', body: 'Y', shade: 'Z', badge: 'bolt', humped: false, teeth: false },
  fullCockroach: { form: 'roach', body: 'F', shade: 'K', badge: 'glow', humped: false, teeth: false },
  goldMouse: { form: 'mouse', body: 'r', shade: 't', badge: 'shimmer', humped: false, teeth: false },
  rat: { form: 'mouse', body: 'R', shade: 'T', badge: null, humped: true, teeth: false },
};

/**
 * Габариты врага в пикселях сетки: полуширина и полувысота тела.
 *
 * Числа подобраны так, чтобы длина спрайта была вдвое больше радиуса
 * попадания из `src/config/enemies.ts`: игрок видит, куда целить, и не цепляет
 * соседние клетки.
 */
const ENEMY_SIZES: Record<EnemyKind, { rx: number; ry: number }> = {
  mouse: { rx: 8, ry: 5 },
  cockroach: { rx: 9, ry: 5 },
  poisonMouse: { rx: 8, ry: 6 },
  poisonCockroach: { rx: 9, ry: 5 },
  boostMouse: { rx: 8, ry: 5 },
  fullCockroach: { rx: 9, ry: 5 },
  goldMouse: { rx: 8, ry: 5 },
  rat: { rx: 16, ry: 10 },
};

/** Число кадров шага: два — минимальный набор, который читается в движении. */
export const ENEMY_FRAMES = 2;

/**
 * Спрайт врага.
 *
 * @param kind вид врага
 * @param dir направление движения
 * @param frame кадр шага, 0 или 1
 * @param stunned лежит на спине
 */
export function enemySprite(
  kind: EnemyKind,
  dir: EnemyDir = 'right',
  frame = 0,
  stunned = false,
): PixelCanvas {
  const built = enemyBuild(kind, dir, frame, stunned);
  return trim(built.canvas);
}

/**
 * Спрайт врага с опорной точкой в центре тела.
 *
 * @param kind вид врага
 * @param dir направление движения
 * @param frame кадр шага, 0 или 1
 * @param stunned лежит на спине
 */
export function enemySpriteAnchored(
  kind: EnemyKind,
  dir: EnemyDir = 'right',
  frame = 0,
  stunned = false,
): AnchoredSprite {
  return memoAnchored(`enemy:${kind}:${dir}:${frame}:${stunned ? 1 : 0}`, () => {
    const built = enemyBuild(kind, dir, frame, stunned);
    return finalize(built.canvas, built.anchor);
  });
}

/** Собранный спрайт врага: холст до обрезки и точка тела в нём. */
function enemyBuild(
  kind: EnemyKind,
  dir: EnemyDir,
  frame: number,
  stunned: boolean,
): { canvas: PixelCanvas; anchor: { x: number; y: number } } {
  const shape = ENEMY_SHAPES[kind];
  const size = ENEMY_SIZES[kind];
  const rx = size.rx;
  const ry = size.ry;
  const step = frame % 2 === 0 ? 0 : 1;

  if (stunned) {
    const built = stunnedSprite(kind, rx, ry);
    return built;
  }

  // Влево враг не нарисован: это зеркало правого. Сетка от этого не страдает.
  const left = dir === 'left';
  const face = left ? 'right' : dir;

  const canvas = new PixelCanvas(rx * 4 + 12, ry * 4 + 12);
  const cx = Math.round(canvas.width / 2);
  const cy = Math.round(canvas.height / 2);

  if (shape.form === 'roach') drawRoach(canvas, shape, cx, cy, rx, ry, step, face);
  else drawMouse(canvas, shape, kind, cx, cy, rx, ry, step, face);

  if (shape.badge) drawBadge(canvas, shape.badge, cx, cy, rx, ry);

  if (!left) return { canvas, anchor: { x: cx, y: cy } };

  const mirrored = canvas.mirror();
  return { canvas: mirrored, anchor: { x: mirrored.width - cx, y: cy } };
}

/** Оглушённый враг: лежит на спине, над головой звёздочки. */
function stunnedSprite(
  kind: EnemyKind,
  rx: number,
  ry: number,
): { canvas: PixelCanvas; anchor: { x: number; y: number } } {
  const shape = ENEMY_SHAPES[kind];
  const canvas = new PixelCanvas(rx * 3 + 10, ry * 4 + 12);
  const cx = Math.round(canvas.width / 2);
  const cy = Math.round(canvas.height / 2);

  const silhouette: Part[] = [ellipse(cx, cy, rx, Math.round(ry * 0.8))];
  const colors: (Rgba | null)[] = [C[shape.body]];
  silhouette.push(ellipse(cx + rx * 0.62, cy - ry * 0.1, Math.round(rx * 0.34), Math.round(ry * 0.5)));
  colors.push(C[shape.body]);
  drawParts(canvas, silhouette, C.o, colors);

  for (let i = 0; i < 3; i++) {
    const sx = Math.round(cx - rx * 0.4 + i * rx * 0.4);
    const sy = Math.round(cy - ry * 1.5 - (i % 2) * 2);
    canvas.set(sx, sy, C.x);
    canvas.set(sx - 1, sy, C.x);
    canvas.set(sx + 1, sy, C.x);
    canvas.set(sx, sy - 1, C.x);
    canvas.set(sx, sy + 1, C.x);
  }

  return { canvas, anchor: { x: cx, y: cy } };
}

/** Мышь и крыса: тело, голова, ухо, морда, хвост, лапы. */
function drawMouse(
  canvas: PixelCanvas,
  shape: EnemyShape,
  kind: EnemyKind,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  step: number,
  dir: EnemyDir,
): void {
  const headR = Math.max(2, Math.round(rx * 0.52));
  const vertical = dir === 'up' || dir === 'down';
  const back = dir === 'up';

  // Хвост: длинный, уходит назад.
  const tailLength = Math.round(rx * 1.2);
  for (let i = 0; i <= tailLength; i++) {
    const t = i / tailLength;
    const x = cx - rx * 0.7 - t * rx * 1.05;
    const y = cy + ry * 0.25 + Math.sin(t * 2.2) * ry * 0.3;
    canvas.set(Math.round(x), Math.round(y), C[shape.shade]);
  }

  // Задние лапы.
  for (const dir of [-1, 1]) {
    const lx = cx + dir * rx * 0.45;
    const ly = cy + ry * 0.55;
    canvas.ellipse(lx, ly, Math.max(2, Math.round(rx * 0.14)), Math.max(1, Math.round(rx * 0.1)), C[shape.shade]);
  }

  // Тело: у ядовитой мыши спина горбатая.
  const bodyRy = shape.humped ? Math.round(ry * 0.95) : Math.round(ry * 0.8);
  const bodyCy = shape.humped ? cy - ry * 0.12 : cy;
  const silhouette: Part[] = [ellipse(cx - rx * 0.12, bodyCy, Math.round(rx * 0.72), bodyRy)];
  const colors: (Rgba | null)[] = [C[shape.body]];

  // Голова.
  const headX = vertical ? cx : cx + rx * 0.58;
  const headY = vertical ? (back ? cy - ry * 0.75 : cy + ry * 0.75) : cy - ry * 0.3;
  silhouette.push(ellipse(headX, headY, headR, Math.round(headR * 0.94)));
  colors.push(C[shape.body]);

  // Уши: два круга по бокам головы.
  const earOffset = vertical ? headR * 0.55 : 0;
  for (const dir of [-1, 1]) {
    const ex = vertical ? headX + dir * earOffset : cx + rx * 0.52;
    const ey = vertical ? headY + (back ? headR * 0.2 : -headR * 0.2) : cy - ry * 0.85;
    silhouette.push(ellipse(ex, ey, Math.max(1, Math.round(headR * 0.55)), Math.max(1, Math.round(headR * 0.55))));
    colors.push(C[shape.body]);
  }

  // Морда.
  if (!vertical) {
    silhouette.push(ellipse(cx + rx * 0.95, cy - ry * 0.16, Math.round(headR * 0.42), Math.round(headR * 0.34)));
    colors.push(C[shape.body]);
  }

  drawParts(canvas, silhouette, C.o, colors);

  // Светлый низ: тело перестаёт быть плоским пятном.
  canvas.ellipse(
    cx - rx * 0.12,
    bodyCy + bodyRy * 0.34,
    Math.max(1, Math.round(rx * 0.38)),
    Math.max(1, Math.round(bodyRy * 0.42)),
    C.L,
  );

  // Перемычка шеи: без неё голова сливается с телом в одно пятно.
  if (!vertical) {
    const neckX = Math.round(cx + rx * 0.58 - headR * 0.72);
    for (let y = Math.round(cy - ry * 0.62); y <= Math.round(cy + ry * 0.16); y++) {
      canvas.set(neckX, y, C.o);
    }
  }

  // Передние лапы: шаг — одна вперёд, другая назад.
  const front = step === 0 ? 1 : -1;
  for (const dir of [-1, 1]) {
    const lx = cx + dir * rx * 0.42;
    const ly = cy + ry * 0.45 + (dir === front ? ry * 0.18 : -ry * 0.12);
    canvas.ellipse(lx, ly, Math.max(2, Math.round(rx * 0.12)), Math.max(1, Math.round(rx * 0.09)), C[shape.shade]);
  }

  // Внутреннее ухо: у грызуна розовое.
  if (!vertical) {
    canvas.ellipse(cx + rx * 0.52, cy - ry * 0.85, Math.max(1, Math.round(headR * 0.28)), Math.max(1, Math.round(headR * 0.28)), C.n);
  } else {
    for (const dir of [-1, 1]) {
      canvas.ellipse(cx + dir * earOffset, headY + (back ? headR * 0.2 : -headR * 0.2), 1, 1, C.n);
    }
  }

  // Глаз: у крысы красный, у остальных тёмный с бликом.
  if (!vertical) {
    const eyeX = Math.round(cx + rx * 0.74);
    const eyeY = Math.round(cy - ry * 0.46);
    const eyeColor = kind === 'rat' ? C.n : C.p;
    canvas.rect(eyeX, eyeY, 2, 2, eyeColor);
    if (kind !== 'rat') canvas.set(eyeX, eyeY, C.w);
  } else if (!back) {
    // Смотрит на игрока: глаза видны, когда враг ползёт вниз.
    const eyeR = Math.max(1, Math.round(rx * 0.12));
    for (const dir of [-1, 1]) {
      const ex = Math.round(cx + dir * rx * 0.3);
      const ey = Math.round(cy + ry * 0.7);
      canvas.ellipse(ex, ey, eyeR, eyeR, kind === 'rat' ? C.n : C.p);
    }
  }

  // Зубы ядовитой мыши.
  if (shape.teeth && !vertical) {
    canvas.rect(Math.round(cx + rx * 1.02), Math.round(cy - ry * 0.05), 1, 2, C.w);
    canvas.rect(Math.round(cx + rx * 1.02) - 2, Math.round(cy - ry * 0.05), 1, 2, C.w);
  }
}

/** Таракан: широкое плоское тело, три пары лап, длинные усики. */
function drawRoach(
  canvas: PixelCanvas,
  shape: EnemyShape,
  cx: number,
  cyBase: number,
  rx: number,
  ry: number,
  step: number,
  dir: EnemyDir,
): void {
  const vertical = dir === 'up' || dir === 'down';
  const back = dir === 'up';
  // Кадр шага: ноги идут вразнобой, чтобы таракан не «ехал» двумя ногами, а
  // само тело слегка покачивается — так шаг заметен даже в общих чертах.
  const swing = step === 0 ? 0 : 1;
  const cy = cyBase + swing;

  for (const side of [-1, 1]) {
    // Усики.
    if (vertical) {
      const tipY = cy + (back ? -ry * 1.5 : ry * 1.5);
      canvas.line(cx + side * rx * 0.25, cy + side * ry * 0.5, cx + side * rx * 0.6, tipY, C[shape.shade]);
    } else {
      canvas.line(cx + rx * 0.7, cy + side * ry * 0.25, cx + rx * 1.45, cy + side * ry * 0.7, C[shape.shade]);
    }
    // Лапы: три пары.
    for (let i = 0; i < 3; i++) {
      const kick = (i + (side > 0 ? 1 : 0)) % 2 === swing ? 1 : -1;
      if (vertical) {
        const ly = cy + side * ry * 0.5 + (i - 1) * ry * 0.5;
        canvas.line(
          cx + side * rx * 0.45,
          ly,
          cx + side * rx * 1.1,
          ly + side * ry * 0.35 + kick * ry * 0.12,
          C[shape.shade],
        );
      } else {
        const lx = cx + rx * (0.45 - i * 0.42);
        const ly = cy + side * ry * 0.5;
        canvas.line(lx, ly, lx - rx * 0.16, ly + side * ry * 0.6 + kick * ry * 0.15, C[shape.shade]);
      }
    }
  }

  const bodyRx = vertical ? ry : rx;
  const bodyRy = vertical ? rx : ry;
  const silhouette: Part[] = [ellipse(cx, cy, bodyRx, bodyRy)];
  const colors: (Rgba | null)[] = [C[shape.body]];

  // Голова.
  const headX = vertical ? cx : cx + rx * 0.62;
  const headY = vertical ? cy + (back ? -bodyRy * 0.7 : bodyRy * 0.7) : cy;
  silhouette.push(ellipse(headX, headY, vertical ? bodyRy * 0.8 : rx * 0.4, vertical ? bodyRx * 0.7 : ry * 0.75));
  colors.push(C[shape.body]);

  drawParts(canvas, silhouette, C.o, colors);

  // Надкрылья: полоса поперёк тела.
  if (vertical) {
    canvas.ellipse(cx, cy - bodyRy * 0.25, Math.round(bodyRx * 0.8), Math.round(bodyRy * 0.55), C[shape.shade]);
    canvas.ellipse(cx, cy + bodyRy * 0.45, Math.round(bodyRx * 0.7), Math.round(bodyRy * 0.45), C[shape.body]);
  } else {
    canvas.ellipse(cx - rx * 0.16, cy, Math.round(rx * 0.54), Math.round(ry * 0.8), C[shape.shade]);
    canvas.ellipse(cx + rx * 0.42, cy, Math.round(rx * 0.34), Math.round(ry * 0.7), C[shape.body]);
  }

  // Глаз.
  const eyeR = Math.max(1, Math.round(rx * 0.12));
  if (vertical && !back) {
    for (const side of [-1, 1]) {
      canvas.ellipse(Math.round(cx + side * rx * 0.22), Math.round(cy + bodyRy * 0.75), eyeR, eyeR, C.p);
    }
  } else {
    canvas.ellipse(Math.round(cx + rx * 0.48), Math.round(cy - ry * 0.3), eyeR, eyeR, C.p);
  }
}

/** Знак поверх врага. */
function drawBadge(
  canvas: PixelCanvas,
  badge: EnemyShape['badge'],
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): void {
  const bx = Math.round(cx - rx * 0.1);
  const by = Math.round(cy - ry * 0.05);

  if (badge === 'skull') {
    // Череп: лоб, челюсть, два глаза. Размер — примерно четверть тела.
    const r = Math.max(2, Math.round(rx * 0.28));
    canvas.ellipse(bx, by - 1, r, r, C.o);
    canvas.ellipse(bx, by - 1, r - 1, r - 1, C.w);
    canvas.rect(bx - r + 1, by + Math.round(r * 0.4), Math.max(1, r * 2 - 1), Math.max(1, Math.round(r * 0.5)), C.w);
    canvas.rect(bx - Math.round(r * 0.55), by - 2, 1, 2, C.p);
    canvas.rect(bx + Math.round(r * 0.15), by - 2, 1, 2, C.p);
  }

  if (badge === 'bolt') {
    // Молния с тёмным контуром: иначе в оттенках серого сливается с телом.
    const points: [number, number][] = [
      [bx + 1, by - rx * 0.36],
      [bx - 1, by - rx * 0.1],
      [bx, by + rx * 0.2],
    ];
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[i + 1];
      canvas.line(x0 - 1, y0, x1 - 1, y1, C.o);
      canvas.line(x0 + 1, y0, x1 + 1, y1, C.o);
    }
    canvas.line(points[0][0], points[0][1], points[1][0], points[1][1], C.x);
    canvas.line(points[1][0], points[1][1], points[2][0], points[2][1], C.x);
  }

  if (badge === 'glow') {
    // Светящийся знак таракана-сытости: голубой ореол на спине.
    const glow = toRgba(PALETTE.badges.glow);
    const r = Math.max(2, Math.round(rx * 0.18));
    canvas.ellipse(bx, by, r, r, C.o);
    canvas.ellipse(bx, by, r - 1, r - 1, glow);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      canvas.set(Math.round(bx + Math.cos(a) * r * 2), Math.round(by + Math.sin(a) * r * 2), glow);
    }
  }

  if (badge === 'shimmer') {
    // Золотая мышь: искры над спиной — признак блеска, читаемый в сером.
    for (let i = 0; i < 3; i++) {
      const sx = Math.round(cx - rx * 0.35 + i * rx * 0.32);
      const sy = Math.round(cy - ry * (1.2 + (i % 2) * 0.3));
      canvas.set(sx, sy, C.x);
      canvas.set(sx - 1, sy, C.x);
      canvas.set(sx + 1, sy, C.x);
      canvas.set(sx, sy - 1, C.x);
      canvas.set(sx, sy + 1, C.x);
    }
  }
}

/* ───────────────────────────── ПРЕДМЕТЫ ───────────────────────────── */

/** Вид предмета. */
export type ItemKind =
  | 'fish'
  | 'milk'
  | 'catnip'
  | 'vitamin'
  | 'cheese'
  | 'driedFish'
  | 'valerian'
  | 'sausage'
  | 'sourCream';

/** Все виды предметов. */
export const ITEM_KINDS: readonly ItemKind[] = [
  'fish',
  'milk',
  'catnip',
  'vitamin',
  'cheese',
  'driedFish',
  'valerian',
  'sausage',
  'sourCream',
];

/** Форма предмета. */
const ITEM_FORMS: Record<ItemKind, string> = {
  fish: 'fish',
  milk: 'bottle',
  catnip: 'sprig',
  vitamin: 'pill',
  cheese: 'wedge',
  driedFish: 'dried',
  valerian: 'bottle',
  sausage: 'sausage',
  sourCream: 'tub',
};

/** Габариты предмета в пикселях сетки. */
const ITEM_SIZES: Record<ItemKind, { w: number; h: number }> = {
  fish: { w: 13, h: 9 },
  milk: { w: 9, h: 13 },
  catnip: { w: 11, h: 11 },
  vitamin: { w: 9, h: 9 },
  cheese: { w: 11, h: 11 },
  driedFish: { w: 13, h: 7 },
  valerian: { w: 9, h: 13 },
  sausage: { w: 13, h: 8 },
  sourCream: { w: 11, h: 9 },
};

/**
 * Спрайт скрытого предмета.
 *
 * Предмет рисуется в цветах комнаты и **без контура** — иначе он перестаёт
 * быть находкой. Форма обязана читаться силуэтом: хвост, горло, клин.
 *
 * @param kind вид предмета
 * @param room комната: от неё зависят цвета
 */
export function itemSprite(kind: ItemKind, room: RoomId): PixelCanvas {
  const built = itemBuild(kind, room);
  return trim(built.canvas);
}

/** Спрайт скрытого предмета с опорной точкой в центре. */
export function itemSpriteAnchored(kind: ItemKind, room: RoomId): AnchoredSprite {
  return memoAnchored(`item:${kind}:${room}`, () => {
    const built = itemBuild(kind, room);
    return finalize(built.canvas, built.anchor);
  });
}

/** Собранный спрайт предмета: холст до обрезки и точка центра в нём. */
function itemBuild(
  kind: ItemKind,
  room: RoomId,
): { canvas: PixelCanvas; anchor: { x: number; y: number } } {
  const size = ITEM_SIZES[kind];
  const w = Math.max(3, size.w);
  const h = Math.max(3, size.h);
  const palette = PALETTE.rooms[room];
  const light = toRgba(palette.itemLight);
  const mid = toRgba(palette.itemMid);
  const dark = toRgba(palette.itemDark);

  const canvas = new PixelCanvas(w + 6, h + 6);
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;

  if (ITEM_FORMS[kind] === 'fish') {
    const bodyRx = Math.round(w * 0.3);
    const bodyRy = Math.round(h * 0.34);
    const bodyX = cx + w * 0.08;
    // Хвост: сплошной треугольник, шире у основания.
    for (let i = 0; i < 3; i++) {
      const tx = Math.round(bodyX - bodyRx - 1 - i);
      const half = 2 - i;
      for (let j = -half; j <= half; j++) canvas.set(tx, Math.round(cy) + j, dark);
    }
    // Спинной плавник.
    canvas.rect(Math.round(bodyX - 2), Math.round(cy - bodyRy - 2), 4, 2, dark);
    canvas.ellipse(bodyX, cy, bodyRx, bodyRy, mid);
    canvas.ellipse(bodyX, cy + Math.round(bodyRy * 0.45), Math.max(1, Math.round(bodyRx * 0.6)), Math.max(1, Math.round(bodyRy * 0.45)), light);
    canvas.set(Math.round(bodyX + bodyRx * 0.55), Math.round(cy - Math.round(bodyRy * 0.3)), dark);
  }

  if (ITEM_FORMS[kind] === 'dried') {
    const bodyRx = Math.round(w * 0.3);
    const bodyRy = Math.max(1, Math.round(h * 0.26));
    const bodyX = cx + w * 0.08;
    for (let i = 0; i < 2; i++) {
      const tx = Math.round(bodyX - bodyRx - 1 - i);
      const half = 1 - i;
      for (let j = -half; j <= half; j++) canvas.set(tx, Math.round(cy) + j, dark);
    }
    canvas.ellipse(bodyX, cy, bodyRx, bodyRy, mid);
    canvas.rect(Math.round(bodyX - bodyRx + 1), Math.round(cy - bodyRy), 3, 1, light);
  }

  if (ITEM_FORMS[kind] === 'bottle') {
    const bw = Math.max(3, Math.round(w * 0.56));
    canvas.rect(Math.round(cx - bw / 2), Math.round(cy - h * 0.06), bw, Math.round(h * 0.6), mid);
    canvas.rect(Math.round(cx - Math.max(1, bw * 0.3)), Math.round(cy - h * 0.46), Math.max(1, Math.round(bw * 0.6)), Math.round(h * 0.4), light);
    canvas.rect(Math.round(cx - bw / 2), Math.round(cy + h * 0.2), bw, Math.max(1, Math.round(h * 0.1)), dark);
  }

  if (ITEM_FORMS[kind] === 'sprig') {
    canvas.rect(Math.round(cx - 1), Math.round(cy - h * 0.36), 2, Math.round(h * 0.7), dark);
    canvas.ellipse(cx - w * 0.26, cy - h * 0.2, Math.max(2, Math.round(w * 0.2)), Math.max(1, Math.round(h * 0.15)), mid);
    canvas.ellipse(cx + w * 0.26, cy - h * 0.2, Math.max(2, Math.round(w * 0.2)), Math.max(1, Math.round(h * 0.15)), mid);
    canvas.ellipse(cx, cy + h * 0.16, Math.max(2, Math.round(w * 0.18)), Math.max(1, Math.round(h * 0.14)), light);
  }

  if (ITEM_FORMS[kind] === 'pill') {
    const r = Math.max(2, Math.round(w * 0.34));
    canvas.ellipse(cx, cy, r, r, light);
    canvas.rect(Math.round(cx - r), Math.round(cy - 1), Math.round(r * 2), 2, mid);
  }

  if (ITEM_FORMS[kind] === 'wedge') {
    for (let i = 0; i < h; i++) {
      const width = Math.round(w * 0.82 * (1 - i / h));
      canvas.rect(Math.round(cx - w * 0.4), Math.round(cy - h * 0.42 + i), Math.max(1, width), 1, mid);
    }
    canvas.rect(Math.round(cx + w * 0.12), Math.round(cy - h * 0.1), 1, 1, dark);
    canvas.rect(Math.round(cx - w * 0.14), Math.round(cy + h * 0.08), 1, 1, dark);
  }

  if (ITEM_FORMS[kind] === 'sausage') {
    canvas.ellipse(cx, cy, Math.round(w * 0.4), Math.round(h * 0.36), mid);
    canvas.rect(Math.round(cx - w * 0.4), Math.round(cy - h * 0.36), Math.max(1, Math.round(w * 0.12)), Math.round(h * 0.72), dark);
    canvas.rect(Math.round(cx - w * 0.12), Math.round(cy - h * 0.36), Math.max(1, Math.round(w * 0.06)), Math.round(h * 0.72), dark);
  }

  if (ITEM_FORMS[kind] === 'tub') {
    canvas.rect(Math.round(cx - w * 0.36), Math.round(cy - h * 0.1), Math.round(w * 0.72), Math.round(h * 0.44), mid);
    canvas.rect(Math.round(cx - w * 0.44), Math.round(cy - h * 0.42), Math.round(w * 0.88), Math.round(h * 0.3), light);
    canvas.rect(Math.round(cx - w * 0.36), Math.round(cy + h * 0.18), Math.round(w * 0.72), Math.max(1, Math.round(h * 0.08)), dark);
  }

  return { canvas, anchor: { x: cx, y: cy } };
}

/**
 * Блик на скрытом предмете: маленький крестик, смещённый от центра.
 *
 * Он подсказывает, где предмет, но не закрывает силуэт.
 */
export function glintSprite(): PixelCanvas {
  const canvas = new PixelCanvas(5, 5);
  const c = toRgba(PALETTE.items.glint);
  canvas.rect(1, 2, 3, 1, c);
  canvas.rect(2, 1, 1, 3, c);
  return canvas;
}

/* ───────────────────────────── ОБМАНКИ ───────────────────────────── */

/**
 * Обманка: пятно, крошки или тень — в цветах пола.
 *
 * @param variant вид обманки: 0, 1 или 2
 * @param room комната: от неё зависят цвета
 */
export function decoySprite(variant: number, room: RoomId): PixelCanvas {
  const built = decoyBuild(variant, room);
  return trim(built.canvas);
}

/** Обманка с опорной точкой в центре пятна. */
export function decoySpriteAnchored(variant: number, room: RoomId): AnchoredSprite {
  return memoAnchored(`decoy:${variant}:${room}`, () => {
    const built = decoyBuild(variant, room);
    return finalize(built.canvas, built.anchor);
  });
}

/** Собранная обманка: холст до обрезки и точка центра в нём. */
function decoyBuild(
  variant: number,
  room: RoomId,
): { canvas: PixelCanvas; anchor: { x: number; y: number } } {
  const palette = PALETTE.rooms[room];
  const decoy = toRgba(palette.decoy);
  const decoyDark = toRgba(palette.decoyDark);
  const canvas = new PixelCanvas(14, 14);
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const r = 4;

  if (variant % 3 === 0) {
    // Пятно на плитке.
    canvas.ellipse(cx, cy, r, Math.max(1, Math.round(r * 0.65)), decoy);
    canvas.ellipse(cx + 1, cy - 1, Math.max(1, Math.round(r * 0.55)), Math.max(1, Math.round(r * 0.35)), decoyDark);
  } else if (variant % 3 === 1) {
    // Крошки: россыпь точек.
    for (let i = 0; i < 5; i++) {
      const a = (i * 2.4) % (Math.PI * 2);
      canvas.set(Math.round(cx + Math.cos(a) * r * 0.7), Math.round(cy + Math.sin(a) * r * 0.45), decoyDark);
    }
    canvas.set(Math.round(cx), Math.round(cy), decoy);
  } else {
    // Тень у мебели: вытянутое пятно.
    canvas.ellipse(cx, cy, Math.round(r * 1.4), Math.max(1, Math.round(r * 0.5)), decoy);
    canvas.ellipse(cx - 1, cy - 1, Math.max(1, Math.round(r * 0.9)), Math.max(1, Math.round(r * 0.28)), decoyDark);
  }

  return { canvas, anchor: { x: cx, y: cy } };
}

/* ───────────────────────────── ПРОЧЕЕ ───────────────────────────── */

/** Спрайт клубка: пряжа с перехватом. */
export function yarnSprite(): PixelCanvas {
  const built = yarnBuild();
  return trim(built.canvas);
}

/** Значок: череп, молния, свечение. */
export function badgeSprite(kind: 'skull' | 'bolt' | 'glow'): PixelCanvas {
  const built = badgeBuild(kind);
  return trim(built.canvas);
}

/**
 * Обрезает холст по непрозрачным пикселям.
 *
 * Спрайты приходят разного размера, а в файлы и на экран они должны ложиться
 * ровно по своим границам.
 *
 * @param canvas холст
 */
export function trim(canvas: PixelCanvas): PixelCanvas {
  let minX = canvas.width;
  let minY = canvas.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (!canvas.get(x, y)) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return canvas;
  const out = new PixelCanvas(maxX - minX + 1, maxY - minY + 1);
  out.originX = canvas.originX + minX;
  out.originY = canvas.originY + minY;
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const color = canvas.get(x + minX, y + minY);
      if (color) out.set(x, y, color);
    }
  }
  return out;
}

/** Все комнаты — для перебора в ведомости. */
export { ROOM_IDS };

/* ───────────────────── ОПОРНЫЕ ТОЧКИ ───────────────────── */

/** Спрайт с опорной точкой: точка, к которой игровой код привязывает спрайт. */
export interface AnchoredSprite {
  /** Буфер спрайта. */
  sprite: PixelCanvas;
  /** Опорная точка в пикселях сетки от левого верхнего угла буфера. */
  anchor: { x: number; y: number };
}

/** Готовые спрайты: сборка пикселей не повторяется каждый кадр. */
const ANCHOR_CACHE = new Map<string, AnchoredSprite>();

/**
 * Отдаёт готовый спрайт, собирая его только при первом обращении.
 *
 * @param key ключ спрайта
 * @param build сборка спрайта
 */
function memoAnchored(key: string, build: () => AnchoredSprite): AnchoredSprite {
  const cached = ANCHOR_CACHE.get(key);
  if (cached) return cached;
  const built = build();
  ANCHOR_CACHE.set(key, built);
  return built;
}

/**
 * Обрезает спрайт и пересчитывает опорную точку под обрезку.
 *
 * @param canvas холст до обрезки
 * @param anchor опорная точка в холсте до обрезки
 * @param flip зеркалить по горизонтали
 */
function finalize(
  canvas: PixelCanvas,
  anchor: { x: number; y: number },
  flip = false,
): AnchoredSprite {
  const trimmed = trim(canvas);
  const point = { x: anchor.x - trimmed.originX, y: anchor.y - trimmed.originY };
  if (!flip) return { sprite: trimmed, anchor: point };
  const mirrored = trimmed.mirror();
  return { sprite: mirrored, anchor: { x: mirrored.width - point.x, y: point.y } };
}

/** Спрайт клубка с опорной точкой в центре. */
export function yarnSpriteAnchored(): AnchoredSprite {
  return memoAnchored('yarn', () => {
    const built = yarnBuild();
    return finalize(built.canvas, built.anchor);
  });
}

/** Собранный клубок: холст до обрезки и точка центра в нём. */
function yarnBuild(): { canvas: PixelCanvas; anchor: { x: number; y: number } } {
  const canvas = new PixelCanvas(12, 12);
  canvas.ellipse(6, 6, 6, 6, C.o);
  canvas.ellipse(6, 6, 5, 5, C.b);
  canvas.ellipse(6, 6, 3, 3, C.d);
  canvas.line(1, 6, 11, 6, C.d);
  return { canvas, anchor: { x: 6, y: 6 } };
}

/** Значок с опорной точкой в центре. */
export function badgeSpriteAnchored(kind: 'skull' | 'bolt' | 'glow'): AnchoredSprite {
  return memoAnchored(`badge:${kind}`, () => {
    const built = badgeBuild(kind);
    return finalize(built.canvas, built.anchor);
  });
}

/** Собранный значок: холст до обрезки и точка центра в нём. */
function badgeBuild(
  kind: 'skull' | 'bolt' | 'glow',
): { canvas: PixelCanvas; anchor: { x: number; y: number } } {
  const canvas = new PixelCanvas(12, 12);
  const cx = 6;
  const cy = 6;

  if (kind === 'skull') {
    canvas.ellipse(cx, cy - 1, 5, 4, C.o);
    canvas.ellipse(cx, cy - 1, 4, 3, C.w);
    canvas.rect(cx - 3, cy + 2, 6, 3, C.o);
    canvas.rect(cx - 2, cy + 3, 4, 1, C.w);
    canvas.rect(cx - 3, cy - 2, 2, 2, C.p);
    canvas.rect(cx + 1, cy - 2, 2, 2, C.p);
  }

  if (kind === 'bolt') {
    const points: [number, number][] = [
      [cx + 2, cy - 6],
      [cx - 2, cy - 1],
      [cx + 1, cy - 1],
      [cx - 1, cy + 6],
    ];
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[i + 1];
      canvas.line(x0, y0, x1, y1, C.o);
      canvas.line(x0 + 1, y0, x1 + 1, y1, C.o);
      canvas.line(x0, y0 + 1, x1, y1 + 1, C.o);
    }
    for (let i = 0; i < points.length - 1; i++) {
      canvas.line(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], C.x);
    }
  }

  if (kind === 'glow') {
    canvas.ellipse(cx, cy, 3, 3, C.o);
    canvas.ellipse(cx, cy, 2, 2, toRgba(PALETTE.badges.glow));
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      canvas.set(Math.round(cx + Math.cos(a) * 5), Math.round(cy + Math.sin(a) * 5), toRgba(PALETTE.badges.glow));
    }
  }

  return { canvas, anchor: { x: cx, y: cy } };
}

/** Блик на скрытом предмете с опорной точкой в центре. */
export function glintSpriteAnchored(): AnchoredSprite {
  return memoAnchored('glint', () => {
    const canvas = new PixelCanvas(5, 5);
    const c = toRgba(PALETTE.items.glint);
    canvas.rect(1, 2, 3, 1, c);
    canvas.rect(2, 1, 1, 3, c);
    return finalize(canvas, { x: 2, y: 2 });
  });
}
