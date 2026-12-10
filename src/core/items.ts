/** Находки комнаты: раскладка, подбор, награда и переход. */
import type { GameState, ItemState } from './state';
import type { FindDef, FindKind } from '../config/items';
import { FIND_SPOTS, ROOM_FINDS, findDef } from '../config/items';
import { SCREEN } from '../config/screen';
import { createRng } from './rng';
import { addBuff, xpGain } from './eating';
import { feedCat, healCat } from './cat';
import { updateAge } from './abilities';
import { offerUpgrades } from './upgrades';
import { shouldSpawnBoss, spawnBoss } from './boss';

export function clearWaveItems(state: GameState): void {
  state.items = [];
}

/**
 * Пятнадцать мест комнаты и пятнадцать разных вещей на них.
 *
 * Места зафиксированы, а набор вещей на местах меняется от партии к партии:
 * так поиск каждый раз выглядит по-своему, но внутри комнаты две одинаковые
 * вещи не встречаются никогда.
 */
export function spawnItemsForWave(state: GameState): void {
  clearWaveItems(state);
  state.roomFound = 0;
  state.roomOffer = [];
  state.roomUpgradeSelected = false;
  state.hintItemId = null;
  state.lastFindOrHintAt = state.time;
  const room = state.wave.room;
  const roomSeed = { kitchen: 1, pantry: 2, attic: 3 }[room];
  const rng = createRng(state.seed ^ Math.imul(roomSeed, 0x9e3779b9));
  const kinds = [...ROOM_FINDS[room]];
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  FIND_SPOTS[room].forEach((spot, index) => {
    const kind = kinds[index];
    state.items.push({ id: state.nextItemId++, kind, room, x: spot.x * 2, y: spot.y * 2 });
  });
}

/** Находка под точкой нажатия: самая близкая к ней. */
export function tapItem(state: GameState, x: number, y: number): ItemState | null {
  if (state.phase !== 'fight') return null;
  let best: ItemState | null = null;
  let bestDistance: number = SCREEN.itemHitRadius;
  for (const item of state.items) {
    const distance = Math.hypot(item.x - x, item.y - y);
    if (distance <= bestDistance) {
      best = item;
      bestDistance = distance;
    }
  }
  return best;
}

/** Подбор и завершение комнаты выполняются атомарно. */
export function applyItem(state: GameState, id: number): FindDef | null {
  if (state.phase !== 'fight' || state.cat.health <= 0) return null;
  const index = state.items.findIndex((entry) => entry.id === id);
  if (index < 0) return null;
  const item = state.items[index];
  const def = findDef(item.kind);
  if (!def) return null;
  feedCat(state, def.hunger);
  healCat(state, def.health);
  if (def.buff) addBuff(state, {
    kind: def.buff.kind, strength: def.buff.strength, until: state.time + def.buff.duration,
  });
  state.cat.xp += xpGain(state, 60);
  updateAge(state);
  state.items.splice(index, 1);
  state.stats.itemsUsed += 1;
  state.roomFound += 1;
  state.itemsByRoom[state.wave.room] += 1;
  if (shouldSpawnBoss(state)) spawnBoss(state);
  state.hintItemId = null;
  state.lastFindOrHintAt = state.time;
  if (state.roomFound === 15) {
    state.stats.wavesCleared += 1;
    state.phase = state.wave.room === 'attic' ? 'won' : 'upgrade';
    if (state.phase === 'upgrade') state.roomOffer = offerUpgrades(state).map((upgrade) => upgrade.id);
  }
  return def;
}

/** Вид находки по её идентификатору. */
export function findKindOf(state: GameState, id: number): FindKind | null {
  return state.items.find((entry) => entry.id === id)?.kind ?? null;
}
