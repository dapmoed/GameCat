/**
 * Точки появления врагов: из-под мебели. Раздел дизайна 6.5.
 *
 * Враг появляется на кромке мебели и выползает на пол: сперва видна только та
 * часть, что уже вышла из-за края. Так враг выходит снизу, из тени мебели, а
 * не появляется сверху, на полке.
 *
 * Место выбирается так же, как раньше выбиралась точка края экрана: случайно
 * и далеко от кота, чтобы волна не стала тяжелее.
 */
import type { Rng } from './rng';
import type { FurnitureEdge, RoomId } from '../config/rooms';
import { roomExits } from '../config/rooms';
import type { EnemyKind } from '../config/enemies';
import { ENEMIES } from '../config/enemies';
import { SCREEN } from '../config/screen';

/** Насколько глубоко враг заходит за кромку, px: за мебелью его не видно. */
const HIDE_DEPTH = 6;

/**
 * Запас от кромки, когда враг ползёт вдоль мебели, px.
 *
 * Рельс должен быть дальше силуэта врага: иначе враг всё время
 * пересекает кромку, и слой мебели закрывает ему часть тела.
 */
const RAIL_CLEARANCE = 12;

/** Прямоугольник в логических координатах. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Минимальное расстояние от кота до места появления, px. */
const MIN_DISTANCE = 300;

/** Место появления врага. */
export interface SpawnPlace {
  /** Точка появления. */
  x: number;
  y: number;
  /** Кромка мебели, из-под которой враг выходит. */
  edge: FurnitureEdge;
  /** Точка вдоль мебели, до которой враг доползёт, прежде чем идти к коту. */
  rail: { x: number; y: number };
}

/**
 * Место появления врага.
 *
 * @param rng генератор партии
 * @param room комната волны
 * @param kind вид врага: от него зависит, насколько далеко от кромки враг
 *   ползёт вдоль мебели
 */
export function randomSpawnPlace(rng: Rng, room: RoomId, kind: EnemyKind): SpawnPlace | null {
  const exits = roomExits(room);
  if (exits.length === 0) return null;

  // Кусок кромки годится, только если враг появится далеко от кота.
  const spots: { edge: FurnitureEdge; from: number; to: number }[] = [];
  let total = 0;
  for (const edge of exits) {
    for (const segment of farSegments(edge)) {
      spots.push({ edge, ...segment });
      total += segment.to - segment.from;
    }
  }
  if (spots.length === 0 || total <= 0) return null;

  // Точка выбирается по длине кромки: враги появляются по всему периметру, а
  // не горсткой у одной полки. Так их путь к коту не совпадает по времени.
  let pick = rng.range(0, total);
  let spot = spots[spots.length - 1];
  for (const candidate of spots) {
    const length = candidate.to - candidate.from;
    if (pick < length) {
      spot = candidate;
      break;
    }
    pick -= length;
  }
  const t = spot.from + pick;
  const point = pointOnEdge(spot.edge, t);
  // Враг стартует чуть за кромкой: из-за мебели его ещё не видно.
  const out = outwardDirection(spot.edge);
  return {
    x: point.x - out.x * HIDE_DEPTH,
    y: point.y - out.y * HIDE_DEPTH,
    edge: spot.edge,
    rail: railPoint(spot.edge, t, rng, kind),
  };
}

/**
 * Точка вдоль мебели, до которой ползёт враг.
 *
 * Вылезший из-под шкафа враг бежит вдоль мебели в сторону, куда его потянуло,
 * и уже оттуда идёт к коту. Так путь врага остаётся длинным, как был, когда
 * враги появлялись у края экрана, и враги не сбегаются у кота толпой.
 *
 * Рельс лежит дальше силуэта врага: иначе враг всё время пересекает линию
 * кромки, и слой мебели закрывает ему часть тела.
 *
 * @param edge кромка мебели
 * @param t место выхода на кромке
 * @param rng генератор партии
 * @param kind вид врага
 */
function railPoint(
  edge: FurnitureEdge,
  t: number,
  rng: Rng,
  kind: EnemyKind,
): { x: number; y: number } {
  void t;
  void rng;
  const out = outwardDirection(edge);
  const offset = ENEMIES[kind].spriteHalf + RAIL_CLEARANCE;
  if (edge.axis === 'x') {
    const x = Math.min(Math.max(SCREEN.catX, edge.from), edge.to);
    return { x, y: edge.line + out.y * offset };
  }
  const y = Math.min(Math.max(SCREEN.catY, edge.from), edge.to);
  return { x: edge.line + out.x * offset, y };
}

/**
 * Куски кромки, на которых враг может появиться: не ближе к коту, чем на
 * `MIN_DISTANCE`.
 *
 * @param edge кромка мебели
 */
function farSegments(edge: FurnitureEdge): { from: number; to: number }[] {
  const along = edge.axis === 'x' ? SCREEN.catX : SCREEN.catY;
  const across = edge.axis === 'x' ? SCREEN.catY : SCREEN.catX;
  const acrossDistance = Math.abs(edge.line - across);
  if (acrossDistance >= MIN_DISTANCE) return [{ from: edge.from, to: edge.to }];

  // Кот стоит рядом с кромкой: оставляем только те её куски, что дальше
  // него на MIN_DISTANCE.
  const gap = Math.sqrt(MIN_DISTANCE * MIN_DISTANCE - acrossDistance * acrossDistance);
  const segments: { from: number; to: number }[] = [];
  if (edge.from <= along - gap) {
    segments.push({ from: edge.from, to: Math.min(edge.to, along - gap) });
  }
  if (edge.to >= along + gap) {
    segments.push({ from: Math.max(edge.from, along + gap), to: edge.to });
  }
  return segments;
}

/**
 * Точка на кромке мебели.
 *
 * @param edge кромка мебели
 * @param t точка вдоль кромки
 */
function pointOnEdge(edge: FurnitureEdge, t: number): { x: number; y: number } {
  return edge.axis === 'x' ? { x: t, y: edge.line } : { x: edge.line, y: t };
}

/**
 * Направление, в котором враг выходит из-под мебели: от кромки на пол.
 *
 * @param edge кромка мебели
 */
export function outwardDirection(edge: FurnitureEdge): { x: number; y: number } {
  if (edge.axis === 'x') return { x: 0, y: edge.side < 0 ? 1 : -1 };
  return { x: edge.side < 0 ? 1 : -1, y: 0 };
}

/**
 * Враг ещё не выбрался из-за кромки.
 *
 * @param value координата врага вдоль оси кромки
 * @param edge кромка мебели
 */
export function behindEdge(value: number, edge: FurnitureEdge): boolean {
  return edge.side < 0 ? value < edge.line : value > edge.line;
}

/**
 * Выбрался ли враг из-за кромки целиком.
 *
 * Считается по силуэту, а не по центру: враг выходит из тени мебели, пока
 * от кромки не отойдёт весь его силуэт. Иначе край силуэта остаётся под
 * мебелью, и слой мебели закрывает врага наполовину.
 *
 * @param value координата врага вдоль оси кромки
 * @param edge кромка мебели
 * @param half полуразмер силуэта врага, px
 */
export function clearedEdge(value: number, edge: FurnitureEdge, half: number): boolean {
  return edge.side < 0 ? value - half >= edge.line : value + half <= edge.line;
}
