/**
 * Параметрические спрайты: кот, враги, предметы, обманки.
 *
 * Геометрия задана в логических координатах игры (540×960), а растеризуется
 * на пиксельной сетке `S` (логических пикселей на один пиксель сетки):
 * S = 3 → сетка 180×320, S = 2 → сетка 270×480. Ни одна фигура не
 * сглаживается, поэтому на любой сетке получается честный пиксель-арт.
 *
 * Та же параметрическая модель на обеих сетках: меняется не рисунок, а
 * разрешение — пропорции и правила остаются одними и теми же.
 *
 * Силуэт важнее деталей: у мыши ухо и хвост, у таракана плоское вытянутое
 * тело, у ядовитой мыши горбатая спина и зубы. По силуэту враг читается даже
 * в оттенках серого.
 */
import { ellipse, rect, poly, paint, drawParts, thickLine, fillEllipse, fillRect } from './draw-pixel.mjs';

/** Логический пиксель → пиксель сетки. */
export function px(value, S) {
  return Math.round(value / S);
}

/** Цвета по символам в готовом виде. */
export function colorsOf(style) {
  const out = {};
  for (const [symbol, hex] of Object.entries(style.colors)) {
    const value = hex.replace('#', '');
    out[symbol] = [
      parseInt(value.slice(0, 2), 16),
      parseInt(value.slice(2, 4), 16),
      parseInt(value.slice(4, 6), 16),
      255,
    ];
  }
  return out;
}

/* ─────────────────────────────── КОТ ─────────────────────────────── */

/** Пропорции кота по возрастам: полуширина тела и доля головы. */
export const CAT_SHAPE = {
  kitten: { body: 30, head: 0.8, leg: 10, tail: 30, ear: 0.5 },
  teen: { body: 38, head: 0.64, leg: 14, tail: 40, ear: 0.46 },
  adult: { body: 46, head: 0.58, leg: 16, tail: 50, ear: 0.44 },
  senior: { body: 45, head: 0.62, leg: 15, tail: 46, ear: 0.46 },
};

/** Особенности внешности: морда, усы, полосы. */
export const CAT_COAT = {
  kitten: { muzzle: 'b', whisker: 10, stripes: 2 },
  teen: { muzzle: 'b', whisker: 13, stripes: 3 },
  adult: { muzzle: 'b', whisker: 15, stripes: 4 },
  senior: { muzzle: 'm', whisker: 24, stripes: 3 },
};

/**
 * Рисует кота в позе.
 *
 * @param {import('./canvas.mjs').PixelCanvas} canvas холст
 * @param {number} cx центр по X, в пикселях сетки
 * @param {number} cy центр по Y, в пикселях сетки
 * @param {string} age возраст
 * @param {string} pose поза
 * @param {number} S логических пикселей на пиксель сетки
 * @param {Record<string, number[]>} pal цвета
 */
export function drawCatSprite(canvas, cx, cy, age, pose, S, pal) {
  const shape = CAT_SHAPE[age];
  const coat = CAT_COAT[age];
  const body = Math.max(3, px(shape.body, S));
  const headR = Math.max(2, px(shape.body * shape.head, S));
  const leg = Math.max(1, px(shape.leg, S));
  const outline = pal.o;

  const lying = pose === 'pounce' || pose === 'bite';
  const headDrop = lying ? Math.round(headR * 0.45) : 0;
  const headFwd = lying ? Math.round(body * 0.5) : 0;
  const squash = lying ? 0.85 : 1;

  const headX = cx + headFwd;
  const headY = cy - Math.round(body * 0.72) + headDrop;
  const bodyY = cy + Math.round(leg * 0.5);

  const bodyRx = Math.max(2, Math.round(body * squash));
  const bodyRy = Math.max(2, Math.round(body * 0.72 * squash));

  const parts = [];

  // Хвост: у котёнка короткий и прямой, у взрослого длинный загнутый.
  const tailW = Math.max(1, px(6, S));
  const tailLen = px(shape.tail, S);
  const tailTipX = cx - bodyRx - tailLen;
  const tailTipY = bodyY - Math.round(body * 0.55);
  parts.push(
    poly(
      [
        [cx - bodyRx * 0.55, bodyY + bodyRy * 0.35],
        [cx - bodyRx - tailLen * 0.55, tailTipY + tailW * 1.4],
        [tailTipX, tailTipY],
      ],
      tailW,
      pal.f,
    ),
  );

  // Задние лапы видны по бокам тела.
  parts.push(
    ellipse(cx - bodyRx * 0.72, bodyY + bodyRy * 0.55, Math.max(1, Math.round(leg * 0.5)), Math.max(1, Math.round(leg * 0.34)), pal.f),
  );
  parts.push(
    ellipse(cx + bodyRx * 0.72, bodyY + bodyRy * 0.55, Math.max(1, Math.round(leg * 0.5)), Math.max(1, Math.round(leg * 0.34)), pal.f),
  );

  // Тело.
  parts.push(ellipse(cx, bodyY, bodyRx, bodyRy, pal.f));

  // Передние лапы.
  if (!lying) {
    parts.push(ellipse(cx - bodyRx * 0.42, bodyY + bodyRy * 0.72, Math.max(1, Math.round(leg * 0.42)), Math.max(1, Math.round(leg * 0.28)), pal.b));
    parts.push(ellipse(cx + bodyRx * 0.42, bodyY + bodyRy * 0.72, Math.max(1, Math.round(leg * 0.42)), Math.max(1, Math.round(leg * 0.28)), pal.b));
  } else {
    parts.push(ellipse(cx + bodyRx * 0.8, bodyY + bodyRy * 0.3, Math.max(1, Math.round(leg * 0.45)), Math.max(1, Math.round(leg * 0.26)), pal.b));
    parts.push(ellipse(cx - bodyRx * 0.8, bodyY + bodyRy * 0.3, Math.max(1, Math.round(leg * 0.45)), Math.max(1, Math.round(leg * 0.26)), pal.b));
  }

  // Уши: широкие треугольники по бокам головы.
  const earR = Math.max(2, Math.round(headR * shape.ear));
  const earY = headY - headR * 0.55;
  parts.push(
    poly(
      [
        [headX - headR * 0.85, earY + earR * 0.4],
        [headX - headR * 0.62, earY - earR * 1.1],
        [headX - headR * 0.08, earY - earR * 0.15],
      ],
      2,
      pal.f,
    ),
  );
  parts.push(
    poly(
      [
        [headX + headR * 0.85, earY + earR * 0.4],
        [headX + headR * 0.62, earY - earR * 1.1],
        [headX + headR * 0.08, earY - earR * 0.15],
      ],
      2,
      pal.f,
    ),
  );

  // Голова.
  parts.push(ellipse(headX, headY, headR, headR * 0.9, pal.f));

  // Контур силуэта, затем заливка.
  drawParts(canvas, parts, outline);

  // Внутренние уши: розовая вставка.
  const inner = pal.n;
  fillEllipse(canvas, headX - headR * 0.52, earY - earR * 0.35, Math.max(1, Math.round(earR * 0.32)), Math.max(1, Math.round(earR * 0.26)), inner);
  fillEllipse(canvas, headX + headR * 0.52, earY - earR * 0.35, Math.max(1, Math.round(earR * 0.32)), Math.max(1, Math.round(earR * 0.26)), inner);

  // Полоски на спине: рыжая полосатая шерсть.
  const stripes = coat.stripes;
  for (let i = 0; i < stripes; i++) {
    const t = stripes === 1 ? 0.5 : i / (stripes - 1);
    const sx = Math.round(cx - bodyRx * 0.62 + t * bodyRx * 1.24);
    const top = Math.round(bodyY - bodyRy * 0.62);
    const height = Math.max(1, Math.round(bodyRy * 0.5));
    fillRect(canvas, sx, top, Math.max(1, Math.round(bodyRx * 0.12)), height, pal.d);
  }

  // Полоски на хвосте.
  for (let i = 0; i < 2; i++) {
    const t = 0.35 + i * 0.28;
    const sx = Math.round(cx - bodyRx * 0.55 - tailLen * t);
    const sy = Math.round(bodyY + bodyRy * 0.35 - tailLen * t * 0.55);
    fillRect(canvas, sx, sy, Math.max(1, Math.round(tailW * 1.4)), Math.max(1, Math.round(tailW)), pal.d);
  }

  // Светлый живот.
  fillEllipse(
    canvas,
    cx,
    bodyY + bodyRy * 0.5,
    Math.max(1, Math.round(bodyRx * 0.45)),
    Math.max(1, Math.round(bodyRy * 0.42)),
    pal.b,
  );

  // Морда, глаза, нос, рот.
  const muzzleR = Math.max(1, Math.round(headR * 0.4));
  fillEllipse(canvas, headX, headY + headR * 0.4, muzzleR, muzzleR * 0.66, pal[coat.muzzle]);

  const eyeY = headY - headR * 0.12;
  const eyeDX = headR * 0.44;
  const eyeR = Math.max(1, Math.round(headR * 0.22));

  if (pose === 'laser') {
    fillEllipse(canvas, headX - eyeDX, eyeY, eyeR, eyeR, pal.x);
    fillEllipse(canvas, headX + eyeDX, eyeY, eyeR, eyeR, pal.x);
  } else if (pose === 'hurt' || pose === 'sad' || pose === 'yell') {
    fillRect(canvas, Math.round(headX - eyeDX - eyeR), Math.round(eyeY), eyeR * 2 + 1, 1, pal.p);
    fillRect(canvas, Math.round(headX + eyeDX - eyeR), Math.round(eyeY), eyeR * 2 + 1, 1, pal.p);
  } else {
    fillEllipse(canvas, headX - eyeDX, eyeY, eyeR, eyeR, pal.e);
    fillEllipse(canvas, headX + eyeDX, eyeY, eyeR, eyeR, pal.e);
    const pupilR = Math.max(1, Math.round(eyeR * 0.45));
    fillEllipse(canvas, headX - eyeDX, eyeY, pupilR, pupilR, pal.p);
    fillEllipse(canvas, headX + eyeDX, eyeY, pupilR, pupilR, pal.p);
    // Блик в глазу: кот сразу «живой».
    if (eyeR > 1) {
      canvas.set(headX - eyeDX - 1, eyeY - 1, pal.w);
      canvas.set(headX + eyeDX - 1, eyeY - 1, pal.w);
    }
  }

  const noseY = headY + headR * 0.3;
  fillRect(canvas, Math.round(headX - 1), Math.round(noseY), 2, 1, pal.n);

  if (pose === 'yell') {
    fillEllipse(canvas, headX, noseY + 2, Math.max(1, Math.round(headR * 0.32)), Math.max(1, Math.round(headR * 0.3)), pal.p);
    fillRect(canvas, Math.round(headX - 1), Math.round(noseY + 1), 2, 1, pal.w);
  } else if (pose === 'bite') {
    fillRect(canvas, Math.round(headX - 2), Math.round(noseY + 1), 4, 1, pal.p);
    fillRect(canvas, Math.round(headX - 2), Math.round(noseY), 1, 1, pal.w);
    fillRect(canvas, Math.round(headX + 1), Math.round(noseY), 1, 1, pal.w);
  } else if (pose === 'sad') {
    fillRect(canvas, Math.round(headX - 2), Math.round(noseY + 1), 4, 1, pal.p);
  }

  // Усы: у пожилого кота заметно длиннее.
  const whisker = Math.max(1, px(coat.whisker, S));
  const wy = headY + headR * 0.42;
  for (const dir of [-1, 1]) {
    thickLine(canvas, headX + dir * headR * 0.55, wy, headX + dir * (headR * 0.55 + whisker), wy - whisker * 0.45, 1, pal[coat.muzzle]);
    thickLine(canvas, headX + dir * headR * 0.55, wy + 2, headX + dir * (headR * 0.55 + whisker * 0.85), wy + 2 + whisker * 0.3, 1, pal[coat.muzzle]);
  }
}

/* ────────────────────────────── ВРАГИ ────────────────────────────── */

/** Вид врага: форма силуэта, цвета и знак. */
export const ENEMY_SHAPE = {
  mouse: { form: 'mouse', body: 'g', shade: 'h', badge: null, humped: false, teeth: false },
  cockroach: { form: 'roach', body: 'c', shade: 'k', badge: null },
  poisonMouse: { form: 'mouse', body: 'G', shade: 'H', badge: 'skull', humped: true, teeth: true },
  poisonCockroach: { form: 'roach', body: 'G', shade: 'H', badge: 'skull' },
  boostMouse: { form: 'mouse', body: 'Y', shade: 'Z', badge: 'bolt' },
  fullCockroach: { form: 'roach', body: 'F', shade: 'K', badge: 'glow' },
  goldMouse: { form: 'mouse', body: 'r', shade: 't', badge: 'shimmer' },
  rat: { form: 'rat', body: 'R', shade: 'T', badge: null, humped: true },
};

/** Габариты врага в логических пикселях: полуширина и полувысота тела. */
export const ENEMY_SIZE = {
  mouse: { rx: 22, ry: 15 },
  cockroach: { rx: 21, ry: 12 },
  poisonMouse: { rx: 23, ry: 16 },
  poisonCockroach: { rx: 22, ry: 13 },
  boostMouse: { rx: 22, ry: 15 },
  fullCockroach: { rx: 21, ry: 12 },
  goldMouse: { rx: 22, ry: 15 },
  rat: { rx: 48, ry: 32 },
};

/**
 * Рисует врага: тело, лапы, знак.
 *
 * @param {import('./canvas.mjs').PixelCanvas} canvas холст
 * @param {number} cx центр по X
 * @param {number} cy центр по Y
 * @param {string} kind вид врага
 * @param {number} S логических пикселей на пиксель сетки
 * @param {Record<string, number[]>} pal цвета
 * @param {boolean} stunned оглушён
 */
export function drawEnemySprite(canvas, cx, cy, kind, S, pal, stunned = false) {
  const shape = ENEMY_SHAPE[kind];
  const size = ENEMY_SIZE[kind];
  const rx = Math.max(3, px(size.rx, S));
  const ry = Math.max(2, px(size.ry, S));
  const outline = pal.o;

  const parts = [];

  if (shape.form === 'roach') {
    // Таракан: широкое плоское тело, три пары лап, длинные усики.
    for (const side of [-1, 1]) {
      parts.push(
        poly(
          [
            [cx + rx * 0.5, cy + side * ry * 0.45],
            [cx + rx * 1.05, cy + side * ry * 0.95],
          ],
          1,
          pal[shape.shade],
        ),
      );
      parts.push(
        poly(
          [
            [cx - rx * 0.1, cy + side * ry * 0.6],
            [cx - rx * 0.25, cy + side * ry * 1.25],
          ],
          1,
          pal[shape.shade],
        ),
      );
      parts.push(
        poly(
          [
            [cx - rx * 0.62, cy + side * ry * 0.5],
            [cx - rx * 0.9, cy + side * ry * 1.05],
          ],
          1,
          pal[shape.shade],
        ),
      );
      // Усик.
      parts.push(
        poly(
          [
            [cx + rx * 0.75, cy + side * ry * 0.3],
            [cx + rx * 1.5, cy + side * ry * 0.75],
          ],
          1,
          pal[shape.shade],
        ),
      );
    }
    parts.push(ellipse(cx, cy, rx, ry, pal[shape.body]));
    // Надкрылья: полосы поперёк тела.
    parts.push(ellipse(cx - rx * 0.18, cy, rx * 0.55, ry * 0.82, pal[shape.shade]));
    parts.push(ellipse(cx + rx * 0.42, cy, rx * 0.36, ry * 0.72, pal[shape.body]));
  } else {
    // Мышь и крыса: тело, горбатая спина, голова, ухо, морда, хвост, лапы.
    const tailW = Math.max(1, Math.round(rx * 0.1));
    const tailLen = Math.round(rx * 1.15);
    parts.push(
      poly(
        [
          [cx - rx * 0.7, cy + ry * 0.25],
          [cx - rx * 1.35, cy + ry * 0.75],
          [cx - rx * 1.75, cy - ry * 0.35],
        ],
        tailW,
        pal[shape.shade],
      ),
    );

    // Задние лапы.
    parts.push(
      poly(
        [
          [cx - rx * 0.5, cy + ry * 0.55],
          [cx - rx * 0.72, cy + ry * 1.15],
        ],
        Math.max(1, Math.round(rx * 0.14)),
        pal[shape.shade],
      ),
    );
    parts.push(
      poly(
        [
          [cx + rx * 0.3, cy + ry * 0.6],
          [cx + rx * 0.15, cy + ry * 1.2],
        ],
        Math.max(1, Math.round(rx * 0.14)),
        pal[shape.shade],
      ),
    );

    // Тело: у ядовитой мыши спина горбатая, у обычной — ровная.
    const bodyRy = shape.humped ? ry * 0.95 : ry * 0.8;
    const bodyCy = shape.humped ? cy - ry * 0.12 : cy;
    parts.push(ellipse(cx - rx * 0.12, bodyCy, rx * 0.72, bodyRy, pal[shape.body]));

    // Голова.
    const headR = Math.max(2, Math.round(rx * 0.46));
    parts.push(ellipse(cx + rx * 0.58, cy - ry * 0.3, headR, headR * 0.94, pal[shape.body]));
    // Ухо: круглое, с яркой внутренней вставкой.
    parts.push(ellipse(cx + rx * 0.52, cy - ry * 0.85, headR * 0.62, headR * 0.62, pal[shape.body]));
    // Морда.
    parts.push(ellipse(cx + rx * 0.95, cy - ry * 0.18, headR * 0.42, headR * 0.36, pal[shape.body]));

    // Передние лапы.
    parts.push(
      poly(
        [
          [cx + rx * 0.42, cy + ry * 0.35],
          [cx + rx * 0.3, cy + ry * 0.95],
        ],
        Math.max(1, Math.round(rx * 0.12)),
        pal[shape.shade],
      ),
    );
  }

  drawParts(canvas, parts, outline);

  // Внутреннее ухо: у грызуна розовое — читаемый признак.
  if (shape.form !== 'roach') {
    const headR = Math.max(2, Math.round(rx * 0.46));
    fillEllipse(canvas, cx + rx * 0.52, cy - ry * 0.85, Math.max(1, Math.round(headR * 0.3)), Math.max(1, Math.round(headR * 0.3)), pal.n);
  }

  // Глаз: у крысы красный, у остальных тёмный с бликом.
  const eyeX = shape.form === 'roach' ? cx + rx * 0.5 : cx + rx * 0.85;
  const eyeY = cy - (shape.form === 'roach' ? ry * 0.3 : ry * 0.4);
  const eyeR = Math.max(1, Math.round(rx * 0.13));
  fillEllipse(canvas, eyeX, eyeY, eyeR, eyeR, kind === 'rat' ? pal.n : pal.p);
  if (eyeR > 1 && kind !== 'rat') canvas.set(eyeX - 1, eyeY - 1, pal.w);

  // Зубы ядовитой мыши: признак «не трогать».
  if (shape.teeth) {
    const tx = Math.round(cx + rx * 1.02);
    const ty = Math.round(cy - ry * 0.05);
    fillRect(canvas, tx, ty, 1, 2, pal.w);
    fillRect(canvas, tx - 1, ty, 1, 2, pal.w);
  }

  if (stunned) {
    for (let i = 0; i < 3; i++) {
      fillRect(canvas, Math.round(cx - rx * 0.4 + i * rx * 0.4), Math.round(cy - ry * 1.8 - (i % 2)), 1, 1, pal.w);
    }
  }

  if (shape.badge) drawBadge(canvas, cx, cy, rx, ry, shape.badge, pal);
}

/** Знак поверх врага: череп, молния или свечение. */
function drawBadge(canvas, cx, cy, rx, ry, badge, pal) {
  const bx = Math.round(cx - rx * 0.1);
  const by = Math.round(cy - ry * 0.05);
  const size = Math.max(2, Math.round(rx * 0.32));

  if (badge === 'skull') {
    // Череп: круглый лоб, челюсть, два глаза. Размер — примерно четверть тела,
    // чтобы знак читался, но не закрывал силуэт.
    const r = Math.max(2, Math.round(size * 0.75));
    fillEllipse(canvas, bx, by - 1, r, r, pal.w);
    fillRect(canvas, bx - r + 1, by + Math.round(r * 0.4), Math.max(1, r * 2 - 1), Math.max(1, Math.round(r * 0.5)), pal.w);
    fillRect(canvas, bx - Math.round(r * 0.55), by - 2, 1, 2, pal.p);
    fillRect(canvas, bx + Math.round(r * 0.15), by - 2, 1, 2, pal.p);
  }

  if (badge === 'bolt') {
    // Молния с тёмным контуром: знак не должен сливаться с жёлтым телом
    // мыши-разгона, иначе в оттенках серого она пропадает.
    const r = Math.max(1, Math.round(size * 0.35));
    const bolt = [
      [bx + 1, by - size],
      [bx - 1, by - Math.round(size * 0.3)],
      [bx, by + Math.round(size * 0.2)],
    ];
    // Контур: та же молния, на один пиксель шире.
    thickLine(canvas, bolt[0][0] - 1, bolt[0][1], bolt[1][0] - 1, bolt[1][1], 3, pal.o);
    thickLine(canvas, bolt[1][0] - 1, bolt[1][1], bolt[2][0] - 1, bolt[2][1], 3, pal.o);
    thickLine(canvas, bolt[0][0] + 1, bolt[0][1], bolt[1][0] + 1, bolt[1][1], 3, pal.o);
    thickLine(canvas, bolt[1][0] + 1, bolt[1][1], bolt[2][0] + 1, bolt[2][1], 3, pal.o);
    thickLine(canvas, bolt[0][0], bolt[0][1], bolt[1][0], bolt[1][1], r, pal.x);
    thickLine(canvas, bolt[1][0], bolt[1][1], bolt[2][0], bolt[2][1], r, pal.x);
  }

  if (badge === 'glow') {
    const r = Math.max(1, Math.round(size * 0.45));
    fillEllipse(canvas, bx, by, r, r, pal.x);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      fillRect(
        canvas,
        Math.round(bx + Math.cos(a) * r * 1.9 - 0.5),
        Math.round(by + Math.sin(a) * r * 1.9 - 0.5),
        1,
        1,
        pal.x,
      );
    }
  }

  if (badge === 'shimmer') {
    // Золотая мышь: искры над спиной. Не значок-эмблема, а признак блеска —
    // так её видно и в оттенках серого, где золото и серый сближаются.
    for (let i = 0; i < 3; i++) {
      const sx = Math.round(cx - rx * 0.35 + i * rx * 0.32);
      const sy = Math.round(cy - ry * (1.2 + (i % 2) * 0.3));
      canvas.set(sx, sy, pal.x);
      canvas.set(sx - 1, sy, pal.x);
      canvas.set(sx + 1, sy, pal.x);
      canvas.set(sx, sy - 1, pal.x);
      canvas.set(sx, sy + 1, pal.x);
    }
  }
}

/* ───────────────────────────── ПРЕДМЕТЫ ───────────────────────────── */

/**
 * Предметы: габариты в логических пикселях и форма силуэта.
 *
 * Размер увеличен до 24 px по решению пользователя: на сетке 270×480 предмет
 * занимает 12×12 пикселей и читается. Зона нажатия остаётся прежней — 30 px.
 */
export const ITEM_SHAPE = {
  fish: { w: 26, h: 17, form: 'fish' },
  milk: { w: 18, h: 25, form: 'bottle' },
  catnip: { w: 22, h: 21, form: 'sprig' },
  vitamin: { w: 18, h: 18, form: 'pill' },
  cheese: { w: 22, h: 21, form: 'wedge' },
  driedFish: { w: 26, h: 13, form: 'dried' },
  valerian: { w: 18, h: 25, form: 'bottle' },
  sausage: { w: 26, h: 16, form: 'sausage' },
  sourCream: { w: 21, h: 18, form: 'tub' },
};

/**
 * Рисует скрытый предмет: силуэт в цветах комнаты, без контура.
 *
 * Предмет намеренно без контура — иначе он перестаёт быть находкой.
 *
 * @param {import('./canvas.mjs').PixelCanvas} canvas холст
 * @param {number} cx центр по X
 * @param {number} cy центр по Y
 * @param {string} kind вид предмета
 * @param {number} S логических пикселей на пиксель сетки
 * @param {Record<string, number[]>} room цвета комнаты
 */
export function drawItemSprite(canvas, cx, cy, kind, S, room) {
  const shape = ITEM_SHAPE[kind];
  const w = Math.max(2, px(shape.w, S));
  const h = Math.max(2, px(shape.h, S));
  const light = room.itemLight;
  const mid = room.itemMid;
  const dark = room.itemDark;

  if (shape.form === 'fish') {
    // Рыбка: овальное тело, сплошной хвост-треугольник, спинной плавник, глаз.
    // На сетке 270×480 это 13×8 пикселей, поэтому хвост и плавник вынесены
    // за силуэт тела, а детали внутри тела сведены к минимуму.
    const bodyRx = Math.round(w * 0.28);
    const bodyRy = Math.round(h * 0.32);
    const bodyX = cx + w * 0.1;
    // Хвост: сплошной треугольник, шире у основания и острее у края.
    for (let i = 0; i < 3; i++) {
      const tx = Math.round(bodyX - bodyRx - 1 - i);
      const half = 2 - i;
      for (let j = -half; j <= half; j++) canvas.set(tx, Math.round(cy) + j, dark);
    }
    // Спинной плавник.
    fillRect(canvas, Math.round(bodyX - 2), Math.round(cy - bodyRy - 2), 4, 2, dark);
    // Тело и светлое брюшко.
    fillEllipse(canvas, bodyX, cy, bodyRx, bodyRy, mid);
    fillEllipse(canvas, bodyX, cy + Math.round(bodyRy * 0.45), Math.round(bodyRx * 0.6), Math.round(bodyRy * 0.45), light);
    // Глаз.
    canvas.set(Math.round(bodyX + bodyRx * 0.55), Math.round(cy - Math.round(bodyRy * 0.3)), dark);
  }

  if (shape.form === 'dried') {
    // Сушёная рыбка: плоский хребет с хвостом — отличается от свежей рыбы
    // вытянутым силуэтом без толстого тела.
    const bodyRx = Math.round(w * 0.28);
    const bodyRy = Math.max(1, Math.round(h * 0.22));
    const bodyX = cx + w * 0.1;
    for (let i = 0; i < 2; i++) {
      const tx = Math.round(bodyX - bodyRx - 1 - i);
      const half = 1 - i;
      for (let j = -half; j <= half; j++) canvas.set(tx, Math.round(cy) + j, dark);
    }
    fillEllipse(canvas, bodyX, cy, bodyRx, bodyRy, mid);
    fillRect(canvas, Math.round(bodyX - bodyRx + 1), Math.round(cy - bodyRy), 3, 1, light);
  }

  if (shape.form === 'bottle') {
    // Бутылка: горло, корпус, этикетка.
    const bw = Math.max(2, Math.round(w * 0.52));
    fillRect(canvas, Math.round(cx - bw / 2), Math.round(cy - h * 0.1), bw, Math.round(h * 0.58), mid);
    fillRect(canvas, Math.round(cx - Math.max(1, bw * 0.3)), Math.round(cy - h * 0.46), Math.max(1, Math.round(bw * 0.6)), Math.round(h * 0.36), light);
    fillRect(canvas, Math.round(cx - bw / 2), Math.round(cy + h * 0.16), bw, Math.max(1, Math.round(h * 0.1)), dark);
  }

  if (shape.form === 'sprig') {
    // Кошачья мята: три листа и стебель.
    fillRect(canvas, Math.round(cx - 1), Math.round(cy - h * 0.36), 2, Math.round(h * 0.7), dark);
    fillEllipse(canvas, cx - w * 0.26, cy - h * 0.2, Math.max(1, Math.round(w * 0.2)), Math.max(1, Math.round(h * 0.15)), mid);
    fillEllipse(canvas, cx + w * 0.26, cy - h * 0.2, Math.max(1, Math.round(w * 0.2)), Math.max(1, Math.round(h * 0.15)), mid);
    fillEllipse(canvas, cx, cy + h * 0.16, Math.max(1, Math.round(w * 0.18)), Math.max(1, Math.round(h * 0.14)), light);
  }

  if (shape.form === 'pill') {
    const r = Math.max(1, Math.round(w * 0.36));
    fillEllipse(canvas, cx, cy, r, r, light);
    fillRect(canvas, Math.round(cx - r), Math.round(cy - 1), Math.round(r * 2), 2, mid);
  }

  if (shape.form === 'wedge') {
    // Сыр: треугольный кусок с дырочками.
    for (let i = 0; i < h; i++) {
      const width = Math.round(w * 0.82 * (1 - i / h));
      fillRect(canvas, Math.round(cx - w * 0.4), Math.round(cy - h * 0.42 + i), Math.max(1, width), 1, mid);
    }
    fillRect(canvas, Math.round(cx + w * 0.12), Math.round(cy - h * 0.1), 1, 1, dark);
    fillRect(canvas, Math.round(cx - w * 0.14), Math.round(cy + h * 0.08), 1, 1, dark);
  }

  if (shape.form === 'sausage') {
    fillEllipse(canvas, cx, cy, Math.round(w * 0.4), Math.round(h * 0.36), mid);
    fillRect(canvas, Math.round(cx - w * 0.4), Math.round(cy - h * 0.36), Math.max(1, Math.round(w * 0.12)), Math.round(h * 0.72), dark);
    fillRect(canvas, Math.round(cx - w * 0.12), Math.round(cy - h * 0.36), Math.max(1, Math.round(w * 0.06)), Math.round(h * 0.72), dark);
  }

  if (shape.form === 'tub') {
    // Сметана: ведро с крышкой.
    fillRect(canvas, Math.round(cx - w * 0.36), Math.round(cy - h * 0.12), Math.round(w * 0.72), Math.round(h * 0.42), mid);
    fillRect(canvas, Math.round(cx - w * 0.44), Math.round(cy - h * 0.42), Math.round(w * 0.88), Math.round(h * 0.3), light);
    fillRect(canvas, Math.round(cx - w * 0.36), Math.round(cy + h * 0.16), Math.round(w * 0.72), Math.max(1, Math.round(h * 0.08)), dark);
  }
}

/**
 * Рисует блик на скрытом предмете.
 *
 * Блик маленький и смещён от центра: он подсказывает, где предмет, но не
 * закрывает его силуэт. В игре блик проскакивает каждые 3 с и живёт 0,3 с.
 *
 * @param {import('./canvas.mjs').PixelCanvas} canvas холст
 * @param {number} cx центр по X
 * @param {number} cy центр по Y
 * @param {number} S логических пикселей на пиксель сетки
 * @param {number[]} color цвет блика
 */
export function drawGlint(canvas, cx, cy, S, color) {
  const r = Math.max(1, px(2, S));
  const ox = cx + px(5, S);
  const oy = cy - px(5, S);
  fillRect(canvas, Math.round(ox - r), Math.round(oy), r * 2 + 1, 1, color);
  fillRect(canvas, Math.round(ox), Math.round(oy - r), 1, r * 2 + 1, color);
  canvas.set(ox, oy, color);
}

/* ───────────────────────────── ОБМАНКИ ───────────────────────────── */

/**
 * Рисует обманку: пятно, крошку или тень — в цветах пола.
 *
 * @param {import('./canvas.mjs').PixelCanvas} canvas холст
 * @param {number} cx центр по X
 * @param {number} cy центр по Y
 * @param {number} variant номер вида обманки
 * @param {number} S логических пикселей на пиксель сетки
 * @param {Record<string, number[]>} room цвета комнаты
 */
export function drawDecoySprite(canvas, cx, cy, variant, S, room) {
  const r = Math.max(1, px(7, S));
  const kind = variant % 3;

  if (kind === 0) {
    // Пятно на плитке: неровный круг.
    fillEllipse(canvas, cx, cy, r, Math.round(r * 0.65), room.decoy);
    fillEllipse(canvas, cx + 1, cy - 1, Math.round(r * 0.55), Math.round(r * 0.35), room.decoyDark);
  }

  if (kind === 1) {
    // Крошки: россыпь точек.
    for (let i = 0; i < 5; i++) {
      const a = (i * 2.4) % (Math.PI * 2);
      fillRect(
        canvas,
        Math.round(cx + Math.cos(a) * r * 0.7),
        Math.round(cy + Math.sin(a) * r * 0.45),
        1,
        1,
        room.decoyDark,
      );
    }
    fillRect(canvas, Math.round(cx), Math.round(cy), 1, 1, room.decoy);
  }

  if (kind === 2) {
    // Тень у мебели: вытянутое пятно.
    fillEllipse(canvas, cx, cy, Math.round(r * 1.4), Math.round(r * 0.5), room.decoy);
    fillEllipse(canvas, cx - 1, cy - 1, Math.round(r * 0.9), Math.round(r * 0.28), room.decoyDark);
  }
}
