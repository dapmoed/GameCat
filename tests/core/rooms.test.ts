import { describe, expect, it } from 'vitest';
import { createGameState } from '../../src/core/state';
import { startWave, updateWaves } from '../../src/core/waves';
import { applyItem } from '../../src/core/items';
import { spawnEnemy } from '../../src/core/enemies';

describe('поиск вещей в комнате', () => {
  it.each(['easy', 'normal', 'hard'] as const)('даёт 15 целей на сложности %s', (difficulty) => {
    const state = createGameState(1, difficulty);
    startWave(state, 1);
    expect(state.items).toHaveLength(15);
  });

  it('пятнадцатая находка завершает комнату даже с живым врагом', () => {
    const state = createGameState(1);
    startWave(state, 1);
    updateWaves(state, 2);
    const enemy = spawnEnemy(state, 'mouse', 250, 300);
    const ids = state.items.map((item) => item.id);
    expect(ids).toHaveLength(15);
    for (const id of ids) expect(applyItem(state, id)).not.toBeNull();
    expect(state.stats.itemsUsed).toBe(15);
    expect(state.phase).toBe('upgrade');
    expect(state.enemies).toContain(enemy);
  });
});

describe('время партии', () => {
  it.each(['menu', 'upgrade', 'won', 'lost'] as const)('останавливается в фазе %s', async (phase) => {
    const { step } = await import('../../src/core/step');
    const state = createGameState(2);
    state.phase = phase;
    const hunger = state.cat.hunger;
    step(state, 1);
    expect(state.time).toBe(0);
    expect(state.cat.hunger).toBe(hunger);
  });
});

describe('прохождение комнат', () => {
  it('пустое поле при неполном сборе не заканчивает комнату', () => {
    const state = createGameState(11);
    startWave(state, 1);
    updateWaves(state, 2);
    state.wave.spawned = state.wave.total;
    state.wave.eaten = state.wave.total;
    updateWaves(state, 0);
    expect(state.phase).toBe('fight');
  });

  it('три комнаты дают победу с 45 находками независимо от врагов', async () => {
    const { startRoom, roomProgress } = await import('../../src/core/rooms');
    const state = createGameState(7);
    for (const [room, previous] of [['kitchen', 0], ['pantry', 15], ['attic', 30]] as const) {
      startRoom(state, room);
      expect(roomProgress(state)).toMatchObject({ room, found: 0, foundInRun: previous });
      updateWaves(state, 2);
      spawnEnemy(state, room === 'attic' ? 'rat' : 'mouse', 250, 300);
      for (const item of [...state.items]) expect(applyItem(state, item.id)).not.toBeNull();
    }
    expect(roomProgress(state)).toMatchObject({ found: 15, foundInRun: 45, totalInRun: 45 });
    expect(state.phase).toBe('won');
  });
});

describe('награды и подсказка', () => {
  it.each(['kitchen', 'pantry', 'attic'] as const)('распределяет награды в комнате %s', async (room) => {
    const { startRoom } = await import('../../src/core/rooms');
    const { FINDS } = await import('../../src/config/items');
    const state = createGameState(42);
    startRoom(state, room);
    const defs = state.items.map((item) => FINDS.find((def) => def.kind === item.kind)!);
    expect(defs.filter((def) => def.buff)).toHaveLength(3);
    expect(defs.filter((def) => def.hunger > 0)).toHaveLength(3);
    expect(defs.filter((def) => def.health > 0)).toHaveLength(1);
    expect(defs.filter((def) => !def.buff && !def.hunger && !def.health)).toHaveLength(8);
    // Все пятнадцать вещей комнаты разные: и по виду, и по названию.
    expect(new Set(defs.map((def) => def.kind)).size).toBe(15);
    expect(new Set(defs.map((def) => def.name)).size).toBe(15);
  });

  it('подсвечивает оставшуюся вещь через 12 секунд и сбрасывает при подборе', async () => {
    const { advance } = await import('../../src/core/step');
    const state = createGameState(42);
    startWave(state, 1);
    updateWaves(state, 2);
    for (const item of state.items.slice(0, 12)) applyItem(state, item.id);
    state.cat.health = 10000;
    advance(state, 12.1);
    expect(state.items.some((item) => item.id === state.hintItemId)).toBe(true);
    applyItem(state, state.hintItemId!);
    expect(state.hintItemId).toBeNull();
  });
});

describe('очки поиска', () => {
  it('ограничивает очки за врагов до 150 за комнату', async () => {
    const { killEnemy } = await import('../../src/core/enemies');
    const state = createGameState(1);
    startWave(state, 1);
    updateWaves(state, 2);
    for (let i = 0; i < 30; i++) {
      const enemy = spawnEnemy(state, 'goldMouse', 250, 300);
      killEnemy(state, enemy);
    }
    expect(state.stats.enemyScore).toBe(150);
  });
});

it.each(['kitchen', 'pantry', 'attic'] as const)('места комнаты %s доступны и не перекрывают HUD или справку', async (room) => {
  const { startRoom } = await import('../../src/core/rooms');
  const { FURNITURE } = await import('../../src/config/rooms');
  const state = createGameState(1);
  startRoom(state, room);
  for (const [i, item] of state.items.entries()) {
    expect(item.y).toBeGreaterThanOrEqual(338);
    expect(item.x).toBeGreaterThanOrEqual(30);
    expect(item.x).toBeLessThanOrEqual(510);
    expect(item.y).toBeLessThanOrEqual(930);
    expect(FURNITURE[room].some(({ x, y, w, h }) => item.x >= x && item.x <= x + w && item.y >= y && item.y <= y + h)).toBe(true);
    for (const other of state.items.slice(i + 1)) expect(Math.hypot(item.x - other.x, item.y - other.y)).toBeGreaterThan(60);
  }
});

it('гибель после 14 находок сохраняет прогресс партии', async () => {
  const { step } = await import('../../src/core/step');
  const { roomProgress } = await import('../../src/core/rooms');
  const state = createGameState(1);
  startWave(state, 1);
  updateWaves(state, 2);
  for (const item of state.items.slice(0, 14)) applyItem(state, item.id);
  state.cat.health = 0;
  step(state, 1 / 60);
  expect(state.phase).toBe('lost');
  expect(roomProgress(state)).toMatchObject({ found: 14, foundInRun: 14, totalInRun: 45 });
});

it('появление соблюдает лимит и изменение сложности не переставляет находки', async () => {
  const { setDifficulty } = await import('../../src/core/difficulty');
  const state = createGameState(3, 'normal');
  startWave(state, 1);
  updateWaves(state, 2);
  const items = state.items.map((item) => item.id);
  for (let i = 0; i < 20; i++) updateWaves(state, 3);
  expect(state.enemies).toHaveLength(3);
  setDifficulty(state, 'hard');
  updateWaves(state, 3);
  expect(state.enemies).toHaveLength(4);
  setDifficulty(state, 'easy');
  updateWaves(state, 3);
  expect(state.enemies).toHaveLength(4);
  expect(state.items.map((item) => item.id)).toEqual(items);
});

it('последняя находка с баффом переносит эффект в следующую комнату', async () => {
  const { chooseRoomUpgrade } = await import('../../src/core/rooms');
  const state = createGameState(2);
  startWave(state, 1);
  updateWaves(state, 2);
  const last = state.items.find((item) => item.kind === 'kitchen-mint')!;
  for (const item of state.items.filter((item) => item !== last)) applyItem(state, item.id);
  applyItem(state, last.id);
  expect(state.cat.buffs.some((buff) => buff.kind === 'haste')).toBe(true);
  state.cat.targetQueue = [123];
  state.cat.currentTarget = 123;
  expect(chooseRoomUpgrade(state, state.roomOffer[0])).toBe(true);
  expect(state.cat.buffs.some((buff) => buff.kind === 'haste')).toBe(true);
  expect(state.cat.targetQueue).toEqual([]);
  expect(state.cat.currentTarget).toBeNull();
  expect(state.wave.room).toBe('pantry');
});

it('повторное удаление врага не начисляет очки второй раз', async () => {
  const { killEnemy } = await import('../../src/core/enemies');
  const state = createGameState(1);
  startWave(state, 1);
  const enemy = spawnEnemy(state, 'mouse', 250, 300);
  killEnemy(state, enemy);
  const score = state.stats.enemyScore;
  killEnemy(state, enemy);
  expect(state.stats.enemyScore).toBe(score);
  expect(state.stats.kills).toBe(1);
});

it('переход разрешён только после выбора предложенного улучшения и только один раз', async () => {
  const { chooseRoomUpgrade } = await import('../../src/core/rooms');
  const state = createGameState(4);
  startWave(state, 1);
  updateWaves(state, 2);
  for (const item of [...state.items]) applyItem(state, item.id);
  const before = state.wave.room;
  expect(chooseRoomUpgrade(state, 'not-offered')).toBe(false);
  expect(state.wave.room).toBe(before);
  const choice = state.roomOffer[0];
  expect(chooseRoomUpgrade(state, choice)).toBe(true);
  expect(state.wave.room).toBe('pantry');
  expect(chooseRoomUpgrade(state, choice)).toBe(false);
  expect(state.wave.room).toBe('pantry');
});

it('крыса появляется сразу после десятой находки на чердаке и только один раз', async () => {
  const { startRoom } = await import('../../src/core/rooms');
  const state = createGameState(13);
  startRoom(state, 'attic');
  updateWaves(state, 2);
  for (const item of state.items.slice(0, 9)) applyItem(state, item.id);
  expect(state.enemies.some((enemy) => enemy.kind === 'rat')).toBe(false);
  applyItem(state, state.items[0].id);
  expect(state.enemies.filter((enemy) => enemy.kind === 'rat')).toHaveLength(1);
  applyItem(state, state.items[0].id);
  updateWaves(state, 3);
  expect(state.enemies.filter((enemy) => enemy.kind === 'rat')).toHaveLength(1);
});

it('состав кухни включает ядовитых и врагов с баффами во время поиска', () => {
  const state = createGameState(1);
  startWave(state, 1);
  expect(state.wave.composition.some((kind) => kind === 'poisonMouse' || kind === 'poisonCockroach')).toBe(true);
  expect(state.wave.composition.some((kind) => kind === 'boostMouse' || kind === 'goldMouse' || kind === 'fullCockroach')).toBe(true);
});

it('бафф опыта удваивает опыт за находку', () => {
  const state = createGameState(1);
  startWave(state, 1);
  updateWaves(state, 2);
  state.cat.buffs.push({ kind: 'doubleXp', strength: 2, until: state.time + 10 });
  applyItem(state, state.items[0].id);
  expect(state.cat.xp).toBe(120);
});

it('подсказка не продвигается при выборе улучшения', async () => {
  const { step } = await import('../../src/core/step');
  const state = createGameState(1);
  startWave(state, 1);
  state.phase = 'upgrade';
  const previous = state.time;
  for (let i = 0; i < 100; i++) step(state, 1);
  expect(state.time).toBe(previous);
  expect(state.hintItemId).toBeNull();
});
