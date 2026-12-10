/**
 * Бот: три стратегии. Раздел дизайна 9.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { spawnEnemy } from '../../src/core/enemies';
import { botActions, botInput } from '../../src/core/bot';
import { startWave } from '../../src/core/waves';
import { applyItem } from '../../src/core/items';
import { SCREEN } from '../../src/config/screen';

describe('бот', () => {
  it('в пустой комнате бот не паникует', () => {
    const state = createGameState(1);
    startWave(state, 1);
    expect(botInput(state, 'careful')).toBeNull();
  });

  it('бот выбирает ближайшего врага', () => {
    const state = createGameState(1);
    startWave(state, 1);
    spawnEnemy(state, 'mouse', SCREEN.catX + 300, SCREEN.catY);
    const near = spawnEnemy(state, 'mouse', SCREEN.catX + 50, SCREEN.catY);
    const action = botInput(state, 'careful');
    expect(action).toEqual({ type: 'target', enemyId: near.id });
  });

  it('бот ставит в очередь несколько целей', () => {
    const state = createGameState(1);
    startWave(state, 1);
    for (let i = 0; i < 5; i++) {
      spawnEnemy(state, 'mouse', SCREEN.catX + 40 + i * 10, SCREEN.catY);
    }
    const actions = botActions(state, 'careful');
    const targets = actions.filter((action) => action.type === 'target');
    expect(targets.length).toBeGreaterThan(1);
  });

  it('осторожный бот не ест ядовитых, пока есть обычные', () => {
    const state = createGameState(1);
    startWave(state, 1);
    spawnEnemy(state, 'poisonMouse', SCREEN.catX + 30, SCREEN.catY);
    const mouse = spawnEnemy(state, 'mouse', SCREEN.catX + 60, SCREEN.catY);
    const action = botInput(state, 'careful');
    expect(action).toEqual({ type: 'target', enemyId: mouse.id });
  });

  it('осторожный бот проверяет ближайшую находку без знания награды', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.hunger = 20;
    state.items = [
      { id: 98, sprite: 'plate', reward: 'ordinary', room: 'kitchen', x: 100, y: 480 },
      { id: 99, sprite: 'plate', reward: 'ordinary', room: 'kitchen', x: 55, y: 480 },
    ];
    state.itemRewards[99] = 'fish';
    expect(botInput(state, 'careful')).toEqual({ type: 'item', itemId: 98 });
  });

  it('человекоподобный бот проверяет декор только один раз', () => {
    const state = createGameState(7);
    state.phase = 'fight';
    state.cat.hunger = 20;
    state.items = [
      { id: 98, sprite: 'plate', reward: 'ordinary', room: 'kitchen', x: 100, y: 480 },
      { id: 99, sprite: 'plate', reward: 'ordinary', room: 'kitchen', x: 55, y: 480 },
    ];
    state.itemRewards[99] = 'fish';
    const first = botActions(state, 'human', 3).find(({ type }) => type === 'item');
    expect(first).toEqual({ type: 'item', itemId: 98 });
    state.rng = 7;
    const after = botActions(state, 'human', 3, new Set([98])).find(({ type }) => type === 'item');
    expect(after).toEqual({ type: 'item', itemId: 99 });
  });

  it('пассивный бот оставляет вещи на месте', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.hunger = 20;
    state.items = [{ id: 99, sprite: 'plate', reward: 'ordinary', room: 'kitchen', x: 55, y: 480 }];
    state.itemRewards[99] = 'fish';
    expect(botInput(state, 'passive')).toBeNull();
  });

  it('бот выбирает улучшение, когда волна пройдена', () => {
    const state = createGameState(1);
    startWave(state, 1);
    state.phase = 'fight';
    for (const item of [...state.items]) applyItem(state, item.id);
    const action = botInput(state, 'careful');
    expect(action?.type).toBe('upgrade');
  });

  it('решение бота зависит от зерна партии', () => {
    const first = createGameState(42);
    const second = createGameState(42);
    startWave(first, 1);
    startWave(second, 1);
    spawnEnemy(first, 'mouse', 100, 100);
    spawnEnemy(second, 'mouse', 100, 100);
    expect(botInput(first, 'careful')).toEqual(botInput(second, 'careful'));
  });

  it('бот не выбирает врага, который уже в очереди', () => {
    const state = createGameState(1);
    startWave(state, 1);
    const enemy = spawnEnemy(state, 'mouse', SCREEN.catX + 50, SCREEN.catY);
    state.cat.targetQueue.push(enemy.id);
    const actions = botActions(state, 'careful');
    const targets = actions.filter((action) => action.type === 'target');
    expect(targets.find((action) => action.type === 'target' && action.enemyId === enemy.id)).toBeUndefined();
  });
});
