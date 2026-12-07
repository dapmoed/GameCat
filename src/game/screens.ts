/**
 * Экраны игры: меню, «Волна N», выбор улучшения, пауза, победа, поражение.
 *
 * Модуль отвечает за то, что показать: какой экран открыт, какой у него
 * заголовок и какие карточки улучшений внутри, — и рисует экран пиксельными
 * спрайтами из `src/art/ui.ts`.
 *
 * Текст на экранах остаётся системным шрифтом: в картинках его нет.
 */
import type { DrawCtx } from '../render/draw';
import { drawSprite } from '../render/pixels';
import { panelSprite, buttonSprite, upgradeIconSprite, UPGRADE_IDS } from '../art/ui';
import type { UpgradeId } from '../art/ui';
import type { GameState } from '../core/state';
import type { UpgradeDef } from '../config/upgrades';
import { waveRoomName } from '../core/waves';
import { SCREEN } from '../config/screen';
import { PALETTE } from '../config/palette';

/** Какой экран открыт. */
export type ScreenId = 'none' | 'menu' | 'wave' | 'upgrade' | 'pause' | 'won' | 'lost';

/** Карточка улучшения на экране выбора. */
export interface UpgradeCard {
  /** Идентификатор улучшения. */
  id: string;
  /** Иконка улучшения: спрайт из `src/art/ui.ts`. */
  icon: UpgradeId;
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
          icon: upgradeIconId(upgrade.id),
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

/* ─────────────────────────── ОТРИСОВКА ЭКРАНОВ ─────────────────────────── */

/** Прямоугольник на экране, логические px. */
export interface Box {
  /** Левый край. */
  x: number;
  /** Верхний край. */
  y: number;
  /** Ширина. */
  w: number;
  /** Высота. */
  h: number;
}

/**
 * Раскладка панелей экранов.
 *
 * Все панели светлые, с тёмной пиксельной рамкой — тем же спрайтом, что и
 * панели в шкалах. Объявление волны стоит внизу: кот и поле остаются видны.
 */
const SCREEN_BOXES: Partial<Record<ScreenId, Box>> = {
  menu: { x: 50, y: 320, w: 440, h: 320 },
  wave: { x: 60, y: 770, w: 420, h: 130 },
  upgrade: { x: 30, y: 230, w: 480, h: 500 },
  pause: { x: 50, y: 360, w: 440, h: 240 },
  won: { x: 50, y: 360, w: 440, h: 240 },
  lost: { x: 50, y: 360, w: 440, h: 240 },
};

/** Размер кнопки экрана в логических px. */
const BUTTON = { width: 158, height: 42 } as const;

/** Отступ иконки улучшения от края карточки, логические px. */
const CARD_ICON_PAD = 12;

/** Размер карточки улучшения и её отступы, логические px. */
const CARD = { height: 104, gap: 12, offsetX: 20, offsetY: 130 } as const;

/** Что нажато на экране. */
export type ScreenHit = { type: 'button' } | { type: 'card'; id: string } | null;

/**
 * Прямоугольник главной кнопки экрана.
 *
 * @param box панель экрана
 */
function buttonRect(box: Box): Box {
  return {
    x: box.x + (box.w - BUTTON.width) / 2,
    y: box.y + box.h - BUTTON.height - 24,
    w: BUTTON.width,
    h: BUTTON.height,
  };
}

/**
 * Прямоугольник главной кнопки текущего экрана.
 *
 * Нужен проверкам в браузере: нажать можно только по нарисованной кнопке, и
 * скрипт должен знать её координаты, а не угадывать.
 *
 * @param model модель экрана
 * @returns прямоугольник или null, если кнопки нет
 */
export function screenButtonRect(model: ScreenModel): Box | null {
  if (!model.visible || !model.button) return null;
  const box = SCREEN_BOXES[model.id];
  if (!box) return null;
  return buttonRect(box);
}

/**
 * Прямоугольник карточки улучшения по её номеру.
 *
 * @param model модель экрана
 * @param index номер карточки
 * @returns прямоугольник или null, если такой карточки нет
 */
export function screenCardRect(model: ScreenModel, index: number): Box | null {
  if (!model.visible) return null;
  const box = SCREEN_BOXES[model.id];
  if (!box) return null;
  if (index < 0 || index >= model.cards.length) return null;
  return cardRect(box, index);
}

/**
 * Прямоугольник карточки улучшения.
 *
 * @param box панель экрана
 * @param index номер карточки
 */
function cardRect(box: Box, index: number): Box {
  return {
    x: box.x + CARD.offsetX,
    y: box.y + CARD.offsetY + index * (CARD.height + CARD.gap),
    w: box.w - 40,
    h: CARD.height,
  };
}

/**
 * Что нажато на экране.
 *
 * Экран рисуется на холсте, поэтому и нажатия считаются по холсту: тот же
 * прямоугольник, что и у картинки.
 *
 * @param model модель экрана
 * @param x точка нажатия по X, логические px
 * @param y точка нажатия по Y, логические px
 */
export function screenHit(model: ScreenModel, x: number, y: number): ScreenHit {
  if (!model.visible) return null;
  const box = SCREEN_BOXES[model.id];
  if (!box) return null;

  if (model.button) {
    const rect = buttonRect(box);
    if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
      return { type: 'button' };
    }
  }

  for (let index = 0; index < model.cards.length; index++) {
    const rect = cardRect(box, index);
    if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
      return { type: 'card', id: model.cards[index].id };
    }
  }

  return null;
}

/**
 * Иконка улучшения по его id.
 *
 * У всех улучшений есть своя иконка; если id неизвестен, берётся первая.
 *
 * @param id улучшение
 */
export function upgradeIconId(id: string): UpgradeId {
  const known = UPGRADE_IDS as readonly string[];
  return known.includes(id) ? (id as UpgradeId) : UPGRADE_IDS[0];
}

/**
 * Рисует экран игры: панель, заголовок, подпись, карточки улучшений и кнопку.
 *
 * Экран закрывает поле, но не игру: под ним партия стоит, пока игрок читает.
 */
export function drawScreen(ctx: DrawCtx, model: ScreenModel): void {
  if (!model.visible) return;
  const box = SCREEN_BOXES[model.id];
  if (!box) return;

  // Затемнение поля: экран читается поверх любой комнаты.
  ctx.fillStyle = 'rgba(18, 16, 14, 0.66)';
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);

  drawSprite(ctx, panelSprite(box.w, box.h), box.x / 2, box.y / 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = PALETTE.hud.text;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(model.title, box.x + box.w / 2, box.y + 44);

  ctx.font = '16px system-ui, sans-serif';
  const lines = wrapText(ctx, model.subtitle, box.w - 60);
  const subtitleY = model.id === 'wave' ? box.y + 92 : box.y + 82;
  lines.slice(0, 3).forEach((line, index) => {
    ctx.fillText(line, box.x + box.w / 2, subtitleY + index * 24);
  });

  if (model.cards.length > 0) drawUpgradeCards(ctx, model, box);

  if (model.button) {
    const rect = buttonRect(box);
    drawSprite(ctx, buttonSprite(model.button, false, rect.w, rect.h), rect.x / 2, rect.y / 2);
    ctx.fillStyle = PALETTE.hud.text;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(model.button, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  }
}

/**
 * Карточки улучшений: иконка, название, описание и уровень.
 */
function drawUpgradeCards(ctx: DrawCtx, model: ScreenModel, box: Box): void {
  model.cards.forEach((card, index) => {
    const rect = cardRect(box, index);
    drawSprite(ctx, panelSprite(rect.w, rect.h), rect.x / 2, rect.y / 2);

    // Иконка улучшения слева, подписи — справа от неё.
    drawSprite(ctx, upgradeIconSprite(card.icon), (rect.x + CARD_ICON_PAD) / 2, (rect.y + 16) / 2);

    const textX = rect.x + CARD_ICON_PAD + 34;
    const textWidth = rect.w - CARD_ICON_PAD - 34 - CARD_ICON_PAD;

    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.hud.text;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(card.name, textX, rect.y + 28);

    // Описание переносится по ширине карточки: длинные строки вылезали за
    // край панели и обрезались.
    ctx.font = '14px system-ui, sans-serif';
    const lines = wrapText(ctx, card.description, textWidth);
    lines.slice(0, 2).forEach((line, lineIndex) => {
      ctx.fillText(line, textX, rect.y + 54 + lineIndex * 20);
    });

    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(
      `уровень ${card.level} из ${card.maxLevel}`,
      textX,
      rect.y + (lines.length > 1 ? 92 : 80),
    );
  });
}

/** Разбивает текст на строки по ширине. */
function wrapText(ctx: DrawCtx, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}
