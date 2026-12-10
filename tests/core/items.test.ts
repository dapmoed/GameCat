import { describe, expect, it } from 'vitest';
import { createGameState } from '../../src/core/state';
import { applyItem, tapItem } from '../../src/core/items';
import { startWave, updateWaves } from '../../src/core/waves';
import { scoreBreakdown } from '../../src/core/score';
import { ROOM_FINDS } from '../../src/config/items';

describe('находки', () => {
  it('одинаковое зерно и комната дают одинаковые места и награды', () => {
    const first = createGameState(101);
    const second = createGameState(101);
    startWave(first, 1);
    startWave(second, 1);
    expect(first.items).toEqual(second.items);
  });

  it('в комнате пятнадцать разных вещей', () => {
    const state = createGameState(7);
    startWave(state, 1);
    expect(state.items).toHaveLength(15);
    const kinds = new Set(state.items.map((entry) => entry.kind));
    expect(kinds.size).toBe(15);
    expect(new Set(state.items.map((entry) => `${entry.x}:${entry.y}`)).size).toBe(15);
  });

  it('еда действует, очки и опыт начисляются один раз', () => {
    const state = createGameState(2);
    startWave(state, 1);
    const item = state.items.find((entry) => entry.kind === 'kitchen-fish')!;
    expect(tapItem(state, item.x, item.y)).toBeNull();
    updateWaves(state, 2);
    state.cat.hunger = 20;
    expect(applyItem(state, item.id)?.hunger).toBe(35);
    expect(state.cat.hunger).toBe(55);
    expect(applyItem(state, item.id)).toBeNull();
    expect(state.stats.itemsUsed).toBe(1);
    expect(state.cat.xp).toBe(60);
    expect(scoreBreakdown(state).items).toBe(50);
  });

  it('бафф активируется при подборе и обычная вещь тоже засчитывается', () => {
    const state = createGameState(4);
    startWave(state, 1);
    updateWaves(state, 2);
    const buff = state.items.find((entry) => entry.kind === 'kitchen-mint')!;
    const ordinary = state.items.find(
      (entry) => entry.kind.startsWith('kitchen-') && entry.kind !== 'kitchen-mint',
    )!;
    expect(state.cat.buffs).toEqual([]);
    expect(applyItem(state, buff.id)?.buff?.kind).toBe('haste');
    expect(state.cat.buffs[0]).toMatchObject({ kind: 'haste', until: state.time + 8 });
    expect(applyItem(state, ordinary.id)?.name.length).toBeGreaterThan(0);
    expect(state.stats.itemsUsed).toBe(2);
  });
});

it('у каждой находки в комнате своё имя', () => {
  const state = createGameState(12);
  startWave(state, 1);
  updateWaves(state, 2);
  const names = new Set(state.items.map((entry) => entry.kind));
  expect(names.size).toBe(15);
  const pickup = applyItem(state, state.items[0].id)!;
  expect(pickup.name.length).toBeGreaterThan(0);
});

it('во всех трёх комнатах сорок пять разных вещей', () => {
  const all = [...ROOM_FINDS.kitchen, ...ROOM_FINDS.pantry, ...ROOM_FINDS.attic];
  expect(all).toHaveLength(45);
  expect(new Set(all).size).toBe(45);
});
