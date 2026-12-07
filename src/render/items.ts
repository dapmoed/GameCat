/**
 * Скрытые предметы: девять видов из таблицы дизайна 6.4.
 *
 * Предмет рисуется пиксельным спрайтом из `src/art/sprites.ts` в локальных
 * координатах, центр в (0, 0), цветами той комнаты, где он лежит. Контура
 * нет: предмет должен теряться среди обманок, которые рисуются теми же
 * цветами пола, и выдавать себя только формой и плотностью заливки.
 *
 * Раз в `SCREEN.itemGlintEvery` секунд на предмете проскакивает слабый блик:
 * маленький светлый крестик `PALETTE.items.glint`. Блик длится
 * `SCREEN.itemGlintDuration` секунд и начинается в моменты `SCREEN.itemGlintEvery`,
 * `2 × SCREEN.itemGlintEvery` и так далее.
 *
 * Прозрачность вызывающего кода модуль не меняет на входе и восстанавливает
 * на выходе: его альфы — это альфа вызывающего кода, умноженная на множитель
 * модуля.
 */
import type { DrawCtx } from './draw';
import type { ItemKind } from '../config/items';
import type { RoomId } from '../config/rooms';
import { SCREEN } from '../config/screen';
import { glintSpriteAnchored, itemSpriteAnchored } from '../art/sprites';
import { drawSpriteAnchored } from './pixels';

/** Полуразмер области, в которую помещается любой предмет, px. */
export const ITEM_BOX = 20;

/** Смещение блика относительно центра предмета, пиксели сетки. */
const GLINT_OFFSET = { x: -1, y: -2 };

/**
 * Проскакивает ли блик в этот момент.
 *
 * @param t время партии
 */
function hasGlint(t: number): boolean {
  if (!Number.isFinite(t)) return false;
  if (t < SCREEN.itemGlintEvery) return false;
  const everyMs = Math.round(SCREEN.itemGlintEvery * 1000);
  const durationMs = Math.round(SCREEN.itemGlintDuration * 1000);
  const ms = Math.round(t * 1000);
  const phase = ((ms % everyMs) + everyMs) % everyMs;
  return phase <= durationMs;
}

/**
 * Рисует скрытый предмет с центром в (0, 0) цветами комнаты `room`.
 *
 * @param ctx холст
 * @param kind вид предмета
 * @param room комната, где лежит предмет
 * @param t время: по нему мигает блик
 */
export function drawItem(ctx: DrawCtx, kind: ItemKind, room: RoomId, t: number): void {
  const base = ctx.globalAlpha;
  const built = itemSpriteAnchored(kind, room);
  drawSpriteAnchored(ctx, built.sprite, built.anchor, 0, 0);

  if (hasGlint(t)) {
    const glint = glintSpriteAnchored();
    drawSpriteAnchored(
      ctx,
      glint.sprite,
      glint.anchor,
      GLINT_OFFSET.x * 2,
      GLINT_OFFSET.y * 2,
    );
  }

  ctx.globalAlpha = base;
}
