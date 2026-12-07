/**
 * Экраны игры. Раздел дизайна 6.8.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { screenModel } from '../../src/game/screens';
import { offerUpgrades } from '../../src/core/upgrades';
import { startWave } from '../../src/core/waves';

describe('экраны', () => {
  it('в меню показывается кнопка «Играть»', () => {
    const state = createGameState(1);
    const model = screenModel(state, false);
    expect(model.id).toBe('menu');
    expect(model.visible).toBe(true);
    expect(model.button).toBe('Играть');
  });

  it('перед волной показывается её номер', () => {
    const state = createGameState(1);
    startWave(state, 3);
    const model = screenModel(state, false);
    expect(model.id).toBe('wave');
    expect(model.title).toContain('3');
  });

  it('на паузе показывается экран паузы', () => {
    const state = createGameState(1);
    startWave(state, 1);
    state.phase = 'fight';
    const model = screenModel(state, true);
    expect(model.id).toBe('pause');
    expect(model.button).toBe('Продолжить');
  });

  it('после волны показываются три улучшения', () => {
    const state = createGameState(1);
    state.phase = 'upgrade';
    const offer = offerUpgrades(state);
    const model = screenModel(state, false, offer);
    expect(model.id).toBe('upgrade');
    expect(model.cards).toHaveLength(3);
    expect(model.cards[0].name.length).toBeGreaterThan(0);
  });

  it('победа и поражение показывают итог', () => {
    const state = createGameState(1);
    state.phase = 'won';
    expect(screenModel(state, false).id).toBe('won');
    state.phase = 'lost';
    expect(screenModel(state, false).id).toBe('lost');
  });

  it('в бою экрана нет', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const model = screenModel(state, false);
    expect(model.visible).toBe(false);
  });
});
