/**
 * Комнаты и обманки: фон комнаты и детали пола. Раздел дизайна 6.4, 6.5.
 *
 * Комната рисуется сверху: пол во весь экран, обстановка — по краям, у самой
 * кромки. Середина остаётся свободной: там сидит кот, по полу ползут враги и
 * лежат скрытые предметы.
 *
 * Обманки лежат рядом со скрытыми предметами и нарисованы цветами пола,
 * поэтому настоящий предмет среди них теряется. У каждой комнаты свои три
 * вида обманок (дизайн 6.4): кухня — пятна на плитке, крошки, тени;
 * кладовая — трещины, камешки, пыль; чердак — сучки, пятна, пыль.
 *
 * Фон комнаты собирается один раз в буфер и дальше выводится отрезками:
 * обходить 130 тысяч пикселей каждый кадр незачем. Узор пола не дрожит: числа
 * берутся из детерминированного шума, поэтому рисунок от кадра к кадру
 * одинаковый.
 *
 * Прозрачность вызывающего кода модуль не меняет на входе и восстанавливает
 * на выходе: его альфы — это альфа вызывающего кода, умноженная на множитель
 * модуля. Поэтому полупрозрачная комната остаётся полупрозрачной.
 */
import type { DrawCtx } from './draw';
import type { RoomId } from '../config/rooms';
import { roomSprite } from '../art/rooms';
import { NOISE_SCOPES, roomNoise } from '../art/rooms';
import { decoySpriteAnchored } from '../art/sprites';
import { drawRuns, drawSpriteAnchored, spriteRuns } from './pixels';
import type { Run } from './pixels';
import { GRID_SCALE } from './pixels';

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

/** Готовый фон комнаты: отрезки для быстрого вывода. */
const ROOM_CACHE = new Map<string, Run[]>();

/**
 * Отрезки фона комнаты нужного размера.
 *
 * @param room комната
 * @param width ширина комнаты, логические px
 * @param height высота комнаты, логические px
 */
function roomRuns(room: RoomId, width: number, height: number): Run[] {
  const key = `${room}:${width}:${height}`;
  const cached = ROOM_CACHE.get(key);
  if (cached) return cached;

  const gw = Math.max(1, Math.round(width / GRID_SCALE));
  const gh = Math.max(1, Math.round(height / GRID_SCALE));
  const runs = spriteRuns(roomSprite(room, gw, gh));
  ROOM_CACHE.set(key, runs);
  return runs;
}

/**
 * Рисует комнату от (0, 0) до (w, h): пол с узором и обстановку по краям.
 *
 * Прозрачность вызывающего кода не теряется: на входе она запоминается, все
 * альфы модуля считаются от неё, на выходе она восстанавливается.
 */
export function drawRoom(ctx: DrawCtx, room: RoomId, w: number, h: number): void {
  const base = ctx.globalAlpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  drawRuns(ctx, roomRuns(room, w, h), 0, 0, GRID_SCALE);

  ctx.globalAlpha = base;
}

/**
 * Рисует обманку с центром в (0, 0): пятно, крошки или тень в цветах пола.
 *
 * @param ctx холст
 * @param room комната
 * @param variant вид обманки: 0, 1 или 2
 */
export function drawDecoy(ctx: DrawCtx, room: RoomId, variant: number): void {
  const base = ctx.globalAlpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const safe = Number.isFinite(variant) ? Math.max(0, Math.floor(variant)) : 0;
  const built = decoySpriteAnchored(safe, room);
  drawSpriteAnchored(ctx, built.sprite, built.anchor, 0, 0);

  ctx.globalAlpha = base;
}
