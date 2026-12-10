import { describe, expect, it } from 'vitest';
import { createGameState } from '../../src/core/state';
import { applyItem, tapItem } from '../../src/core/items';
import { setDifficulty } from '../../src/core/difficulty';
import { startWave, updateWaves } from '../../src/core/waves';
import { FURNITURE } from '../../src/config/rooms';
import { SCREEN } from '../../src/config/screen';
import { scoreBreakdown } from '../../src/core/score';

describe('вещи на мебели', () => {
  it('пять вещей видны на объявлении, три можно подобрать в бою', () => {
    const state = createGameState(1);
    startWave(state, 1);
    expect(state.items).toHaveLength(5);
    expect(Object.keys(state.itemRewards)).toHaveLength(3);
    const item = state.items[0];
    expect(tapItem(state, item.x, item.y)).toBeNull();
    updateWaves(state, 2);
    expect(tapItem(state, item.x, item.y)).toBe(item);
    expect(state.items).toHaveLength(5);
  });

  it.each([1, 6, 11])('даже с максимальным Чутьём места не пересекаются в волне %i', (wave) => {
    const state = createGameState(44, 'easy');
    state.upgrades.sense = 5;
    startWave(state, wave);
    expect(state.items).toHaveLength(10);
    expect(Object.keys(state.itemRewards)).toHaveLength(9);
    for (const [index, item] of state.items.entries()) {
      expect(item.room).toBe(state.wave.room);
      expect(FURNITURE[item.room].some(({ x, y, w, h }) =>
        item.x >= x && item.x < x + w && item.y >= y && item.y < y + h,
      )).toBe(true);
      expect(item.x).toBeGreaterThanOrEqual(24);
      expect(item.x).toBeLessThanOrEqual(SCREEN.width - 24);
      for (const other of state.items.slice(index + 1)) {
        expect(Math.hypot(item.x - other.x, item.y - other.y)).toBeGreaterThan(60);
      }
    }
  });

  it('смена сложности меняет полезную долю со следующей волны', () => {
    const state = createGameState(5);
    startWave(state, 5);
    const first = state.items.map((item) => item.id);
    setDifficulty(state, 'hard');
    expect(Object.keys(state.itemRewards)).toHaveLength(3);
    startWave(state, 6);
    expect(state.items).toHaveLength(5);
    expect(Object.keys(state.itemRewards)).toHaveLength(2);
    expect(state.items.every(({ id, room }) => !first.includes(id) && room === 'pantry')).toBe(true);
  });

  it('в конце волны убирает даже несобранные вещи', () => {
    const state = createGameState(7);
    startWave(state, 1);
    updateWaves(state, 2);
    state.wave.spawned = state.wave.total;
    state.wave.eaten = state.wave.total;
    updateWaves(state, 0);
    expect(state.phase).toBe('upgrade');
    expect(state.items).toEqual([]);
    expect(state.itemRewards).toEqual({});
  });

  it('одинаковое зерно даёт одинаковые вещи и содержимое', () => {
    const first = createGameState(101);
    const second = createGameState(101);
    startWave(first, 8);
    startWave(second, 8);
    expect(first.items).toEqual(second.items);
    expect(first.itemRewards).toEqual(second.itemRewards);
  });
});

describe('подбор вещи', () => {
  it('еда действует и начисляет 50 очков один раз', () => {
    const state = createGameState(2);
    startWave(state, 1);
    updateWaves(state, 2);
    const { id } = state.items[0];
    state.itemRewards[id] = 'fish';
    state.cat.hunger = 20;
    expect(applyItem(state, id)?.hunger).toBe(35);
    expect(state.cat.hunger).toBe(55);
    expect(state.items.some((item) => item.id === id)).toBe(false);
    expect(applyItem(state, id)).toBeNull();
    expect(state.stats.itemsUsed).toBe(1);
    expect(scoreBreakdown(state).items).toBe(50);
  });

  it('бафф не активен до сбора и выдаётся на 8 секунд при сборе', () => {
    const state = createGameState(4);
    startWave(state, 1);
    expect(state.items.length).toBeGreaterThan(0);
    const { id } = state.items[0];
    state.itemRewards[id] = 'catnip';
    expect(state.items[0]).not.toHaveProperty('kind');
    expect(state.cat.buffs).toEqual([]);
    expect(applyItem(state, id)).toBeNull();
    updateWaves(state, 2);
    expect(applyItem(state, id)?.buff).toEqual({ kind: 'haste', duration: 8, strength: 2 });
    expect(state.cat.buffs).toEqual([{ kind: 'haste', until: state.time + 8, strength: 2 }]);
  });

  it('декор остаётся на месте и не даёт очков', () => {
    const state = createGameState(5);
    startWave(state, 1);
    updateWaves(state, 2);
    const item = state.items.find(({ id }) => state.itemRewards[id] === undefined)!;
    expect(applyItem(state, item.id)).toBeNull();
    expect(state.items).toContain(item);
    expect(state.stats.itemsUsed).toBe(0);
  });
});
