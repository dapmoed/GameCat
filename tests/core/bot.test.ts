/**
 * Бот: три стратегии. Раздел дизайна 9.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { spawnEnemy } from '../../src/core/enemies';
import { botActions, botInput } from '../../src/core/bot';
import { startWave } from '../../src/core/waves';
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

  it('бот берёт предмет, когда голоден', () => {
    const state = createGameState(1);
    startWave(state, 1);
    state.cat.hunger = 20;
    state.items.push({
      id: 99,
      kind: 'fish',
      room: 'kitchen',
      x: SCREEN.catX + 200,
      y: SCREEN.catY,
      appearsAt: 0,
      taken: false,
    });
    const action = botInput(state, 'careful');
    expect(action).toEqual({ type: 'item', itemId: 99 });
  });

  it('пассивный бот предметы не берёт', () => {
    const state = createGameState(1);
    startWave(state, 1);
    state.cat.hunger = 20;
    spawnEnemy(state, 'mouse', SCREEN.catX + 200, SCREEN.catY);
    state.items.push({
      id: 99,
      kind: 'fish',
      room: 'kitchen',
      x: SCREEN.catX + 200,
      y: SCREEN.catY,
      appearsAt: 0,
      taken: false,
    });
    const action = botInput(state, 'passive');
    expect(action?.type).toBe('target');
  });

  it('бот выбирает улучшение, когда волна пройдена', () => {
    const state = createGameState(1);
    startWave(state, 1);
    state.phase = 'upgrade';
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
