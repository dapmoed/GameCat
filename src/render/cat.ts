/**
 * Спрайты кота: четыре возраста и семь поз. Раздел дизайна 6.6, 8.
 *
 * Прозрачность вызывающего кода модуль не меняет на входе и восстанавливает
 * на выходе: его альфы — это альфа вызывающего кода, умноженная на множитель
 * модуля.
 */
import type { DrawCtx } from './draw';
import { TAU } from './draw';
import type { CatAge } from '../config/cat';
import { PALETTE } from '../config/palette';

/** Позы кота. */
export type CatPose = 'sit' | 'pounce' | 'bite' | 'yell' | 'laser' | 'hurt' | 'sad';

/** Все позы: в этом порядке кот показан на листе образцов. */
export const CAT_POSES: readonly CatPose[] = [
  'sit',
  'pounce',
  'bite',
  'yell',
  'laser',
  'hurt',
  'sad',
];

/** Полуразмер области, в которую помещается любой спрайт кота, px. */
export const CAT_BOX = 70;

/** Пропорции кота: полуширина тела и отношение радиуса головы к телу. */
export const CAT_SHAPE: Record<CatAge, { body: number; headRatio: number }> = {
  kitten: { body: 20, headRatio: 0.85 },
  teen: { body: 27, headRatio: 0.66 },
  adult: { body: 34, headRatio: 0.6 },
  senior: { body: 33, headRatio: 0.62 },
};

/** Глаза кота. */
type EyeStyle = 'open' | 'wide' | 'squint' | 'sad' | 'glow';

/** Рот кота. */
type MouthStyle = 'closed' | 'bite' | 'yell' | 'frown' | 'pain';

/** Передние лапы кота. */
type PawStyle = 'down' | 'forward' | 'tucked';

/** Точка в локальных координатах. */
interface Point {
  x: number;
  y: number;
}

/** Рамка части тела: положение и поворот. */
interface Frame {
  x: number;
  y: number;
  rot: number;
}

/** Параметры позы. Размеры — в долях тела, если не сказано иначе. */
interface Pose {
  /** Поворот тела, rad. */
  bodyRot: number;
  /** Растяжение тела по горизонтали, множитель. */
  stretch: number;
  /** Смещение головы относительно покоя. */
  headX: number;
  headY: number;
  /** Наклон головы, rad. */
  headRot: number;
  /** Наклон ушей: больше — уши опускаются, меньше — поднимаются. */
  ear: number;
  eyes: EyeStyle;
  mouth: MouthStyle;
  paws: PawStyle;
  /** Хвост в системе тела: основание, изгиб, кончик и толщина. */
  tail: { base: Point; control: Point; tip: Point; width: number };
  /** Смещение и сжатие всего кота. */
  offsetY: number;
  scale: number;
}

/** Особенности внешности по возрастам. */
interface Coat {
  /** Цвет морды: у пожилого серая, у остальных светлая. */
  muzzle: string;
  /** Длина усов, px. */
  whisker: number;
  /** Число полос на спине. */
  stripes: number;
}

const COATS: Record<CatAge, Coat> = {
  kitten: { muzzle: PALETTE.cat.belly, whisker: 10, stripes: 2 },
  teen: { muzzle: PALETTE.cat.belly, whisker: 13, stripes: 3 },
  adult: { muzzle: PALETTE.cat.belly, whisker: 15, stripes: 4 },
  senior: { muzzle: PALETTE.cat.muzzle, whisker: 24, stripes: 3 },
};

/** Позы кота. */
const POSES: Record<CatPose, Pose> = {
  sit: {
    bodyRot: 0,
    stretch: 1,
    headX: 0,
    headY: 0,
    headRot: 0,
    ear: 0.12,
    eyes: 'open',
    mouth: 'closed',
    paws: 'down',
    tail: {
      base: { x: -0.78, y: 0.3 },
      control: { x: -1.35, y: 0.5 },
      tip: { x: -1.5, y: -0.35 },
      width: 0.26,
    },
    offsetY: 0,
    scale: 1,
  },
  pounce: {
    bodyRot: -0.28,
    stretch: 1.4,
    headX: 0.85,
    headY: 0.2,
    headRot: 0.15,
    ear: -0.35,
    eyes: 'wide',
    mouth: 'closed',
    paws: 'forward',
    tail: {
      base: { x: -1.15, y: 0.2 },
      control: { x: -1.5, y: 0.05 },
      tip: { x: -1.85, y: -0.3 },
      width: 0.24,
    },
    offsetY: -2,
    scale: 1,
  },
  bite: {
    bodyRot: 0.1,
    stretch: 1.05,
    headX: 0.42,
    headY: 0.32,
    headRot: 0.22,
    ear: -0.1,
    eyes: 'squint',
    mouth: 'bite',
    paws: 'forward',
    tail: {
      base: { x: -0.78, y: 0.3 },
      control: { x: -1.3, y: 0.35 },
      tip: { x: -1.45, y: -0.3 },
      width: 0.26,
    },
    offsetY: 0,
    scale: 1,
  },
  yell: {
    bodyRot: -0.06,
    stretch: 0.98,
    headX: -0.04,
    headY: -0.06,
    headRot: -0.1,
    ear: 0.16,
    eyes: 'wide',
    mouth: 'yell',
    paws: 'down',
    tail: {
      base: { x: -0.78, y: 0.3 },
      control: { x: -1.25, y: 0.1 },
      tip: { x: -1.25, y: -0.9 },
      width: 0.26,
    },
    offsetY: -1,
    scale: 1,
  },
  laser: {
    bodyRot: 0,
    stretch: 1,
    headX: 0,
    headY: 0,
    headRot: 0,
    ear: 0,
    eyes: 'glow',
    mouth: 'closed',
    paws: 'down',
    tail: {
      base: { x: -0.78, y: 0.3 },
      control: { x: -1.4, y: 0.3 },
      tip: { x: -1.6, y: -0.15 },
      width: 0.26,
    },
    offsetY: 0,
    scale: 1,
  },
  hurt: {
    bodyRot: 0.18,
    stretch: 0.94,
    headX: -0.18,
    headY: 0.14,
    headRot: 0.2,
    ear: 0.5,
    eyes: 'squint',
    mouth: 'pain',
    paws: 'tucked',
    tail: {
      base: { x: -0.78, y: 0.3 },
      control: { x: -1.3, y: 0.55 },
      tip: { x: -1.4, y: 0.25 },
      width: 0.34,
    },
    offsetY: 4,
    scale: 0.94,
  },
  sad: {
    bodyRot: 0.05,
    stretch: 0.94,
    headX: -0.06,
    headY: 0.3,
    headRot: 0.12,
    ear: 0.8,
    eyes: 'sad',
    mouth: 'frown',
    paws: 'tucked',
    tail: {
      base: { x: -0.78, y: 0.3 },
      control: { x: -1.15, y: 0.6 },
      tip: { x: -1.05, y: 0.85 },
      width: 0.26,
    },
    offsetY: 5,
    scale: 0.96,
  },
};

/** Полоски на спине: доля полуширины тела. */
const BACK_STRIPES: Record<number, number[]> = {
  2: [-0.24, 0.16],
  3: [-0.4, -0.05, 0.3],
  4: [-0.62, -0.24, 0.16, 0.54],
};

/** Рамка внутри другой: переводит локальные координаты в общие. */
function child(parent: Frame, lx: number, ly: number, rot = 0): Frame {
  const cos = Math.cos(parent.rot);
  const sin = Math.sin(parent.rot);
  return {
    x: parent.x + lx * cos - ly * sin,
    y: parent.y + lx * sin + ly * cos,
    rot: parent.rot + rot,
  };
}

/** Точка рамки в общих координатах. */
function toWorld(f: Frame, lx: number, ly: number): Point {
  const cos = Math.cos(f.rot);
  const sin = Math.sin(f.rot);
  return { x: f.x + lx * cos - ly * sin, y: f.y + lx * sin + ly * cos };
}

/** Точка, повёрнутая вокруг опоры. */
function rotateAround(p: Point, pivot: Point, angle: number): Point {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = p.x - pivot.x;
  const dy = p.y - pivot.y;
  return {
    x: pivot.x + dx * cos - dy * sin,
    y: pivot.y + dx * sin + dy * cos,
  };
}

/** Обводит нарисованную часть тела тёмной обводкой. */
function outline(ctx: DrawCtx, width: number): void {
  ctx.strokeStyle = PALETTE.cat.stripe;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/** Эллипс в рамке: заливка и, если указано, обводка. */
function fillEllipse(
  ctx: DrawCtx,
  f: Frame,
  lx: number,
  ly: number,
  rx: number,
  ry: number,
  color: string,
  extraRot = 0,
  edge = 0,
): void {
  const c = toWorld(f, lx, ly);
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, rx, ry, f.rot + extraRot, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  if (edge > 0) outline(ctx, edge);
}

/** Круг в рамке: заливка и, если указано, обводка. */
function fillCircle(
  ctx: DrawCtx,
  f: Frame,
  lx: number,
  ly: number,
  r: number,
  color: string,
  edge = 0,
): void {
  const c = toWorld(f, lx, ly);
  ctx.beginPath();
  ctx.arc(c.x, c.y, r, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  if (edge > 0) outline(ctx, edge);
}

/** Многоугольник в рамке: заливка и, если указано, обводка. */
function fillPolygon(
  ctx: DrawCtx,
  f: Frame,
  pts: readonly Point[],
  color: string,
  edge = 0,
): void {
  ctx.beginPath();
  pts.forEach((p, i) => {
    const q = toWorld(f, p.x, p.y);
    if (i === 0) ctx.moveTo(q.x, q.y);
    else ctx.lineTo(q.x, q.y);
  });
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (edge > 0) outline(ctx, edge);
}

/** Отрезок в рамке: обводка. */
function strokeSegment(
  ctx: DrawCtx,
  f: Frame,
  from: Point,
  to: Point,
  color: string,
  width: number,
): void {
  const a = toWorld(f, from.x, from.y);
  const b = toWorld(f, to.x, to.y);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

/** Кривая в рамке: обводка. */
function strokeCurve(
  ctx: DrawCtx,
  f: Frame,
  from: Point,
  control: Point,
  to: Point,
  color: string,
  width: number,
): void {
  const a = toWorld(f, from.x, from.y);
  const c = toWorld(f, control.x, control.y);
  const b = toWorld(f, to.x, to.y);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(c.x, c.y, b.x, b.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}

/** Хвост: сужающаяся лента вдоль кривой. Точки заданы в системе тела. */
function fillTail(
  ctx: DrawCtx,
  f: Frame,
  base: Point,
  control: Point,
  tip: Point,
  width: number,
  color: string,
  edge: number,
): void {
  const steps = 12;
  const left: Point[] = [];
  const right: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const u = 1 - s;
    const x = u * u * base.x + 2 * u * s * control.x + s * s * tip.x;
    const y = u * u * base.y + 2 * u * s * control.y + s * s * tip.y;
    const dx = 2 * u * (control.x - base.x) + 2 * s * (tip.x - control.x);
    const dy = 2 * u * (control.y - base.y) + 2 * s * (tip.y - control.y);
    const len = Math.hypot(dx, dy) || 1;
    const half = (width * (1 - 0.75 * s)) / 2;
    left.push({ x: x - (dy / len) * half, y: y + (dx / len) * half });
    right.push({ x: x + (dy / len) * half, y: y - (dx / len) * half });
  }
  fillPolygon(ctx, f, [...left, ...right.reverse()], color, edge);
}

/** Ухо: треугольник по краю головы. `side` — 1 для правого, -1 для левого. */
function drawEar(
  ctx: DrawCtx,
  head: Frame,
  r: number,
  droop: number,
  side: 1 | -1,
  fur: string,
  inner: string,
  edge: number,
): void {
  const outer = { x: side * 0.72 * r, y: -0.42 * r };
  const base = { x: side * 0.16 * r, y: -0.88 * r };
  const tip = { x: side * 0.88 * r, y: -1.42 * r };
  const pivot = { x: (outer.x + base.x) / 2, y: (outer.y + base.y) / 2 };
  const angle = side * droop;
  const shape = [outer, tip, base].map((p) => rotateAround(p, pivot, angle));
  fillPolygon(ctx, head, shape, fur, edge);
  const innerShape = shape.map((p) => ({
    x: pivot.x + (p.x - pivot.x) * 0.55,
    y: pivot.y + (p.y - pivot.y) * 0.55,
  }));
  fillPolygon(ctx, head, innerShape, inner);
}

/** Глаза кота. */
function drawEyes(ctx: DrawCtx, head: Frame, r: number, style: EyeStyle): void {
  const eye = PALETTE.cat.eye;
  const pupil = PALETTE.cat.pupil;
  for (const side of [-1, 1] as const) {
    const x = side * 0.4 * r;
    const y = -0.08 * r;
    if (style === 'squint') {
      fillEllipse(ctx, head, x, y, 0.17 * r, 0.05 * r, pupil);
      continue;
    }
    if (style === 'glow') {
      const alpha = ctx.globalAlpha;
      ctx.globalAlpha = alpha * 0.45;
      fillEllipse(ctx, head, x, y, 0.36 * r, 0.4 * r, eye);
      ctx.globalAlpha = alpha;
      fillEllipse(ctx, head, x, y, 0.2 * r, 0.24 * r, eye);
      fillEllipse(ctx, head, x, y, 0.08 * r, 0.17 * r, PALETTE.cat.belly);
      for (const ray of [-1, 1]) {
        strokeSegment(
          ctx,
          head,
          { x: x + side * 0.3 * r, y: y + ray * 0.12 * r },
          { x: x + side * 0.52 * r, y: y + ray * 0.3 * r },
          eye,
          r * 0.05,
        );
      }
      continue;
    }
    const flat = style === 'sad';
    const wide = style === 'wide';
    fillEllipse(ctx, head, x, y, 0.17 * r, (flat ? 0.12 : wide ? 0.3 : 0.23) * r, eye);
    fillEllipse(ctx, head, x, y, 0.055 * r, (flat ? 0.09 : wide ? 0.2 : 0.17) * r, pupil);
    if (!flat) {
      fillCircle(ctx, head, x - side * 0.06 * r, y - 0.08 * r, 0.05 * r, PALETTE.cat.belly);
    } else {
      strokeSegment(
        ctx,
        head,
        { x: x - side * 0.18 * r, y: y - 0.2 * r },
        { x: x + side * 0.14 * r, y: y - 0.28 * r },
        pupil,
        r * 0.06,
      );
    }
  }
}

/** Зубы во рту. */
function drawTeeth(ctx: DrawCtx, head: Frame, r: number, top: number, bottom: number): void {
  const tooth = PALETTE.cat.belly;
  for (const side of [-1, 1] as const) {
    fillPolygon(
      ctx,
      head,
      [
        { x: side * 0.14 * r, y: top * r },
        { x: side * 0.04 * r, y: top * r },
        { x: side * 0.09 * r, y: bottom * r },
      ],
      tooth,
    );
  }
}

/** Рот кота. */
function drawMouth(ctx: DrawCtx, head: Frame, r: number, style: MouthStyle): void {
  const dark = PALETTE.cat.pupil;
  if (style === 'bite') {
    fillEllipse(ctx, head, 0, 0.68 * r, 0.2 * r, 0.17 * r, dark);
    drawTeeth(ctx, head, r, 0.56, 0.74);
    return;
  }
  if (style === 'yell') {
    fillEllipse(ctx, head, 0, 0.86 * r, 0.24 * r, 0.42 * r, dark);
    drawTeeth(ctx, head, r, 0.52, 0.72);
    return;
  }
  if (style === 'pain') {
    fillEllipse(ctx, head, 0, 0.68 * r, 0.13 * r, 0.12 * r, dark);
    return;
  }
  if (style === 'frown') {
    strokeCurve(
      ctx,
      head,
      { x: -0.22 * r, y: 0.72 * r },
      { x: 0, y: 0.54 * r },
      { x: 0.22 * r, y: 0.72 * r },
      dark,
      r * 0.07,
    );
    return;
  }
  strokeSegment(ctx, head, { x: 0, y: 0.46 * r }, { x: 0, y: 0.58 * r }, dark, r * 0.06);
  for (const side of [-1, 1] as const) {
    strokeCurve(
      ctx,
      head,
      { x: 0, y: 0.58 * r },
      { x: side * 0.12 * r, y: 0.7 * r },
      { x: side * 0.24 * r, y: 0.62 * r },
      dark,
      r * 0.06,
    );
  }
}

/** Усы кота: по три с каждой стороны. */
function drawWhiskers(ctx: DrawCtx, head: Frame, r: number, length: number): void {
  const color = PALETTE.cat.belly;
  const width = Math.max(1, r * 0.03);
  for (const side of [-1, 1] as const) {
    strokeSegment(
      ctx,
      head,
      { x: side * 0.46 * r, y: 0.3 * r },
      { x: side * (0.46 * r + length), y: 0.14 * r },
      color,
      width,
    );
    strokeSegment(
      ctx,
      head,
      { x: side * 0.48 * r, y: 0.4 * r },
      { x: side * (0.48 * r + length * 1.05), y: 0.42 * r },
      color,
      width,
    );
    strokeSegment(
      ctx,
      head,
      { x: side * 0.44 * r, y: 0.5 * r },
      { x: side * (0.44 * r + length * 0.95), y: 0.66 * r },
      color,
      width,
    );
  }
}

/** Голова кота вместе с ушами и мордой. */
function drawHead(ctx: DrawCtx, head: Frame, r: number, coat: Coat, pose: Pose): void {
  const fur = PALETTE.cat.fur;
  const edge = r * 0.08;
  drawEar(ctx, head, r, pose.ear, -1, fur, PALETTE.cat.nose, edge);
  drawEar(ctx, head, r, pose.ear, 1, fur, PALETTE.cat.nose, edge);
  fillCircle(ctx, head, 0, 0, r, fur, edge);
  for (const sx of [-0.32, 0, 0.32]) {
    strokeSegment(
      ctx,
      head,
      { x: sx * r, y: -0.8 * r },
      { x: sx * 1.1 * r, y: -0.5 * r },
      PALETTE.cat.stripe,
      r * 0.1,
    );
  }
  fillEllipse(ctx, head, 0, 0.42 * r, 0.52 * r, 0.36 * r, coat.muzzle);
  fillPolygon(
    ctx,
    head,
    [
      { x: -0.12 * r, y: 0.22 * r },
      { x: 0.12 * r, y: 0.22 * r },
      { x: 0, y: 0.42 * r },
    ],
    PALETTE.cat.nose,
  );
  drawEyes(ctx, head, r, pose.eyes);
  drawMouth(ctx, head, r, pose.mouth);
  drawWhiskers(ctx, head, r, coat.whisker);
}

/**
 * Лапы, свисающие вниз: рисуются под телом и торчат из-под него.
 * Стиль `forward` здесь не используется — для него есть `drawReachingLegs`.
 */
function drawHangingLegs(ctx: DrawCtx, body: Frame, u: number, style: PawStyle): void {
  const fur = PALETTE.cat.fur;
  const pad = PALETTE.cat.belly;
  const edge = u * 0.07;
  const tucked = style === 'tucked';
  for (const side of [-1, 1] as const) {
    fillEllipse(ctx, body, side * 0.34 * u, 0.66 * u, 0.18 * u, 0.34 * u, fur, 0, edge);
    fillEllipse(
      ctx,
      body,
      side * 0.36 * u,
      tucked ? 0.94 * u : 1.08 * u,
      0.24 * u,
      0.14 * u,
      pad,
      0,
      edge,
    );
  }
}

/**
 * Лапы, тянущиеся вперёд и назад: рисуются поверх тела и выходят за его силуэт,
 * иначе заливка тела их затирает.
 */
function drawReachingLegs(ctx: DrawCtx, body: Frame, u: number, stretch: number): void {
  const fur = PALETTE.cat.fur;
  const pad = PALETTE.cat.belly;
  const edge = u * 0.07;
  const front = (stretch - 0.15) * u;
  const back = (-stretch + 0.15) * u;
  // Передняя лапа тянется вперёд, задняя — назад.
  fillEllipse(ctx, body, front, 0.5 * u, 0.45 * u, 0.16 * u, fur, -0.18, edge);
  fillEllipse(ctx, body, front + 0.35 * u, 0.42 * u, 0.19 * u, 0.15 * u, pad, 0, edge);
  fillEllipse(ctx, body, back, 0.45 * u, 0.38 * u, 0.15 * u, fur, 0.12, edge);
  fillEllipse(ctx, body, back - 0.3 * u, 0.5 * u, 0.18 * u, 0.14 * u, pad, 0, edge);
}

/**
 * Рисует кота в локальных координатах с центром в (0, 0).
 * Положение и поворот делает вызывающий код.
 *
 * Прозрачность вызывающего кода не теряется: на входе она запоминается, все
 * альфы модуля считаются от неё (светящиеся глаза — это её доля), на выходе
 * она восстанавливается.
 */
export function drawCat(ctx: DrawCtx, age: CatAge, pose: CatPose, t: number): void {
  const base = ctx.globalAlpha;
  const shape = CAT_SHAPE[age];
  const coat = COATS[age];
  const p = POSES[pose];
  const fur = PALETTE.cat.fur;
  const u = shape.body * p.scale;
  const headR = u * shape.headRatio;
  const breathe = 1 + 0.025 * Math.sin(t * 2.2);
  const sway = Math.sin(t * 1.7);
  const edge = u * 0.07;

  const body: Frame = { x: 0, y: 4 + p.offsetY, rot: p.bodyRot };

  // Хвост: качается в стороны.
  fillTail(
    ctx,
    body,
    { x: p.tail.base.x * u, y: p.tail.base.y * u },
    { x: p.tail.control.x * u + sway * 0.06 * u, y: p.tail.control.y * u },
    {
      x: p.tail.tip.x * u + sway * 0.16 * u,
      y: p.tail.tip.y * u - Math.abs(sway) * 0.03 * u,
    },
    p.tail.width * u,
    fur,
    edge,
  );

  // Задние лапы: видны по бокам тела.
  if (p.paws !== 'forward') {
    for (const side of [-1, 1] as const) {
      fillEllipse(ctx, body, side * 0.66 * u * p.stretch, 0.3 * u, 0.46 * u, 0.4 * u, fur, 0, edge);
    }
  }

  // Лапы, свисающие вниз, рисуются под телом.
  if (p.paws !== 'forward') {
    drawHangingLegs(ctx, body, u, p.paws);
  }

  // Тело и грудь.
  fillEllipse(ctx, body, 0, 0, u * p.stretch, u * 0.68 * breathe, fur, 0, edge);
  fillEllipse(ctx, body, 0, 0.22 * u, 0.42 * u, 0.32 * u, PALETTE.cat.belly, 0, edge * 0.7);

  // Полоски на спине.
  for (const x of BACK_STRIPES[coat.stripes]) {
    strokeSegment(
      ctx,
      body,
      { x: x * u * p.stretch, y: -0.48 * u },
      { x: x * u * p.stretch + 0.05 * u, y: -0.06 * u },
      PALETTE.cat.stripe,
      u * 0.1,
    );
  }

  // Лапы, тянущиеся вперёд и назад, рисуются поверх тела.
  if (p.paws === 'forward') {
    drawReachingLegs(ctx, body, u, p.stretch);
  }

  // Голова: стоит на груди и дышит вместе с телом.
  const head = child(
    body,
    p.headX * u,
    -u * 0.68 * breathe - headR * 0.55 + p.headY * u,
    p.headRot,
  );
  drawHead(ctx, head, headR, coat, p);

  ctx.globalAlpha = base;
}
