/**
 * События партии: что изменилось между шагами.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { spawnEnemy } from '../../src/core/enemies';
import { detectEvents, eatenPlace, takeSnapshot } from '../../src/game/events';
import { eatEnemy } from '../../src/core/eating';

describe('события партии', () => {
  it('снимок запоминает состояние', () => {
    const state = createGameState(1);
    const snapshot = takeSnapshot(state);
    expect(snapshot.phase).toBe('menu');
    expect(snapshot.health).toBe(state.cat.health);
  });

  it('укус врага — событие', () => {
    const state = createGameState(1);
    const enemy = spawnEnemy(state, 'mouse', 100, 100);
    const before = takeSnapshot(state);
    eatEnemy(state, enemy);
    state.enemies = [];
    state.stats.kills += 1;
    const events = detectEvents(before, state);
    expect(events).toContain('bite');
  });

  it('место съеденного врага запоминается', () => {
    const state = createGameState(1);
    spawnEnemy(state, 'mouse', 120, 240);
    const before = takeSnapshot(state);
    state.enemies = [];
    const place = eatenPlace(before, state);
    expect(place).toEqual({ x: 120, y: 240 });
  });

  it('урон коту — событие', () => {
    const state = createGameState(1);
    const before = takeSnapshot(state);
    state.cat.health -= 10;
    expect(detectEvents(before, state)).toContain('hurt');
  });

  it('отравление — событие', () => {
    const state = createGameState(1);
    const before = takeSnapshot(state);
    state.cat.poisonUntil = state.time + 5;
    expect(detectEvents(before, state)).toContain('poison');
  });

  it('конец волны — событие', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const before = takeSnapshot(state);
    state.phase = 'upgrade';
    expect(detectEvents(before, state)).toContain('waveEnd');
  });

  it('победа и поражение — события', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const before = takeSnapshot(state);
    state.phase = 'won';
    expect(detectEvents(before, state)).toContain('win');

    state.phase = 'fight';
    const second = takeSnapshot(state);
    state.phase = 'lost';
    expect(detectEvents(second, state)).toContain('lose');
  });

  it('бросок кота — событие', () => {
    const state = createGameState(1);
    const before = takeSnapshot(state);
    state.cat.lungePhase = 'toTarget';
    expect(detectEvents(before, state)).toContain('pounce');
  });
});
