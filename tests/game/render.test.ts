/**
 * Отрисовка игрового кадра. Раздел дизайна 6.8.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { createRecorder } from '../helpers/recorder';
import { createGameState } from '../../src/core/state';
import { spawnEnemy } from '../../src/core/enemies';
import { drawFrame, catPose } from '../../src/game/render';
import { addEffect } from '../../src/game/effects';
import type { EffectList } from '../../src/game/effects';
import { SCREEN } from '../../src/config/screen';
import { catFramePath, enemyFramePath, roomPath } from '../../src/redesign/manifest';
import { stubArt } from '../helpers/art';

describe('кадр игры', () => {
  beforeEach(() => {
    stubArt();
  });

  it('кадр что-то рисует', () => {
    const recorder = createRecorder();
    const state = createGameState(1);
    drawFrame(recorder.ctx, state, 0);
    expect(recorder.bounds()).not.toBeNull();
  });

  it('кадр рисует комнату, врага и кота', () => {
    const recorder = createRecorder();
    const state = createGameState(1);
    spawnEnemy(state, 'mouse', SCREEN.catX + 120, SCREEN.catY);
    drawFrame(recorder.ctx, state, 1);
    const bounds = recorder.bounds()!;
    // Комната занимает весь экран.
    expect(bounds.maxX - bounds.minX).toBeGreaterThan(SCREEN.width * 0.8);

    const paths = recorder.images.map((image) => image.path);
    expect(paths).toContain(roomPath(state.wave.room)!);
    expect(paths).toContain(enemyFramePath('mouse', 'active')!);
    expect(paths).toContain(catFramePath(state.cat.age, 'sit')!);
  });

  it('кадр рисует слой мебели поверх врагов', () => {
    const recorder = createRecorder();
    const state = createGameState(1);
    spawnEnemy(state, 'mouse', SCREEN.catX + 120, SCREEN.catY);
    drawFrame(recorder.ctx, state, 1);
    const paths = recorder.images.map((image) => image.path);
    // Слой мебели рисуется позже врага: так враг остаётся за мебелью.
    const enemyIndex = paths.indexOf(enemyFramePath('mouse', 'active')!);
    const bandIndex = paths.lastIndexOf(roomPath(state.wave.room)!);
    expect(bandIndex).toBeGreaterThan(enemyIndex);
  });

  it('кадр не меняет состояние партии', () => {
    const recorder = createRecorder();
    const state = createGameState(1);
    spawnEnemy(state, 'mouse', 100, 100);
    const before = {
      time: state.time,
      health: state.cat.health,
      hunger: state.cat.hunger,
      kills: state.stats.kills,
      enemies: state.enemies.length,
    };
    drawFrame(recorder.ctx, state, 1);
    expect(state.time).toBe(before.time);
    expect(state.cat.health).toBe(before.health);
    expect(state.cat.hunger).toBe(before.hunger);
    expect(state.stats.kills).toBe(before.kills);
    expect(state.enemies.length).toBe(before.enemies);
  });

  it('поза кота зависит от состояния', () => {
    const state = createGameState(1);
    const effects: EffectList = [];
    expect(catPose(state, effects, 0)).toBe('sit');

    state.cat.lungePhase = 'toTarget';
    expect(catPose(state, effects, 0)).toBe('pounce');

    state.cat.lungePhase = 'bite';
    expect(catPose(state, effects, 0)).toBe('bite');

    state.phase = 'lost';
    expect(catPose(state, effects, 0)).toBe('sad');
  });

  it('эффект крика меняет позу кота', () => {
    const state = createGameState(1);
    const effects: EffectList = [];
    addEffect(effects, 'yell', 0);
    expect(catPose(state, effects, 0)).toBe('yell');
  });
});
