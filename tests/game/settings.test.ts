/**
 * Настройки игрока: чтение и запись. Бэклог B3.
 */
import { describe, it, expect } from 'vitest';
import {
  DEFAULT_SETTINGS,
  SETTINGS_KEY,
  loadSettings,
  saveSettings,
} from '../../src/game/settings';
import type { SettingsStorage } from '../../src/game/settings';

/** Хранилище в памяти: проверки не трогают настоящий localStorage. */
function memoryStorage(initial: Record<string, string> = {}): SettingsStorage & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem(key: string): string | null {
      return key in data ? data[key] : null;
    },
    setItem(key: string, value: string): void {
      data[key] = value;
    },
  };
}

describe('настройки игрока', () => {
  it('без хранилища игра работает с настройками по умолчанию', () => {
    const settings = loadSettings(null);
    expect(settings).toEqual(DEFAULT_SETTINGS);
    expect(settings.difficulty).toBe('normal');
    expect(settings.sound).toBe(true);
  });

  it('настройки сохраняются и читаются обратно', () => {
    const storage = memoryStorage();
    saveSettings({ difficulty: 'hard', sound: false }, storage);
    expect(storage.data[SETTINGS_KEY]).toBeDefined();

    const loaded = loadSettings(storage);
    expect(loaded.difficulty).toBe('hard');
    expect(loaded.sound).toBe(false);
  });

  it('пустое хранилище даёт настройки по умолчанию', () => {
    expect(loadSettings(memoryStorage())).toEqual(DEFAULT_SETTINGS);
  });

  it('испорченные настройки не ломают запуск', () => {
    const storage = memoryStorage({ [SETTINGS_KEY]: 'не json' });
    expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
  });

  it('незнакомая сложность заменяется обычной', () => {
    const storage = memoryStorage({
      [SETTINGS_KEY]: JSON.stringify({ difficulty: 'impossible', sound: false }),
    });
    const settings = loadSettings(storage);
    expect(settings.difficulty).toBe('normal');
    expect(settings.sound).toBe(false);
  });

  it('неизвестные поля игнорируются', () => {
    const storage = memoryStorage({
      [SETTINGS_KEY]: JSON.stringify({ difficulty: 'easy', sound: true, extra: 1 }),
    });
    expect(loadSettings(storage)).toEqual({ difficulty: 'easy', sound: true });
  });

  it('запрещённое хранилище не роняет игру', () => {
    const broken: SettingsStorage = {
      getItem(): string | null {
        throw new Error('хранилище недоступно');
      },
      setItem(): void {
        throw new Error('хранилище недоступно');
      },
    };
    expect(loadSettings(broken)).toEqual(DEFAULT_SETTINGS);
    expect(() => saveSettings({ difficulty: 'hard', sound: false }, broken)).not.toThrow();
  });

  it('запись без хранилища ничего не делает и не падает', () => {
    expect(() => saveSettings({ difficulty: 'hard', sound: false }, null)).not.toThrow();
  });
});
