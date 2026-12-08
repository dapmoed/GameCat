/**
 * Хранилище игры: `localStorage` браузера. Бэклог B2, B3.
 *
 * Ключи хранилища начинаются с префикса игры, чтобы не мешать чужим данным на
 * той же странице. Если хранилище недоступно — приватный режим или запрет на
 * хранение, — чтение отдаёт значения по умолчанию, а запись молча ничего не
 * делает: игра от этого не ломается.
 */

/** Префикс ключей игры в хранилище. */
export const STORAGE_PREFIX = 'gamecat.';

/**
 * Хранилище, как у `localStorage`.
 *
 * Модуль работает и без браузера: тогда данные не сохраняются, но игра
 * работает.
 */
export interface GameStorage {
  /** Читает значение по ключу. */
  getItem(key: string): string | null;
  /** Записывает значение по ключу. */
  setItem(key: string, value: string): void;
  /** Удаляет значение по ключу; без него запись обнуляется сама. */
  removeItem?(key: string): void;
}

/**
 * Хранилище в браузере: `localStorage`, если он доступен.
 *
 * Обращение к `localStorage` может бросить ошибку само по себе — приватный
 * режим запрещает его, — поэтому оно в try/catch.
 */
export function browserStorage(): GameStorage | null {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return null;
    return storage;
  } catch {
    return null;
  }
}
