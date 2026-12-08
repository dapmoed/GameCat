/**
 * Рекорд: хранение между партиями. Бэклог B2.
 */
import { describe, it, expect } from 'vitest';
import { NO_RECORD, RECORD_KEY, clearRecord, loadRecord, saveRecord } from '../../src/game/record';
import type { GameStorage } from '../../src/game/storage';

/** Хранилище в памяти: проверки не трогают настоящий localStorage. */
function memoryStorage(initial: Record<string, string> = {}): GameStorage & {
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
    removeItem(key: string): void {
      delete data[key];
    },
  };
}

describe('рекорд', () => {
  it('без хранилища рекорда нет, и игра не падает', () => {
    expect(loadRecord(null)).toBe(NO_RECORD);
    expect(() => saveRecord(100, null)).not.toThrow();
    expect(() => clearRecord(null)).not.toThrow();
  });

  it('рекорд сохраняется и читается обратно', () => {
    const storage = memoryStorage();
    saveRecord(1234, storage);
    expect(storage.data[RECORD_KEY]).toBeDefined();
    expect(loadRecord(storage)).toBe(1234);
  });

  it('пустое хранилище даёт отсутствие рекорда', () => {
    expect(loadRecord(memoryStorage())).toBe(NO_RECORD);
  });

  it('испорченный рекорд не ломает запуск', () => {
    expect(loadRecord(memoryStorage({ [RECORD_KEY]: 'не число' }))).toBe(NO_RECORD);
    expect(loadRecord(memoryStorage({ [RECORD_KEY]: '-5' }))).toBe(NO_RECORD);
  });

  it('рекорд обнуляется по явному действию', () => {
    const storage = memoryStorage();
    saveRecord(900, storage);
    clearRecord(storage);
    expect(loadRecord(storage)).toBe(NO_RECORD);
  });

  it('запрещённое хранилище не роняет игру', () => {
    const broken: GameStorage = {
      getItem(): string | null {
        throw new Error('хранилище недоступно');
      },
      setItem(): void {
        throw new Error('хранилище недоступно');
      },
      removeItem(): void {
        throw new Error('хранилище недоступно');
      },
    };
    expect(loadRecord(broken)).toBe(NO_RECORD);
    expect(() => saveRecord(100, broken)).not.toThrow();
    expect(() => clearRecord(broken)).not.toThrow();
  });
});
