/** Находки комнаты: раскладка не использует случайные числа боя. */
import type { GameState, ItemState } from './state';
import type { ItemDef, ItemReward } from '../config/items';
import { ITEMS, ITEM_SPOTS, ORDINARY_ITEM } from '../config/items';
import { SCREEN } from '../config/screen';
import { createRng } from './rng';
import { addBuff, xpGain } from './eating';
import { feedCat, healCat } from './cat';
import { updateAge } from './abilities';
import { offerUpgrades } from './upgrades';
import { shouldSpawnBoss, spawnBoss } from './boss';

export function clearWaveItems(state: GameState): void {
  state.items = [];
  state.itemRewards = {};
}

/** Пятнадцать фиксированных мест, содержимое перемешивается отдельно для комнаты. */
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
  const rewards: ItemReward[] = room === 'kitchen'
    ? ['catnip', 'catnip', 'catnip', 'fish', 'milk', 'fish', 'vitamin']
    : room === 'pantry'
      ? ['valerian', 'valerian', 'valerian', 'cheese', 'driedFish', 'cheese', 'vitamin']
      : ['catnip', 'valerian', 'catnip', 'sausage', 'sourCream', 'sausage', 'vitamin'];
  rewards.push(...Array<ItemReward>(8).fill('ordinary'));
  for (let i = rewards.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [rewards[i], rewards[j]] = [rewards[j], rewards[i]];
  }
  for (const [i, spot] of ITEM_SPOTS[room].entries()) {
    const reward = rewards[i];
    const item: ItemState = {
      id: state.nextItemId++, sprite: rng.pick(spot.sprites), room,
      x: spot.x * 2, y: spot.y * 2, reward,
    };
    state.items.push(item);
    state.itemRewards[item.id] = reward;
  }
}

export function tapItem(state: GameState, x: number, y: number): ItemState | null {
  if (state.phase !== 'fight') return null;
  return state.items.find((item) => Math.hypot(item.x - x, item.y - y) <= SCREEN.itemHitRadius) ?? null;
}

/** Подбор и завершение комнаты выполняются атомарно. */
export function applyItem(state: GameState, id: number): ItemDef<ItemReward> | null {
  if (state.phase !== 'fight' || state.cat.health <= 0) return null;
  const index = state.items.findIndex((entry) => entry.id === id);
  if (index < 0) return null;
  const item = state.items[index];
  const names = { plate: 'Тарелка', cup: 'Кружка', jar: 'Банка', sack: 'Мешочек', box: 'Коробка', spool: 'Катушка' } as const;
  const def = item.reward === 'ordinary' ? { ...ORDINARY_ITEM, name: names[item.sprite] } : ITEMS.find((entry) => entry.kind === item.reward);
  if (!def) return null;
  feedCat(state, def.hunger);
  healCat(state, def.health);
  if (def.buff) addBuff(state, {
    kind: def.buff.kind, strength: def.buff.strength, until: state.time + def.buff.duration,
  });
  state.cat.xp += xpGain(state, 60);
  updateAge(state);
  delete state.itemRewards[id];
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
