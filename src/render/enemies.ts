/**
 * Спрайты врагов: восемь типов из таблицы дизайна 6.3.
 *
 * Спрайт рисуется в локальных координатах, центр в (0, 0), голова смотрит в +x.
 * Тело строится от `u = ENEMIES[kind].radius`: у мышей и крысы оно тянется
 * от -u (круп) до +u (нос), поэтому `radius` равен половине ширины тела — это
 * мишень нажатия в игре. Хвост мыши и усики таракана выходят за пределы тела;
 * их вмещает `ENEMY_BOX` — полуразмер области, которую занимает весь спрайт.
 *
 * Как и спрайт кота, модуль не вызывает `save`, `translate`, `rotate` и `scale`:
 * положение и поворот делает вызывающий код, а состояние контекста спрайт
 * задаёт сам.
 *
 * Прозрачность вызывающего кода модуль не меняет на входе и восстанавливает
 * на выходе: его альфы — это альфа вызывающего кода, умноженная на множитель
 * модуля.
 */
import type { DrawCtx } from './draw';
import { TAU } from './draw';
import type { EnemyKind } from '../config/enemies';
import { ENEMIES } from '../config/enemies';
import { PALETTE } from '../config/palette';

/**
 * Тёмный цвет контура и мелких деталей. Отдельного цвета контура для врагов
 * в палитре нет, поэтому берём самый тёмный — зрачок кота.
 */
const INK = PALETTE.cat.pupil;

/**
 * Полуразмер области, которую занимает спрайт врага, px.
 * Число — крайняя точка спрайта плюс запас в 1–2 px на обводку.
 */
export const ENEMY_BOX: Record<EnemyKind, number> = {
  mouse: 22,
  cockroach: 20,
  poisonMouse: 24,
  poisonCockroach: 22,
  boostMouse: 24,
  fullCockroach: 22,
  goldMouse: 24,
  rat: 56,
};

/** Форма силуэта врага. */
type EnemyForm = 'mouse' | 'rat' | 'cockroach';

/** Значок поверх спины. */
type EnemyBadge = 'skull' | 'bolt' | 'glow';

/** Вид врага: форма силуэта, цвет тела и значок. */
interface EnemyShape {
  form: EnemyForm;
  color: string;
  badge: EnemyBadge | null;
}

/**
 * Виды врагов по дизайну 6.3: серая и рыжая съедобные, зелёные ядовитые со
 * значком черепа, жёлтая мышь-разгон со значком молнии, синий светящийся
 * таракан-сытость, золотая мышь и тёмная большая крыса.
 */
const SHAPES: Record<EnemyKind, EnemyShape> = {
  mouse: { form: 'mouse', color: PALETTE.enemies.mouse, badge: null },
  cockroach: { form: 'cockroach', color: PALETTE.enemies.cockroach, badge: null },
  // Ядовитая мышь светлее ядовитого таракана: дизайн 6.3 — «зелёная» и «тёмно-зелёная».
  poisonMouse: { form: 'mouse', color: PALETTE.effects.poison, badge: 'skull' },
  poisonCockroach: { form: 'cockroach', color: PALETTE.enemies.poison, badge: 'skull' },
  boostMouse: { form: 'mouse', color: PALETTE.enemies.boost, badge: 'bolt' },
  fullCockroach: { form: 'cockroach', color: PALETTE.enemies.full, badge: 'glow' },
  goldMouse: { form: 'mouse', color: PALETTE.enemies.gold, badge: null },
  rat: { form: 'rat', color: PALETTE.enemies.rat, badge: null },
};

/** Точка в локальных координатах. */
interface Point {
  x: number;
  y: number;
}

/**
 * Центр тела врага в долях u: на нём стоит значок и вокруг него светится ореол.
 * Значения совпадают с центрами туловища в таблицах ниже.
 */
const BODY_CENTER: Record<EnemyForm, Point> = {
  mouse: { x: -0.32, y: 0.04 },
  rat: { x: -0.3, y: 0.05 },
  cockroach: { x: -0.15, y: -0.1 },
};

/** Пропорции грызуна: все размеры в долях u (полуширины тела). */
interface RodentShape {
  /** Туловище: центр и полуоси. */
  body: { x: number; y: number; rx: number; ry: number };
  /** Голова: центр и радиус. */
  head: { x: number; y: number; r: number };
  /** Мордочка: центр и радиус. */
  snout: { x: number; y: number; r: number };
  /** Ближнее ухо и его радиус. */
  ear: Point;
  earR: number;
  /** Дальнее ухо. */
  earBack: Point;
  /** Глаз. */
  eye: Point;
  /** Лапы: ближняя передняя, дальняя передняя, ближняя задняя, дальняя задняя. */
  legFront: Point;
  legFrontBack: Point;
  legBack: Point;
  legBackBack: Point;
  /** Полуоси лапы. */
  legRx: number;
  legRy: number;
  /** Хвост: основание, изгиб, кончик и толщина у основания. */
  tail: { from: Point; control: Point; tip: Point; width: number };
}

/** Пропорции обычной мыши. */
const MOUSE: RodentShape = {
  body: { x: -0.32, y: 0.04, rx: 0.68, ry: 0.44 },
  head: { x: 0.58, y: -0.16, r: 0.38 },
  snout: { x: 0.9, y: -0.06, r: 0.1 },
  ear: { x: 0.68, y: -0.48 },
  earR: 0.23,
  earBack: { x: 0.4, y: -0.5 },
  eye: { x: 0.72, y: -0.22 },
  legFront: { x: 0.14, y: 0.5 },
  legFrontBack: { x: 0.04, y: 0.44 },
  legBack: { x: -0.58, y: 0.48 },
  legBackBack: { x: -0.7, y: 0.42 },
  legRx: 0.11,
  legRy: 0.2,
  tail: {
    from: { x: -0.95, y: 0.1 },
    control: { x: -1.45, y: 0.3 },
    tip: { x: -2.05, y: -0.2 },
    width: 0.14,
  },
};

/** Пропорции крысы: покрупнее, голова шире, хвост толще. */
const RAT: RodentShape = {
  body: { x: -0.3, y: 0.05, rx: 0.7, ry: 0.46 },
  head: { x: 0.56, y: -0.2, r: 0.44 },
  snout: { x: 0.88, y: -0.06, r: 0.12 },
  ear: { x: 0.68, y: -0.56 },
  earR: 0.25,
  earBack: { x: 0.36, y: -0.58 },
  eye: { x: 0.7, y: -0.26 },
  legFront: { x: 0.16, y: 0.52 },
  legFrontBack: { x: 0.04, y: 0.46 },
  legBack: { x: -0.56, y: 0.5 },
  legBackBack: { x: -0.68, y: 0.44 },
  legRx: 0.12,
  legRy: 0.22,
  tail: {
    from: { x: -0.95, y: 0.12 },
    control: { x: -1.5, y: 0.35 },
    tip: { x: -2.2, y: -0.15 },
    width: 0.2,
  },
};

/** Обводит текущий путь тёмным цветом. */
function outline(ctx: DrawCtx, width: number): void {
  if (width <= 0) return;
  ctx.strokeStyle = INK;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/** Заливает эллипс и обводит его тёмным. */
function fillEllipse(
  ctx: DrawCtx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  edge: number,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  outline(ctx, edge);
}

/** Заливает круг и обводит его тёмным. */
function fillCircle(
  ctx: DrawCtx,
  x: number,
  y: number,
  r: number,
  color: string,
  edge: number,
): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  outline(ctx, edge);
}

/** Заливает многоугольник и обводит его тёмным. */
function fillPolygon(
  ctx: DrawCtx,
  pts: readonly Point[],
  color: string,
  edge: number,
): void {
  ctx.beginPath();
  pts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  outline(ctx, edge);
}

/** Рисует отрезок: тёмной обводкой и тонкой линией поверх. */
function strokeLimb(
  ctx: DrawCtx,
  from: Point,
  to: Point,
  color: string,
  width: number,
  edge: number,
): void {
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = width + edge * 2;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

/** Хвост: сужающаяся лента вдоль квадратичной кривой. */
function fillTail(
  ctx: DrawCtx,
  from: Point,
  control: Point,
  tip: Point,
  width: number,
  color: string,
  edge: number,
): void {
  const steps = 10;
  const left: Point[] = [];
  const right: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const k = 1 - s;
    const x = k * k * from.x + 2 * k * s * control.x + s * s * tip.x;
    const y = k * k * from.y + 2 * k * s * control.y + s * s * tip.y;
    const dx = 2 * k * (control.x - from.x) + 2 * s * (tip.x - control.x);
    const dy = 2 * k * (control.y - from.y) + 2 * s * (tip.y - control.y);
    const len = Math.hypot(dx, dy) || 1;
    const half = (width * (1 - 0.72 * s)) / 2;
    left.push({ x: x - (dy / len) * half, y: y + (dx / len) * half });
    right.push({ x: x + (dy / len) * half, y: y - (dx / len) * half });
  }
  fillPolygon(ctx, [...left, ...right.reverse()], color, edge);
}

/** Значок черепа: свод, челюсть и глазницы. */
function drawSkull(ctx: DrawCtx, x: number, y: number, u: number, edge: number): void {
  fillPolygon(
    ctx,
    [
      { x: x - 0.14 * u, y: y + 0.02 * u },
      { x: x + 0.14 * u, y: y + 0.02 * u },
      { x: x + 0.09 * u, y: y + 0.26 * u },
      { x: x - 0.09 * u, y: y + 0.26 * u },
    ],
    PALETTE.badges.skull,
    edge,
  );
  fillCircle(ctx, x, y - 0.09 * u, 0.29 * u, PALETTE.badges.skull, edge);
  fillCircle(ctx, x - 0.11 * u, y - 0.09 * u, 0.075 * u, INK, 0);
  fillCircle(ctx, x + 0.11 * u, y - 0.09 * u, 0.075 * u, INK, 0);
}

/** Значок молнии. */
function drawBolt(ctx: DrawCtx, x: number, y: number, u: number, edge: number): void {
  const s = 0.46 * u;
  const shape: readonly Point[] = [
    { x: 0.18, y: -1 },
    { x: -0.55, y: 0.12 },
    { x: -0.02, y: 0.12 },
    { x: -0.22, y: 1 },
    { x: 0.58, y: -0.18 },
    { x: 0.05, y: -0.18 },
  ];
  fillPolygon(
    ctx,
    shape.map((p) => ({ x: x + p.x * s, y: y + p.y * s })),
    PALETTE.badges.bolt,
    edge,
  );
}

/** Светящееся ядро таракана-сытости. */
function drawGlowCore(ctx: DrawCtx, x: number, y: number, u: number): void {
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * 0.85;
  fillCircle(ctx, x, y, 0.2 * u, PALETTE.badges.glow, 0);
  ctx.globalAlpha = alpha;
}

/** Ореол свечения вокруг таракана-сытости: два круга, чтобы край не был резким. */
function drawGlowHalo(ctx: DrawCtx, x: number, y: number, u: number): void {
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * 0.16;
  fillCircle(ctx, x, y, 1.2 * u, PALETTE.badges.glow, 0);
  ctx.globalAlpha = alpha * 0.3;
  fillCircle(ctx, x, y, 0.95 * u, PALETTE.badges.glow, 0);
  ctx.globalAlpha = alpha;
}

/** Значок на спине врага. */
function drawBadge(
  ctx: DrawCtx,
  badge: EnemyBadge,
  x: number,
  y: number,
  u: number,
  edge: number,
): void {
  if (badge === 'skull') drawSkull(ctx, x, y, u, edge);
  else if (badge === 'bolt') drawBolt(ctx, x, y, u, edge);
  else drawGlowCore(ctx, x, y, u);
}

/**
 * Мышь и крыса: вид сбоку — округлое тело, круглые уши, длинный хвост,
 * четыре лапы.
 */
function drawRodent(
  ctx: DrawCtx,
  u: number,
  color: string,
  s: RodentShape,
  t: number,
  flip: number,
  squash: number,
  edge: number,
  stunned: boolean,
): void {
  const sway = Math.sin(t * 2.4);
  const step = Math.sin(t * 9);
  const y = (v: number): number => flip * squash * v * u;
  /** Тонкие части — хвост и лапы — обводим слабее, иначе они чернеют целиком. */
  const thin = edge * 0.6;

  // Хвост: качается в стороны.
  fillTail(
    ctx,
    { x: s.tail.from.x * u, y: y(s.tail.from.y) },
    {
      x: s.tail.control.x * u,
      y: y(s.tail.control.y + sway * 0.12),
    },
    { x: s.tail.tip.x * u, y: y(s.tail.tip.y + sway * 0.16) },
    s.tail.width * u,
    color,
    thin,
  );

  // Дальние лапы — под телом, видны только кончики. Лапы перебираются: передние
  // идут вперёд, задние — назад.
  fillEllipse(
    ctx,
    (s.legFrontBack.x + step * 0.05) * u,
    y(s.legFrontBack.y + step * 0.02),
    s.legRx * 0.85 * u,
    s.legRy * 0.9 * u,
    color,
    thin,
  );
  fillEllipse(
    ctx,
    (s.legBackBack.x - step * 0.05) * u,
    y(s.legBackBack.y - step * 0.02),
    s.legRx * 0.85 * u,
    s.legRy * 0.9 * u,
    color,
    thin,
  );

  // Тело.
  fillEllipse(
    ctx,
    s.body.x * u,
    y(s.body.y),
    s.body.rx * u,
    s.body.ry * squash * u,
    color,
    edge,
  );

  // Ближние лапы — поверх тела, иначе их затирает заливка.
  fillEllipse(
    ctx,
    (s.legFront.x + step * 0.07) * u,
    y(s.legFront.y - step * 0.03),
    s.legRx * u,
    s.legRy * u,
    color,
    thin,
  );
  fillEllipse(
    ctx,
    (s.legBack.x - step * 0.07) * u,
    y(s.legBack.y + step * 0.03),
    s.legRx * u,
    s.legRy * u,
    color,
    thin,
  );

  // Уши за головой, голова, мордочка.
  fillCircle(ctx, s.earBack.x * u, y(s.earBack.y), s.earR * u, color, edge);
  fillCircle(ctx, s.ear.x * u, y(s.ear.y), s.earR * u, color, edge);
  fillCircle(ctx, s.head.x * u, y(s.head.y), s.head.r * u, color, edge);
  fillCircle(ctx, s.snout.x * u, y(s.snout.y), s.snout.r * u, color, edge);

  // Глаз: точка в обычной позе, закрытая линия у оглушённого.
  const eye = { x: s.eye.x * u, y: y(s.eye.y) };
  if (stunned) {
    strokeLimb(
      ctx,
      { x: eye.x - 0.09 * u, y: eye.y },
      { x: eye.x + 0.09 * u, y: eye.y },
      INK,
      0.07 * u,
      0,
    );
  } else {
    fillCircle(ctx, eye.x, eye.y, 0.09 * u, INK, 0);
  }
}

/**
 * Таракан: плоское тело, шесть лап и два длинных усика.
 */
function drawCockroach(
  ctx: DrawCtx,
  u: number,
  color: string,
  t: number,
  flip: number,
  squash: number,
  edge: number,
  stunned: boolean,
): void {
  const sway = Math.sin(t * 6);
  const step = Math.sin(t * 9);
  const y = (v: number): number => flip * squash * v * u;

  const body = { x: -0.15, y: -0.1, rx: 0.85, ry: 0.4 };
  const head = { x: 0.7, y: -0.04, r: 0.3 };
  /** Нижний край тела в точке x. */
  const belly = (x: number): number =>
    body.y + body.ry * Math.sqrt(Math.max(0, 1 - ((x - body.x) / body.rx) ** 2));
  /** Тонкие части — усики и лапы — обводим слабее, иначе они чернеют целиком. */
  const thin = edge * 0.55;

  // Усики: длинные, тянутся вперёд и покачиваются.
  fillTail(
    ctx,
    { x: 0.96 * u, y: y(-0.12) },
    { x: 1.25 * u, y: y(-0.3 + sway * 0.1) },
    { x: 1.55 * u, y: y(-0.42 + sway * 0.18) },
    0.075 * u,
    color,
    thin,
  );
  fillTail(
    ctx,
    { x: 0.96 * u, y: y(0.06) },
    { x: 1.22 * u, y: y(0.18 - sway * 0.1) },
    { x: 1.5 * u, y: y(0.28 - sway * 0.18) },
    0.075 * u,
    color,
    thin,
  );

  // Дальние лапы — под телом.
  for (const xa of [0.45, -0.05, -0.55]) {
    const base = belly(xa - 0.06);
    strokeLimb(
      ctx,
      { x: (xa - 0.06) * u, y: y(base - 0.02) },
      { x: (xa - 0.2) * u, y: y(base + 0.06) },
      color,
      0.07 * u,
      thin,
    );
    strokeLimb(
      ctx,
      { x: (xa - 0.2) * u, y: y(base + 0.06) },
      { x: (xa - 0.42) * u, y: y(0.44) },
      color,
      0.06 * u,
      thin,
    );
  }

  // Тело.
  fillEllipse(ctx, body.x * u, y(body.y), body.rx * u, body.ry * squash * u, color, edge);

  // Ближние лапы — поверх тела.
  for (const xa of [0.45, -0.05, -0.55]) {
    const base = belly(xa);
    const swing = (xa > 0.2 ? 1 : -1) * step * 0.08;
    strokeLimb(
      ctx,
      { x: (xa + swing) * u, y: y(base) },
      { x: (xa - 0.12 + swing) * u, y: y(base + 0.16) },
      color,
      0.075 * u,
      thin,
    );
    strokeLimb(
      ctx,
      { x: (xa - 0.12 + swing) * u, y: y(base + 0.16) },
      { x: (xa - 0.34 + swing) * u, y: y(0.58 + step * 0.03) },
      color,
      0.065 * u,
      thin,
    );
  }

  // Сегменты на спине.
  for (const sx of [-0.45, -0.05]) {
    const top = body.y - body.ry * Math.sqrt(Math.max(0, 1 - ((sx - body.x) / body.rx) ** 2));
    const bottom = belly(sx);
    strokeLimb(
      ctx,
      { x: sx * u, y: y(top + 0.04) },
      { x: (sx - 0.06) * u, y: y(bottom - 0.04) },
      INK,
      0.05 * u,
      0,
    );
  }

  // Голова и глаза.
  fillCircle(ctx, head.x * u, y(head.y), head.r * u, color, edge);
  if (stunned) {
    for (const ex of [-0.1, 0.1]) {
      strokeLimb(
        ctx,
        { x: (head.x + ex - 0.05) * u, y: y(head.y) },
        { x: (head.x + ex + 0.05) * u, y: y(head.y) },
        INK,
        0.06 * u,
        0,
      );
    }
  } else {
    fillCircle(ctx, (head.x + 0.1) * u, y(head.y - 0.09), 0.07 * u, INK, 0);
    fillCircle(ctx, (head.x + 0.1) * u, y(head.y + 0.09), 0.07 * u, INK, 0);
  }
}

/**
 * Рисует врага в локальных координатах с центром в (0, 0), головой в +x.
 * `stunned: true` — враг лежит на спине: лапы вверх, глаза закрыты.
 *
 * Прозрачность вызывающего кода не теряется: на входе она запоминается, все
 * альфы модуля считаются от неё, на выходе она восстанавливается.
 */
export function drawEnemy(
  ctx: DrawCtx,
  kind: EnemyKind,
  t: number,
  opts?: { stunned?: boolean },
): void {
  const base = ctx.globalAlpha;
  const shape = SHAPES[kind];
  const u = ENEMIES[kind].radius;
  const stunned = opts?.stunned === true;
  const flip = stunned ? -1 : 1;
  const squash = stunned ? 0.85 : 1;
  const edge = Math.max(0.8, u * 0.08);
  const center = BODY_CENTER[shape.form];

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Ореол свечения — под телом, чтобы само тело осталось резким.
  if (shape.badge === 'glow') {
    drawGlowHalo(ctx, center.x * u, flip * squash * center.y * u, u);
  }

  if (shape.form === 'cockroach') {
    drawCockroach(ctx, u, shape.color, t, flip, squash, edge, stunned);
  } else {
    drawRodent(
      ctx,
      u,
      shape.color,
      shape.form === 'rat' ? RAT : MOUSE,
      t,
      flip,
      squash,
      edge,
      stunned,
    );
  }

  if (shape.badge) {
    drawBadge(ctx, shape.badge, center.x * u, flip * squash * center.y * u, u, edge);
  }

  ctx.globalAlpha = base;
}
