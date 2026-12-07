/**
 * Спрайты врагов: восемь видов, четыре направления, оглушение. Раздел дизайна 6.3.
 *
 * Враг рисуется пиксельным спрайтом из `src/art/sprites.ts`. Направление не
 * задаётся поворотом: у врага есть четыре нарисованных направления, а левое
 * получается зеркалом правого. Так спрайт всегда лежит на пиксельной сетке.
 */
import type { DrawCtx } from './draw';
import type { EnemyKind } from '../config/enemies';
import { enemySpriteAnchored } from '../art/sprites';
import type { EnemyDir } from '../art/sprites';
import { drawSpriteAnchored } from './pixels';

export type { EnemyDir };

/**
 * Полуразмер области, которую занимает спрайт врага, px.
 *
 * Число — крайняя точка спрайта плюс запас в 1–2 px на контур. Хвост мыши
 * длинный, поэтому у мышей рамка заметно шире, чем у тараканов.
 */
export const ENEMY_BOX: Record<EnemyKind, number> = {
  mouse: 30,
  cockroach: 28,
  poisonMouse: 30,
  poisonCockroach: 28,
  boostMouse: 30,
  fullCockroach: 28,
  goldMouse: 30,
  rat: 58,
};

/** Сколько раз в секунду смена кадра шага. */
const STEP_RATE = 4;

/**
 * Рисует врага в локальных координатах с центром тела в (0, 0).
 *
 * @param ctx холст
 * @param kind вид врага
 * @param t время: по нему идёт шаг
 * @param opts `stunned` — враг лежит на спине, `dir` — направление движения
 */
export function drawEnemy(
  ctx: DrawCtx,
  kind: EnemyKind,
  t: number,
  opts?: { stunned?: boolean; dir?: EnemyDir },
): void {
  const base = ctx.globalAlpha;
  const frame = Math.floor(Math.max(0, t) * STEP_RATE) % 2;
  const built = enemySpriteAnchored(kind, opts?.dir ?? 'right', frame, opts?.stunned === true);
  drawSpriteAnchored(ctx, built.sprite, built.anchor, 0, 0);
  ctx.globalAlpha = base;
}
