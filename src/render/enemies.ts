/**
 * Враги: восемь видов и оглушение. Раздел дизайна 6.3.
 *
 * Враг приходит готовой картинкой из пакета редизайна `art/redesign/`: по виду
 * и состоянию выбирается файл. Направление не задаётся поворотом: все враги
 * нарисованы в одном ракурсе (вправо-вниз), а «влево» получается зеркалом.
 * Так картинка всегда лежит на пиксельной сетке.
 */
import type { DrawCtx } from './draw';
import type { EnemyKind } from '../config/enemies';
import { ENEMIES, ENEMY_KINDS } from '../config/enemies';
import type { EnemyDir } from '../art/sprites';
import { enemyFramePath } from '../redesign/manifest';
import { getTexture } from '../redesign/textures';
import { drawTexture } from '../redesign/draw';

export type { EnemyDir };

/**
 * Полуразмер области, которую занимает силуэт врага, px.
 *
 * Число берётся из конфига врагов: там же, откуда ядро берёт размер, чтобы
 * обрезка вылезающего врага считалась по той же величине. Хвост мыши длинный,
 * поэтому у мышей рамка заметно шире, чем у тараканов.
 */
export const ENEMY_BOX: Record<EnemyKind, number> = Object.fromEntries(
  ENEMY_KINDS.map((kind) => [kind, ENEMIES[kind].spriteHalf]),
) as Record<EnemyKind, number>;

/**
 * Рисует врага в локальных координатах с центром тела в (0, 0).
 *
 * @param ctx холст
 * @param kind вид врага
 * @param t время: по нему идёт шаг; в новом арте у врага один кадр на
 *   состояние, поэтому на картинку оно не влияет
 * @param opts `stunned` — враг лежит на спине, `dir` — направление движения
 */
export function drawEnemy(
  ctx: DrawCtx,
  kind: EnemyKind,
  t: number,
  opts?: { stunned?: boolean; dir?: EnemyDir },
): void {
  void t;
  const state = opts?.stunned === true ? 'stunned' : 'active';
  const texture = getTexture(enemyFramePath(kind, state));
  if (!texture) return;
  drawTexture(ctx, texture, 0, 0, { flip: opts?.dir === 'left' });
}
