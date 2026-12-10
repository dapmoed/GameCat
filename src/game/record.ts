/**
 * Рекорд игры: лучший результат между партиями. Бэклог B2.
 *
 * Рекорд лежит в `localStorage` под ключом с префиксом игры. Если хранилище
 * недоступно, рекорд живёт только в текущей партии: игра работает без ошибок,
 * просто рекорд не переживает перезагрузку.
 */
import { STORAGE_PREFIX } from './storage';
import type { GameStorage } from './storage';
import { browserStorage } from './storage';

/** Ключ рекорда в хранилище. */
export const RECORD_KEY = `${STORAGE_PREFIX}record-hidden-items-v1`;

/** Рекорд, когда его ещё нет. */
export const NO_RECORD = 0;

/**
 * Читает рекорд из хранилища.
 *
 * Любое испорченное или незнакомое значение считается отсутствием рекорда:
 * рекорд не должен ломать запуск игры.
 *
 * @param storage хранилище; по умолчанию — `localStorage` браузера
 */
export function loadRecord(storage: GameStorage | null = browserStorage()): number {
  if (!storage) return NO_RECORD;

  let raw: string | null = null;
  try {
    raw = storage.getItem(RECORD_KEY);
  } catch {
    return NO_RECORD;
  }
  if (!raw) return NO_RECORD;

  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return NO_RECORD;
  return Math.floor(value);
}

/**
 * Записывает рекорд в хранилище.
 *
 * Если хранилище недоступно, запись просто не происходит: это не ошибка игры.
 *
 * @param record лучший результат
 * @param storage хранилище; по умолчанию — `localStorage` браузера
 */
export function saveRecord(record: number, storage: GameStorage | null = browserStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(RECORD_KEY, String(Math.max(0, Math.floor(record))));
  } catch {
    // Хранилище запрещает запись или переполнено: игра продолжает работать.
  }
}

/**
 * Обнуляет рекорд.
 *
 * Рекорд стирается только по явному действию игрока: новая партия его не
 * трогает.
 *
 * @param storage хранилище; по умолчанию — `localStorage` браузера
 */
export function clearRecord(storage: GameStorage | null = browserStorage()): void {
  if (!storage) return;
  try {
    // Если удаления нет, рекорд просто обнуляется записью нуля.
    if (storage.removeItem) storage.removeItem(RECORD_KEY);
    else storage.setItem(RECORD_KEY, String(NO_RECORD));
  } catch {
    // Хранилище запрещает запись: рекорд просто не изменится.
  }
}
