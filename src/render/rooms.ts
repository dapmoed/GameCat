/**
 * Комнаты и обманки: фон комнаты и детали пола. Раздел дизайна 6.4, 6.5.
 *
 * Комната приходит готовой картинкой из пакета редизайна `art/redesign/`:
 * цельный PNG 270×480, в котором и пол, и мебель, и декор. Он выводится на
 * весь экран ровно в два раза больше — получается то же логическое поле
 * 540×960, без сглаживания и полупрозрачных краёв.
 *
 * Обманки лежат рядом со скрытыми предметами и нарисованы цветами пола,
 * поэтому настоящий предмет среди них теряется. У каждой комнаты свои три
 * вида обманок (дизайн 6.4): кухня — пятна на плитке, крошки, тени;
 * кладовая — трещины, камешки, пыль; чердак — сучки, пятна, пыль.
 */
import type { DrawCtx } from './draw';
import type { RoomId } from '../config/rooms';
import { FURNITURE } from '../config/rooms';
import { NOISE_SCOPES, roomNoise } from '../art/rooms';
import { decoyCount, decoyPath, roomPath } from '../redesign/manifest';
import { getTexture } from '../redesign/textures';
import { drawTexture, drawTextureRect } from '../redesign/draw';

/** Полуразмер области, в которую помещается любая обманка, px. */
export const DECOY_BOX = 20;

/** Сколько видов обманок в комнате. Дизайн 6.4. */
export const DECOY_VARIANTS: Record<RoomId, number> = {
  kitchen: 3,
  pantry: 3,
  attic: 3,
};

/** Пространства шума и сам шум: живут в арт-модуле, здесь — для удобства. */
export { NOISE_SCOPES, roomNoise };
export type { NoiseScope } from '../art/rooms';

/**
 * Рисует комнату от (0, 0) до (w, h): фон целиком.
 *
 * Размер считается целым кратным картинки, поэтому пиксели сетки не
 * разъезжаются: комната 270×480 выходит на поле 540×960 ровно вдвое.
 */
export function drawRoom(ctx: DrawCtx, room: RoomId, w: number, h: number): void {
  const texture = getTexture(roomPath(room));
  if (!texture) return;

  const scale = Math.max(1, Math.round(Math.min(w / texture.width, h / texture.height)));
  drawTextureRect(
    ctx,
    texture,
    0,
    0,
    texture.width * scale,
    texture.height * scale,
  );
}

/**
 * Рисует мебель по периметру поверх врагов.
 *
 * Это та же комната, но обрезанная по прямоугольникам мебели из конфигурации.
 * Слой рисуется поверх врагов, поэтому враг, который выходит из-под мебели,
 * остаётся за ней.
 *
 * Раньше для этого был отдельный файл слоя, у которого граница шла по
 * разнице с пустой комнатой. Такая граница рваная, и враг выглядел обрезанным
 * наполовину. Теперь граница слоя совпадает с краем мебели, и враг выходит
 * из-под шкафа ровно по его краю.
 *
 * @param ctx холст
 * @param room комната
 * @param w ширина поля
 * @param h высота поля
 */
export function drawFurnitureBand(ctx: DrawCtx, room: RoomId, w: number, h: number): void {
  const texture = getTexture(roomPath(room));
  if (!texture) return;

  const scale = Math.max(1, Math.round(Math.min(w / texture.width, h / texture.height)));
  ctx.save();
  ctx.beginPath();
  for (const rect of FURNITURE[room]) ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();
  drawTextureRect(ctx, texture, 0, 0, texture.width * scale, texture.height * scale);
  ctx.restore();
}

/**
 * Рисует обманку с центром в (0, 0): пятно, крошки или тень в цветах пола.
 *
 * @param ctx холст
 * @param room комната
 * @param variant вид обманки: 0, 1 или 2
 */
export function drawDecoy(ctx: DrawCtx, room: RoomId, variant: number): void {
  const count = decoyCount(room);
  if (count === 0) return;
  // Номер вида за пределами списка не ломает рисунок: берётся ближайший.
  const raw = Number.isFinite(variant) ? Math.floor(variant) : 0;
  const safe = Math.min(Math.max(raw, 0), count - 1);
  const texture = getTexture(decoyPath(room, safe));
  if (!texture) return;
  drawTexture(ctx, texture, 0, 0);
}
