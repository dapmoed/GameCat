/**
 * Шкалы и игровое поле. Раздел дизайна 6.8.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { hudModel } from '../../src/game/hud';
import { CAT } from '../../src/config/cat';
import { SCORE } from '../../src/config/score';
import { updateAge } from '../../src/core/abilities';

describe('шкалы', () => {
  it('шкалы показывают здоровье и сытость', () => {
    const state = createGameState(1);
    state.cat.health = 50;
    state.cat.hunger = 25;
    const model = hudModel(state);
    expect(model.health).toBeCloseTo(0.5, 6);
    expect(model.healthText).toBe('50');
    expect(model.hunger).toBeCloseTo(0.25, 6);
    expect(model.hungerText).toBe('25');
  });

  it('шкалы показывают счёт партии', () => {
    // Счёт виден в бою: игрок видит, насколько хорошо идёт партия.
    const state = createGameState(1);
    expect(hudModel(state).score).toBe(0);

    state.stats.enemyScore = 2 * SCORE.enemy.normal;
    state.stats.itemsUsed = 1;
    state.stats.wavesCleared = 1;
    expect(hudModel(state).score).toBe(
      2 * SCORE.enemy.normal + SCORE.item + SCORE.wave,
    );
  });

  it('счёт в бою не уменьшается от урона', () => {
    const state = createGameState(1);
    state.stats.enemyScore = 30;
    const before = hudModel(state).score;

    state.cat.health = 5;
    state.cat.hunger = 5;
    expect(hudModel(state).score).toBe(before);
  });

  it('шкала не выходит за пределы', () => {
    const state = createGameState(1);
    state.cat.health = 500;
    state.cat.hunger = -20;
    const model = hudModel(state);
    expect(model.health).toBeLessThanOrEqual(1);
    expect(model.hunger).toBe(0);
  });

  it('шкала опыта идёт к следующему возрасту', () => {
    const state = createGameState(1);
    expect(hudModel(state).xp).toBe(0);
    state.cat.xp = CAT.xpThresholds.teen;
    updateAge(state);
    const model = hudModel(state);
    expect(model.xp).toBe(0);
    expect(model.xpText).toBe('Подросток');
  });

  it('у пожилого кота опыт полон', () => {
    const state = createGameState(1);
    state.cat.xp = CAT.xpThresholds.senior;
    updateAge(state);
    expect(hudModel(state).xp).toBe(1);
  });

  it('шкала показывает номер волны и комнату', () => {
    const state = createGameState(1);
    state.wave.number = 7;
    const model = hudModel(state);
    expect(model.wave).toBe(7);
    expect(model.room.length).toBeGreaterThan(0);
  });

  it('крик готов только у взрослого кота', () => {
    const state = createGameState(1);
    expect(hudModel(state).yellReady).toBe(false);
    state.cat.xp = CAT.xpThresholds.adult;
    updateAge(state);
    expect(hudModel(state).yellReady).toBe(true);
  });

  it('кнопки закрытых способностей помечены как закрытые', () => {
    const state = createGameState(1);
    let model = hudModel(state);
    expect(model.yellLocked).toBe(true);
    expect(model.ballLocked).toBe(true);

    state.cat.xp = CAT.xpThresholds.teen;
    updateAge(state);
    model = hudModel(state);
    expect(model.ballLocked).toBe(false);
    expect(model.yellLocked).toBe(true);

    state.cat.xp = CAT.xpThresholds.adult;
    updateAge(state);
    expect(hudModel(state).yellLocked).toBe(false);
  });

  it('счётчик волны показывает убитых и запланированных', () => {
    const state = createGameState(1);
    state.wave.total = 9;
    state.wave.killed = 3;
    const model = hudModel(state);
    expect(model.waveKilled).toBe(3);
    expect(model.waveTotal).toBe(9);
  });

  it('клубок показывает перезарядку', () => {
    const state = createGameState(1);
    state.cat.xp = CAT.xpThresholds.teen;
    updateAge(state);
    expect(hudModel(state).canBall).toBe(true);
    state.cat.ballCooldown = 3.2;
    expect(hudModel(state).canBall).toBe(false);
    expect(hudModel(state).ballCooldown).toBeCloseTo(3.2, 6);
  });

  it('после крика шкала показывает перезарядку', () => {
    const state = createGameState(1);
    state.cat.xp = CAT.xpThresholds.adult;
    updateAge(state);
    state.cat.yellCooldown = 6;
    const model = hudModel(state);
    expect(model.yellReady).toBe(false);
    expect(model.yellCooldown).toBeGreaterThan(0);
    expect(model.yellCooldown).toBeLessThanOrEqual(1);
  });
});
