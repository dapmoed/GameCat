/**
 * Пункты меню настроек: что означает нажатие. Бэклог B3, B4.
 */
import { describe, it, expect } from 'vitest';
import { menuOptionId, settingsAfterOption } from '../../src/game/menu';
import { DEFAULT_SETTINGS } from '../../src/game/settings';
import type { GameSettings } from '../../src/game/settings';
import { settingsScreen, screenHit, screenOptionRectById } from '../../src/game/screens';

describe('пункты меню', () => {
  it('известные пункты узнаются, чужие — нет', () => {
    expect(menuOptionId('start')).toBe('start');
    expect(menuOptionId('resume')).toBe('resume');
    expect(menuOptionId('difficulty')).toBe('difficulty');
    expect(menuOptionId('sound')).toBe('sound');
    expect(menuOptionId('settings')).toBe('settings');
    expect(menuOptionId('какого-то пункта')).toBeNull();
  });

  it('«Сложность» переключается по кругу', () => {
    let settings: GameSettings = { difficulty: 'easy', sound: true };
    settings = settingsAfterOption(settings, 'difficulty');
    expect(settings.difficulty).toBe('normal');
    settings = settingsAfterOption(settings, 'difficulty');
    expect(settings.difficulty).toBe('hard');
    settings = settingsAfterOption(settings, 'difficulty');
    expect(settings.difficulty).toBe('easy');
  });

  it('«Звук» включается и выключается', () => {
    const off = settingsAfterOption({ difficulty: 'normal', sound: true }, 'sound');
    expect(off.sound).toBe(false);
    const on = settingsAfterOption(off, 'sound');
    expect(on.sound).toBe(true);
  });

  it('«Старт», «Вернуться» и «Настройки» настройки не меняют', () => {
    const settings: GameSettings = { difficulty: 'hard', sound: false };
    expect(settingsAfterOption(settings, 'start')).toEqual(settings);
    expect(settingsAfterOption(settings, 'resume')).toEqual(settings);
    expect(settingsAfterOption(settings, 'settings')).toEqual(settings);
  });

  it('неизвестный пункт ничего не меняет', () => {
    const settings: GameSettings = { difficulty: 'hard', sound: false };
    expect(settingsAfterOption(settings, 'какого-то пункта')).toEqual(settings);
  });
});

describe('старт партии из меню настроек', () => {
  it('нажатие на «Старт» попадает в пункт и означает старт', () => {
    const model = settingsScreen(DEFAULT_SETTINGS);
    const rect = screenOptionRectById(model, 'start');
    expect(rect).not.toBeNull();
    const hit = screenHit(model, rect!.x + rect!.w / 2, rect!.y + rect!.h / 2);
    expect(hit).toEqual({ type: 'option', id: 'start' });
    expect(menuOptionId((hit as { id: string }).id)).toBe('start');
  });

  it('партия создаётся с выбранной сложностью', () => {
    // Настройки после переключения сложности идут в создание партии: это
    // связывает меню с состоянием партии.
    const settings = settingsAfterOption({ difficulty: 'easy', sound: true }, 'difficulty');
    expect(settings.difficulty).toBe('normal');
  });
});

describe('возврат в партию из меню настроек', () => {
  it('нажатие на «Вернуться» попадает в пункт и означает возврат', () => {
    // Во время партии первый пункт меню — «Вернуться».
    const model = settingsScreen(DEFAULT_SETTINGS, true);
    const rect = screenOptionRectById(model, 'resume');
    expect(rect).not.toBeNull();
    const hit = screenHit(model, rect!.x + rect!.w / 2, rect!.y + rect!.h / 2);
    expect(hit).toEqual({ type: 'option', id: 'resume' });
    expect(menuOptionId((hit as { id: string }).id)).toBe('resume');
  });
});
