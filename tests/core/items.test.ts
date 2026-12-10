import { describe, expect, it } from 'vitest';
import { createGameState } from '../../src/core/state';
import { applyItem, tapItem } from '../../src/core/items';
import { startWave, updateWaves } from '../../src/core/waves';
import { scoreBreakdown } from '../../src/core/score';

describe('находки', () => {
  it('одинаковое зерно и комната дают одинаковые места и награды', () => {
    const first = createGameState(101);
    const second = createGameState(101);
    startWave(first, 1);
    startWave(second, 1);
    expect(first.items).toEqual(second.items);
  });

  it('еда действует, очки и опыт начисляются один раз', () => {
    const state = createGameState(2);
    startWave(state, 1);
    const item = state.items.find((entry) => entry.reward === 'fish')!;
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
    const buff = state.items.find((entry) => entry.reward === 'catnip')!;
    const ordinary = state.items.find((entry) => entry.reward === 'ordinary')!;
    expect(state.cat.buffs).toEqual([]);
    expect(applyItem(state, buff.id)?.buff?.kind).toBe('haste');
    expect(state.cat.buffs[0]).toMatchObject({ kind: 'haste', until: state.time + 8 });
    expect(applyItem(state, ordinary.id)?.kind).toBe('ordinary');
    expect(state.stats.itemsUsed).toBe(2);
  });
});

it('обычная находка показывает название по внешнему виду', () => {
  const state = createGameState(12);
  startWave(state, 1);
  updateWaves(state, 2);
  const item = state.items.find((entry) => entry.reward === 'ordinary')!;
  const pickup = applyItem(state, item.id)!;
  expect(pickup.name).not.toBe('Находка');
  expect(pickup.name.length).toBeGreaterThan(0);
});
