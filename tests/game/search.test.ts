import { expect, it } from 'vitest';
import { createGameState } from '../../src/core/state';
import { startWave, updateWaves } from '../../src/core/waves';
import { applyItem } from '../../src/core/items';
import { hudModel } from '../../src/game/hud';
import { screenModel } from '../../src/game/screens';

it('показывает прогресс поиска на поле и итоговом экране', () => {
  const state = createGameState(1);
  startWave(state, 1);
  expect(screenModel(state).subtitle).toContain('15');
  updateWaves(state, 2);
  applyItem(state, state.items[0].id);
  expect(hudModel(state)).toMatchObject({ found: 1, total: 15, foundInRun: 1, totalInRun: 45 });
  state.phase = 'lost';
  expect(screenModel(state).subtitle).toContain('1/45');
});

it('враг, нарисованный за мебелью, не перехватывает находку, а нападающий — перехватывает', async () => {
  const { hitTest } = await import('../../src/game/input');
  const { spawnEnemy } = await import('../../src/core/enemies');
  const state = createGameState(1);
  startWave(state, 1);
  updateWaves(state, 2);
  const item = state.items[0];
  const enemy = spawnEnemy(state, 'mouse', item.x, item.y);
  expect(hitTest(state, item.x, item.y)).toEqual({ type: 'item', itemId: item.id });
  state.cat.x = item.x;
  state.cat.y = item.y;
  expect(hitTest(state, item.x, item.y)).toEqual({ type: 'enemy', enemyId: enemy.id });
});
