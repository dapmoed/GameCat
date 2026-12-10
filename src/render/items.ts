/**
 * Вещи на мебели и спрайты для галереи исходного арта.
 *
 * Предмет приходит готовой картинкой из пакета редизайна `art/redesign/` в
 * локальных координатах, центр в (0, 0). У каждого предмета есть вариант под
 * свою комнату: он подкрашен в цвета пола, поэтому предмет теряется среди
 * обманок и выдаёт себя формой, а не цветом.
 *
 * Раз в `SCREEN.itemGlintEvery` секунд на предмете проскакивает слабый блик:
 * маленький светлый крестик `sprites/extras/item-glint.png`. Блик длится
 * `SCREEN.itemGlintDuration` секунд и начинается в моменты `SCREEN.itemGlintEvery`,
 * `2 × SCREEN.itemGlintEvery` и так далее.
 */
import type { DrawCtx } from './draw';
import type { ItemKind, ItemSprite } from '../config/items';
import type { RoomId } from '../config/rooms';
import { SCREEN } from '../config/screen';
import { EXTRAS, furnitureItemPath, itemPath } from '../redesign/manifest';
import { getTexture } from '../redesign/textures';
import { drawTexture } from '../redesign/draw';
import { GRID_SCALE } from './pixels';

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
  const texture = getTexture(itemPath(kind, room));
  if (texture) drawTexture(ctx, texture, 0, 0);

  if (hasGlint(t)) {
    const glint = getTexture(EXTRAS.glint);
    if (!glint) return;
    drawTexture(
      ctx,
      glint,
      GLINT_OFFSET.x * GRID_SCALE,
      GLINT_OFFSET.y * GRID_SCALE,
    );
  }
}

/** Рисует вещь на поверхности. Контур появляется только под мышью. */
export function drawFurnitureItem(
  ctx: DrawCtx,
  sprite: ItemSprite,
  x: number,
  y: number,
  highlighted: boolean,
): void {
  if (highlighted) {
    const outline = getTexture(furnitureItemPath(sprite, true));
    if (outline) drawTexture(ctx, outline, x, y);
  }
  const texture = getTexture(furnitureItemPath(sprite));
  if (texture) drawTexture(ctx, texture, x, y);
}
