/**
 * Экраны игры: меню, «Волна N», выбор улучшения, пауза, победа, поражение.
 *
 * Модуль отвечает только за то, что показать: какой экран открыт, какой у него
 * заголовок и какие карточки улучшений внутри. Разметку рисует приложение.
 */
import type { GameState } from '../core/state';
import type { UpgradeDef } from '../config/upgrades';
import { waveRoomName } from '../core/waves';

/** Какой экран открыт. */
export type ScreenId = 'none' | 'menu' | 'wave' | 'upgrade' | 'pause' | 'won' | 'lost';

/** Карточка улучшения на экране выбора. */
export interface UpgradeCard {
  /** Идентификатор улучшения. */
  id: string;
  /** Название. */
  name: string;
  /** Что даёт уровень. */
  description: string;
  /** Нынешний уровень. */
  level: number;
  /** Максимальный уровень. */
  maxLevel: number;
}

/** Что показывать на экране. */
export interface ScreenModel {
  /** Какой экран. */
  id: ScreenId;
  /** Заголовок. */
  title: string;
  /** Подзаголовок или итоги партии. */
  subtitle: string;
  /** Карточки улучшений — только на экране улучшения. */
  cards: UpgradeCard[];
  /** Надпись на главной кнопке; пустая строка — кнопки нет. */
  button: string;
  /** Показывать ли экран. */
  visible: boolean;
}

/** Считает модель экрана по состоянию партии. */
export function screenModel(
  state: GameState,
  paused: boolean,
  offer: readonly UpgradeDef[] = [],
): ScreenModel {
  if (paused) {
    return {
      id: 'pause',
      title: 'Пауза',
      subtitle: 'Кот ждёт, когда вы вернётесь',
      cards: [],
      button: 'Продолжить',
      visible: true,
    };
  }

  switch (state.phase) {
    case 'menu':
      return {
        id: 'menu',
        title: 'GameCat',
        subtitle: 'Кот ест тех, кто ползёт к нему. Нажимай на врагов!',
        cards: [],
        button: 'Играть',
        visible: true,
      };

    case 'intro':
      return {
        id: 'wave',
        title: `Волна ${state.wave.number}`,
        subtitle:
          state.wave.number === 1
            ? `${waveRoomName(state.wave.number)} · нажимай на врагов`
            : waveRoomName(state.wave.number),
        cards: [],
        button: '',
        visible: true,
      };

    case 'upgrade':
      return {
        id: 'upgrade',
        title: 'Волна пройдена',
        subtitle: 'Выбери улучшение',
        cards: offer.map((upgrade) => ({
          id: upgrade.id,
          name: upgrade.name,
          description: upgrade.description,
          level: state.upgrades[upgrade.id] ?? 0,
          maxLevel: upgrade.maxLevel,
        })),
        button: '',
        visible: true,
      };

    case 'won':
      return {
        id: 'won',
        title: 'Победа!',
        subtitle: `Кот прошёл все ${state.wave.number} волн и съел ${state.stats.kills} врагов`,
        cards: [],
        button: 'Ещё раз',
        visible: true,
      };

    case 'lost':
      return {
        id: 'lost',
        title: 'Поражение',
        subtitle: `Кот не дотянул до волны ${state.wave.number}`,
        cards: [],
        button: 'Ещё раз',
        visible: true,
      };

    default:
      return { id: 'none', title: '', subtitle: '', cards: [], button: '', visible: false };
  }
}
