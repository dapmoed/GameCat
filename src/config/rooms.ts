import { SCREEN } from './screen';

/** Комнаты и их порядок. Раздел дизайна 6.5. */
export type RoomId = 'kitchen' | 'pantry' | 'attic';
export const ROOM_IDS: readonly RoomId[] = ['kitchen', 'pantry', 'attic'];

export const ROOM_NAMES: Record<RoomId, string> = {
  kitchen: 'Кухня',
  pantry: 'Кладовая',
  attic: 'Чердак',
};

/** Прямоугольник мебели в логических координатах стандартного экрана 540×960. */
export interface FurnitureRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Мебель комнат перекрывает врагов. Места для вещей сверху заданы отдельно.
 *
 * Числа — в логических координатах стандартного экрана 540×960; при другом
 * размере комнаты они масштабируются пропорционально.
 *
 * Прямоугольники сняты с фонов пакета редизайна: комната 270×480 умножается на
 * два, поэтому мебель по краям кадра занимает примерно пятую часть поля с
 * каждой стороны, а середина остаётся свободной для кота и врагов.
 *
 * Прямоугольники идут по краю настоящей мебели на картинке, а не по общей
 * рамке комнаты. От этого зависит вид: слой мебели рисуется поверх врагов по
 * этим прямоугольникам, и враг, который проходит за стулом или столом, должен
 * пройти позади них. Прямоугольник, захватывающий лишний пол, спрятал бы
 * врага на ровном месте.
 */
export const FURNITURE: Record<RoomId, readonly FurnitureRect[]> = {
  // Кухня: полки и тумба с раковиной сверху, холодильник и полки слева, плита,
  // шкаф и стол справа, табурет у стола.
  kitchen: [
    { x: -20, y: -20, w: 580, h: 240 },
    { x: -20, y: -20, w: 120, h: 1000 },
    { x: 405, y: 200, w: 155, h: 780 },
    { x: 362, y: 775, w: 68, h: 205 },
  ],
  // Кладовая: полки под верхним краем, ящики и бочка слева, полки справа,
  // стол с мешками в правом нижнем углу.
  pantry: [
    { x: -20, y: -20, w: 580, h: 220 },
    { x: -20, y: -20, w: 100, h: 1000 },
    { x: 420, y: 180, w: 140, h: 800 },
    { x: -20, y: 700, w: 160, h: 280 },
    { x: 350, y: 690, w: 210, h: 290 },
  ],
  // Чердак: сундук и письма сверху, полки и коробки слева, лампа и ткани
  // справа, стол с швейной машинкой и корзиной в правом нижнем углу.
  attic: [
    { x: -20, y: -20, w: 580, h: 160 },
    { x: -20, y: -20, w: 110, h: 1000 },
    { x: 420, y: 120, w: 140, h: 860 },
    { x: 300, y: 730, w: 260, h: 250 },
  ],
};

/** Узор пола комнаты: вид и шаг. */
export interface FloorPattern {
  /** Вид узора. */
  kind: 'checker' | 'plain' | 'boards';
  /** Шаг узора, px. */
  tile: number;
}

/** Узор пола по комнатам. Дизайн 6.5: кухня — плитка, кладовая — бетон, чердак — доски. */
export const FLOOR_PATTERN: Record<RoomId, FloorPattern> = {
  kitchen: { kind: 'checker', tile: 45 },
  pantry: { kind: 'plain', tile: 0 },
  attic: { kind: 'boards', tile: 46 },
};

/**
 * Кромка мебели: граница, за которой стоит мебель.
 *
 * Враг появляется на кромке и выползает на пол, поэтому кромка — это главное
 * место появления врагов в комнате.
 *
 * Ось кромки — `x`, когда мебель сверху или снизу: кромка идёт по x, а линия
 * кромки — это y. Ось `y` — когда мебель сбоку: кромка идёт по y, линия — x.
 * Сторона `-1` значит, что мебель лежит за линией, с меньшими координатами,
 * `+1` — с большими. Отрезок кромки — `from`…`to` вдоль своей оси.
 */
export interface FurnitureEdge {
  /** Ось кромки: `x` — кромка идёт по x, `y` — по y. */
  axis: 'x' | 'y';
  /** Линия кромки: для `x` — это y, для `y` — это x. */
  line: number;
  /** Сторона мебели: `-1` — с меньшими координатами, `+1` — с большими. */
  side: -1 | 1;
  /** Начало отрезка кромки. */
  from: number;
  /** Конец отрезка кромки. */
  to: number;
}

/** Шаг, с которым проверяют кромку, px. */
const EDGE_STEP = 4;

/** Минимальная длина куска кромки, px: короткие обрезки не годятся. */
const EDGE_MIN_LENGTH = 48;

/** Насколько от кромки проверяют, что там пол, px. */
const EDGE_PROBE = 3;

/** Выходы комнат: считаются один раз и запоминаются. */
const exitCache = new Map<RoomId, FurnitureEdge[]>();

/**
 * Выходы из-под мебели в комнате: куски кромки, за которыми стоит мебель.
 *
 * Кромка берётся из прямоугольников мебели: её нижний край (мебель сверху,
 * враг выходит вниз) и боковые края (мебель сбоку, враг выходит вбок).
 * Верхний край не берётся: выход из-под верхнего края означал бы, что враг
 * появляется поверх мебели.
 *
 * Кусок кромки годится, только если сразу за ним пол: если там снова мебель,
 * выхода нет.
 *
 * @param room комната
 */
export function roomExits(room: RoomId): FurnitureEdge[] {
  const cached = exitCache.get(room);
  if (cached) return cached;

  const furniture = FURNITURE[room];
  const edges: FurnitureEdge[] = [];

  for (const rect of furniture) {
    // Нижний край: мебель сверху, враг выходит вниз, на пол.
    addEdge(edges, furniture, {
      axis: 'x',
      line: rect.y + rect.h,
      side: -1,
      from: rect.x,
      to: rect.x + rect.w,
    });
    // Правый край: мебель слева, враг выходит вправо.
    addEdge(edges, furniture, {
      axis: 'y',
      line: rect.x + rect.w,
      side: -1,
      from: rect.y,
      to: rect.y + rect.h,
    });
    // Левый край: мебель справа, враг выходит влево.
    addEdge(edges, furniture, {
      axis: 'y',
      line: rect.x,
      side: 1,
      from: rect.y,
      to: rect.y + rect.h,
    });
  }

  exitCache.set(room, edges);
  return edges;
}

/**
 * Добавляет кусок кромки, если сразу за ним пол.
 *
 * @param edges список выходов комнаты
 * @param furniture прямоугольники мебели комнаты
 * @param edge кромка, которую проверяют
 */
function addEdge(
  edges: FurnitureEdge[],
  furniture: readonly FurnitureRect[],
  edge: FurnitureEdge,
): void {
  // Кромка за краем экрана не годится: за ней нечего видеть.
  const lineMax = edge.axis === 'x' ? SCREEN.height : SCREEN.width;
  if (edge.line < 0 || edge.line > lineMax) return;

  const segmentMax = edge.axis === 'x' ? SCREEN.width : SCREEN.height;
  const from = Math.max(edge.from, 0);
  const to = Math.min(edge.to, segmentMax);
  if (to - from < EDGE_MIN_LENGTH) return;

  let start: number | null = null;
  for (let t = from; t <= to; t += EDGE_STEP) {
    const free = isFreeFloor(furniture, edge, t);
    if (free && start === null) start = t;
    if (!free && start !== null) {
      pushSegment(edges, edge, start, Math.min(t, to));
      start = null;
    }
  }
  if (start !== null) pushSegment(edges, edge, start, to);
}

/**
 * Добавляет отрезок кромки, если он достаточно длинный.
 *
 * @param edges список выходов комнаты
 * @param edge кромка
 * @param from начало отрезка
 * @param to конец отрезка
 */
function pushSegment(edges: FurnitureEdge[], edge: FurnitureEdge, from: number, to: number): void {
  if (to - from < EDGE_MIN_LENGTH) return;
  edges.push({ ...edge, from, to });
}

/**
 * Пол ли сразу за кромкой в этой точке.
 *
 * @param furniture прямоугольники мебели комнаты
 * @param edge кромка
 * @param t точка на кромке
 */
function isFreeFloor(furniture: readonly FurnitureRect[], edge: FurnitureEdge, t: number): boolean {
  const probe =
    edge.axis === 'x'
      ? { x: t, y: edge.side < 0 ? edge.line + EDGE_PROBE : edge.line - EDGE_PROBE }
      : { x: edge.side < 0 ? edge.line + EDGE_PROBE : edge.line - EDGE_PROBE, y: t };
  if (probe.x < 0 || probe.x > SCREEN.width) return false;
  if (probe.y < 0 || probe.y > SCREEN.height) return false;
  return !furniture.some(
    (rect) =>
      probe.x >= rect.x &&
      probe.x <= rect.x + rect.w &&
      probe.y >= rect.y &&
      probe.y <= rect.y + rect.h,
  );
}
