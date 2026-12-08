/**
 * Пункты меню настроек: что означает нажатие. Бэклог B3.
 *
 * Решение вынесено из приложения в отдельный модуль: пункт «Старт» и
 * переключатели сложности и звука должны быть проверяемы без браузера — `App`
 * живёт в DOM и без него не поднимается.
 *
 * Нажатие меняет только настройки. Саму партию начинает приложение: ядро о
 * настройках не знает.
 */
import type { GameSettings } from './settings';
import { nextDifficulty } from '../config/difficulty';

/** Что означает пункт меню. */
export type MenuOptionId = 'start' | 'difficulty' | 'sound' | 'settings';

/**
 * Что означает нажатие на пункт.
 *
 * Неизвестный пункт ничего не делает: лишний пункт в экране не должен ломать
 * нажатие.
 *
 * @param id идентификатор пункта
 */
export function menuOptionId(id: string): MenuOptionId | null {
  switch (id) {
    case 'start':
    case 'difficulty':
    case 'sound':
    case 'settings':
      return id;
    default:
      return null;
  }
}

/**
 * Настройки после нажатия на пункт.
 *
 * «Сложность» переключается по кругу, «Звук» — включивается и выключается.
 * Пункты «Старт» и «Настройки» настройки не меняют: они только начинают партию
 * и открывают меню.
 *
 * @param settings текущие настройки
 * @param id идентификатор пункта
 * @returns новые настройки; те же самые, если пункт ничего не меняет
 */
export function settingsAfterOption(settings: GameSettings, id: string): GameSettings {
  switch (menuOptionId(id)) {
    case 'difficulty':
      return { ...settings, difficulty: nextDifficulty(settings.difficulty) };
    case 'sound':
      return { ...settings, sound: !settings.sound };
    default:
      return settings;
  }
}
