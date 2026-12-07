/**
 * Скрытые предметы в ядре. Раздел дизайна 6.4.
 *
 * За волну появляется 1–2 предмета в случайное время и в случайном месте.
 * Они лежат до конца волны. Предмет рисуется в цветах комнаты, поэтому
 * находится только по блику — и по нажатию сразу даёт эффект, без броска кота.
 */
import type { GameState, ItemState } from './state';
import type { ItemKind } from '../config/items';
import { ITEMS } from '../config/items';
import { FURNITURE } from '../config/rooms';
import { SCREEN } from '../config/screen';
import { WAVES } from '../config/waves';
import { createRng, type RngState } from './rng';
import { addBuff } from './eating';
import { feedCat, healCat } from './cat';

/** Отступ от мебели, px: предмет не должен лежать на краю тумбы. */
const FURNITURE_MARGIN = 14;

/** Насколько далеко от центра кота предметы не появляются, px. */
const CENTRE_KEEP_OUT = 90;

/** Границы, внутри которых предмет может лежать, px. */
const PLACE_MARGIN = 24;

/** Сколько предметов появляется за волну, с учётом улучшения «Чутьё». */
export function itemsPerWave(state: GameState): number {
  const sense = state.upgrades.sense ?? 0;
  const max = WAVES.itemsPerWave.max + sense;
  const min = WAVES.itemsPerWave.min + sense;
  return min + (max - min);
}

/** Появление предметов волны: места и моменты времени выбирает генератор. */
export function spawnItemsForWave(state: GameState, wave: number): void {
  const room = state.wave.room;
  const count = itemsPerWave(state);
  const rng = createRng(itemSeed(state, wave));
  const waveLength = waveLengthSeconds(wave);

  for (let i = 0; i < count; i++) {
    const kind = pickItemKind(state, room, rng);
    if (!kind) continue;
    const place = findFreePlace(room, rng);
    if (!place) continue;
    const item: ItemState = {
      id: state.nextItemId,
      kind,
      room,
      x: place.x,
      y: place.y,
      appearsAt: state.time + rng.range(0, waveLength * 0.8),
      taken: false,
    };
    state.nextItemId += 1;
    state.items.push(item);
  }
}

/** Предмет под нажатием — или `null`, если промах. */
export function tapItem(state: GameState, x: number, y: number): ItemState | null {
  for (const item of state.items) {
    if (item.taken || item.appearsAt > state.time) continue;
    const distance = Math.hypot(item.x - x, item.y - y);
    if (distance <= SCREEN.itemHitRadius) return item;
  }
  return null;
}

/** Применяет эффект предмета и убирает его с пола. */
export function applyItem(state: GameState, item: ItemState): void {
  const def = ITEMS.find((entry) => entry.kind === item.kind);
  if (!def) return;

  feedCat(state, def.hunger);
  healCat(state, def.health);
  if (def.buff) {
    addBuff(state, {
      kind: def.buff.kind,
      strength: def.buff.strength,
      until: state.time + def.buff.duration,
    });
  }

  item.taken = true;
  const index = state.items.indexOf(item);
  if (index >= 0) state.items.splice(index, 1);
  state.stats.itemsUsed += 1;
}

/** Длина волны в секундах: столько времени, пока появляются враги. */
export function waveLengthSeconds(wave: number): number {
  return WAVES.enemyCount(wave) * WAVES.spawnInterval(wave);
}

/** Зерно для предметов волны: своё у каждой волны. */
function itemSeed(state: GameState, wave: number): RngState {
  return (state.seed + wave * 7919) >>> 0;
}

/** Вид предмета для комнаты: из её списка, без повторов. */
function pickItemKind(state: GameState, room: string, rng: ReturnType<typeof createRng>): ItemKind | null {
  const kinds = ITEMS.filter((item) => item.rooms.includes(room as never)).map((item) => item.kind);
  if (kinds.length === 0) return null;
  const used = state.items.filter((item) => item.room === room).map((item) => item.kind);
  const free = kinds.filter((kind) => !used.includes(kind));
  if (free.length === 0) return kinds[rng.int(0, kinds.length - 1)];
  return free[rng.int(0, free.length - 1)];
}

/** Ищет свободное место: не на мебели и не у самого кота. */
function findFreePlace(
  room: string,
  rng: ReturnType<typeof createRng>,
): { x: number; y: number } | null {
  const furniture = FURNITURE[room as keyof typeof FURNITURE];

  for (let attempt = 0; attempt < 40; attempt++) {
    const x = rng.range(PLACE_MARGIN, SCREEN.width - PLACE_MARGIN);
    const y = rng.range(PLACE_MARGIN + 60, SCREEN.height - PLACE_MARGIN);
    if (Math.hypot(x - SCREEN.catX, y - SCREEN.catY) < CENTRE_KEEP_OUT) continue;
    const onFurniture = furniture.some(
      (rect) =>
        x > rect.x - FURNITURE_MARGIN &&
        x < rect.x + rect.w + FURNITURE_MARGIN &&
        y > rect.y - FURNITURE_MARGIN &&
        y < rect.y + rect.h + FURNITURE_MARGIN,
    );
    if (onFurniture) continue;
    return { x, y };
  }
  return null;
}
