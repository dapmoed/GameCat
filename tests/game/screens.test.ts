/**
 * Экраны игры. Раздел дизайна 6.8, бэклог B3.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import {
  screenModel,
  settingsScreen,
  screenHit,
  screenOptionRect,
  screenOptionRectById,
} from '../../src/game/screens';
import { offerUpgrades } from '../../src/core/upgrades';
import { startWave } from '../../src/core/waves';

describe('экраны', () => {
  it('до старта партии обычного экрана нет: партию начинает меню настроек', () => {
    const state = createGameState(1);
    const model = screenModel(state, false);
    expect(model.id).toBe('none');
    expect(model.visible).toBe(false);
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

describe('экран настроек', () => {
  it('показывает три пункта: старт, сложность и звук', () => {
    const model = settingsScreen({ difficulty: 'normal', sound: true });
    expect(model.id).toBe('settings');
    expect(model.visible).toBe(true);
    expect(model.options.map((option) => option.id)).toEqual(['start', 'difficulty', 'sound']);
  });

  it('показывает текущую сложность и состояние звука', () => {
    const model = settingsScreen({ difficulty: 'hard', sound: false });
    const difficulty = model.options.find((option) => option.id === 'difficulty');
    const sound = model.options.find((option) => option.id === 'sound');
    expect(difficulty?.value).toBe('Сложная');
    expect(sound?.value).toBe('Выкл');
  });

  it('нажатие на пункт попадает в его прямоугольник', () => {
    const model = settingsScreen({ difficulty: 'normal', sound: true });
    const rect = screenOptionRect(model, 1);
    expect(rect).not.toBeNull();
    const hit = screenHit(model, rect!.x + rect!.w / 2, rect!.y + rect!.h / 2);
    expect(hit).toEqual({ type: 'option', id: 'difficulty' });
  });

  it('нажатие мимо пунктов ни во что не попадает', () => {
    const model = settingsScreen({ difficulty: 'normal', sound: true });
    expect(screenHit(model, 5, 5)).toBeNull();
  });

  it('на финальном экране есть пункт «Настройки»', () => {
    const state = createGameState(1);
    state.phase = 'won';
    const model = screenModel(state, false);
    expect(model.options.map((option) => option.id)).toEqual(['settings']);
  });

  it('пункт ищется по идентификатору, а не по номеру', () => {
    const model = settingsScreen({ difficulty: 'normal', sound: true });
    const byId = screenOptionRectById(model, 'sound');
    const byIndex = screenOptionRect(model, 2);
    expect(byId).not.toBeNull();
    expect(byId).toEqual(byIndex);
  });

  it('неизвестный пункт не находится', () => {
    const model = settingsScreen({ difficulty: 'normal', sound: true });
    expect(screenOptionRectById(model, 'какого-то пункта')).toBeNull();
  });
});
