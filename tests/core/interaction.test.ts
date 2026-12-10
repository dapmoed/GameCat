import { expect, it } from 'vitest';
import { createGameState } from '../../src/core/state';
import { startWave, updateWaves } from '../../src/core/waves';
import { spawnEnemy } from '../../src/core/enemies';
import { targetAt } from '../../src/core/interaction';

it('правила игрока и бота учитывают порядок врага и мебели', () => {
  const state = createGameState(1);
  startWave(state, 1);
  updateWaves(state, 2);
  const item = state.items[0];
  const enemy = spawnEnemy(state, 'mouse', item.x, item.y);
  expect(targetAt(state, item.x, item.y)).toEqual({ type: 'item', itemId: item.id });
  state.cat.x = item.x;
  state.cat.y = item.y;
  expect(targetAt(state, item.x, item.y)).toEqual({ type: 'enemy', enemyId: enemy.id });
});
