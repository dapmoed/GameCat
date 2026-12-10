/** Вещи на мебели и их содержимое. Раздел дизайна 6.4. */
import type { GameState, ItemState } from './state';
import type { ItemDef } from '../config/items';
import { ITEMS, ITEM_SPOTS } from '../config/items';
import { SCREEN } from '../config/screen';
import { WAVES } from '../config/waves';
import { createRng } from './rng';
import { addBuff } from './eating';
import { feedCat, healCat } from './cat';
import { effectiveItemsPerWave, upgradeLevel } from './upgrades';

export function clearWaveItems(state: GameState): void {
  state.items = [];
  state.itemRewards = {};
}

/** Раскладка новой волны. RNG вещей не расходует случайные числа боя. */
export function spawnItemsForWave(state: GameState): void {
  clearWaveItems(state);
  const { room, number } = state.wave;
  const rng = createRng(state.seed ^ Math.imul(number, 0x9e3779b9));
  const spots = [...ITEM_SPOTS[room]];
  const count = WAVES.itemsPerWave.slots + upgradeLevel(state, 'sense');
  for (let i = 0; i < count; i++) {
    const [spot] = spots.splice(rng.int(0, spots.length - 1), 1);
    state.items.push({
      id: state.nextItemId++,
      sprite: rng.pick(spot.sprites),
      room,
      x: spot.x * 2,
      y: spot.y * 2,
    });
  }

  const props = [...state.items];
  const contents = ITEMS.filter((item) => item.rooms.includes(room));
  const rewardCount = effectiveItemsPerWave(state);
  let available = [...contents];
  for (let i = 0; i < rewardCount; i++) {
    const [item] = props.splice(rng.int(0, props.length - 1), 1);
    const [reward] = available.splice(rng.int(0, available.length - 1), 1);
    state.itemRewards[item.id] = reward.kind;
    if (available.length === 0) available = [...contents];
  }
}

/** Вещь под указателем, в бою. Тот же допуск используется для мыши и касания. */
export function tapItem(state: GameState, x: number, y: number): ItemState | null {
  if (state.phase !== 'fight') return null;
  return state.items.find((item) => Math.hypot(item.x - x, item.y - y) <= SCREEN.itemHitRadius) ?? null;
}

/** Применяет содержимое и убирает вещь. Декор остаётся на месте. */
export function applyItem(state: GameState, id: number): ItemDef | null {
  if (state.phase !== 'fight') return null;
  const kind = state.itemRewards[id];
  const def = ITEMS.find((entry) => entry.kind === kind);
  const index = state.items.findIndex((entry) => entry.id === id);
  if (!def || index < 0) return null;

  feedCat(state, def.hunger);
  healCat(state, def.health);
  if (def.buff) {
    addBuff(state, {
      kind: def.buff.kind,
      strength: def.buff.strength,
      until: state.time + def.buff.duration,
    });
  }

  delete state.itemRewards[id];
  state.items.splice(index, 1);
  state.stats.itemsUsed += 1;
  return def;
}
