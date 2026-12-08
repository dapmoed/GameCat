/**
 * Настройки игрока: сложность и звук. Бэклог B3.
 *
 * Настройки живут в `localStorage` под ключом с префиксом игры и переживают
 * перезагрузку страницы. Если хранилище недоступно — приватный режим или
 * запрет на хранение, — игра всё равно запускается: чтение отдаёт значения по
 * умолчанию, а запись молча ничего не делает.
 */
import type { DifficultyId } from '../config/difficulty';
import { DEFAULT_DIFFICULTY } from '../config/difficulty';
import { DIFFICULTY } from '../config/difficulty';

/** Настройки игрока. */
export interface GameSettings {
  /** Сложность партии: выбирается перед стартом. */
  difficulty: DifficultyId;
  /** Включён ли звук. */
  sound: boolean;
}

/** Префикс ключей игры в хранилище. */
export const STORAGE_PREFIX = 'gamecat.';

/** Ключ настроек в хранилище. */
export const SETTINGS_KEY = `${STORAGE_PREFIX}settings`;

/** Настройки по умолчанию: обычная сложность, звук включён. */
export const DEFAULT_SETTINGS: GameSettings = {
  difficulty: DEFAULT_DIFFICULTY,
  sound: true,
};

/**
 * Хранилище, как у `localStorage`.
 *
 * Модуль работает и без браузера: тогда настройки не сохраняются, но игра
 * работает.
 */
export interface SettingsStorage {
  /** Читает значение по ключу. */
  getItem(key: string): string | null;
  /** Записывает значение по ключу. */
  setItem(key: string, value: string): void;
}

/** Хранилище в браузере: `localStorage`, если он доступен. */
function browserStorage(): SettingsStorage | null {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return null;
    return storage;
  } catch {
    // Приватный режим может бросить ошибку уже при обращении к localStorage.
    return null;
  }
}

/**
 * Читает настройки из хранилища.
 *
 * Любое испорченное или незнакомое значение заменяется значением по
 * умолчанию: настройки не должны ломать запуск игры.
 *
 * @param storage хранилище; по умолчанию — `localStorage` браузера
 */
export function loadSettings(storage: SettingsStorage | null = browserStorage()): GameSettings {
  if (!storage) return { ...DEFAULT_SETTINGS };

  let raw: string | null = null;
  try {
    raw = storage.getItem(SETTINGS_KEY);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
  if (!raw) return { ...DEFAULT_SETTINGS };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
  if (typeof parsed !== 'object' || parsed === null) return { ...DEFAULT_SETTINGS };

  const record = parsed as Partial<Record<string, unknown>>;
  return {
    difficulty: parseDifficulty(record.difficulty),
    sound: typeof record.sound === 'boolean' ? record.sound : DEFAULT_SETTINGS.sound,
  };
}

/**
 * Записывает настройки в хранилище.
 *
 * Если хранилище недоступно, запись просто не происходит: это не ошибка игры.
 *
 * @param settings настройки
 * @param storage хранилище; по умолчанию — `localStorage` браузера
 */
export function saveSettings(
  settings: GameSettings,
  storage: SettingsStorage | null = browserStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Хранилище запрещает запись или переполнено: игра продолжает работать.
  }
}

/**
 * Сложность из настроек: незнакомая заменяется обычной.
 *
 * @param value значение из хранилища
 */
function parseDifficulty(value: unknown): DifficultyId {
  if (typeof value !== 'string') return DEFAULT_DIFFICULTY;
  return value in DIFFICULTY ? (value as DifficultyId) : DEFAULT_DIFFICULTY;
}
