/**
 * Экраны игры: меню настроек, «Волна N», выбор улучшения, победа, поражение.
 *
 * Модуль отвечает за то, что показать: какой экран открыт, какой у него
 * заголовок, какие карточки улучшений и какие пункты меню внутри, — и рисует
 * экран пиксельными спрайтами из `src/art/ui.ts`.
 *
 * Отдельного экрана паузы нет: кнопка паузы открывает меню настроек, где
 * первый пункт — «Вернуться» в партию.
 *
 * Пункты меню — настоящие элементы управления: по ним нажимают, они показывают
 * текущее значение и меняются по нажатию.
 *
 * Текст на экранах остаётся системным шрифтом: в картинках его нет.
 */
import type { DrawCtx } from '../render/draw';
import { drawSprite } from '../render/pixels';
import { panelSprite, buttonSprite, upgradeIconSprite, UPGRADE_IDS } from '../art/ui';
import type { UpgradeId } from '../art/ui';
import type { GameState } from '../core/state';
import type { UpgradeDef } from '../config/upgrades';
import type { DifficultyId } from '../config/difficulty';
import { difficultyName } from '../config/difficulty';
import { waveRoomName } from '../core/waves';
import { SCREEN } from '../config/screen';
import { PALETTE } from '../config/palette';

/** Какой экран открыт. */
export type ScreenId = 'none' | 'settings' | 'wave' | 'upgrade' | 'won' | 'lost';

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

/** Пункт меню: на него нажимают, он показывает значение. */
export interface ScreenOption {
  /** Идентификатор пункта: `start`, `resume`, `difficulty`, `sound` или `settings`. */
  id: string;
  /** Подпись пункта. */
  label: string;
  /** Текущее значение пункта; пустая строка — значения нет. */
  value: string;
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
  /** Пункты меню — только на экране настроек. */
  options: ScreenOption[];
  /** Надпись на главной кнопке; пустая строка — кнопки нет. */
  button: string;
  /** Показывать ли экран. */
  visible: boolean;
}

/** Значения, которые показывает экран настроек. */
export interface SettingsView {
  /** Выбранная сложность. */
  difficulty: DifficultyId;
  /** Включён ли звук. */
  sound: boolean;
}

/**
 * Экран настроек: сложность, звук и старт партии.
 *
 * Сложность переключается по нажатию по кругу, звук включается и выключается.
 *
 * У экрана два режима. Пока партии нет, первый пункт — «Старт»: он начинает
 * партию с выбранными настройками. Если партия идёт и в меню попали с кнопки
 * паузы, первый пункт — «Вернуться»: он закрывает меню и снимает партию с
 * паузы, а настройки, сменённые здесь, действуют на партию сразу.
 *
 * @param settings текущие настройки
 * @param inRun идёт ли партия: меняет первый пункт меню
 */
export function settingsScreen(settings: SettingsView, inRun = false): ScreenModel {
  const first: ScreenOption = inRun
    ? { id: 'resume', label: 'Вернуться', value: '' }
    : { id: 'start', label: 'Старт', value: '' };

  return {
    id: 'settings',
    title: 'GameCat',
    subtitle: inRun
      ? 'Партия стоит: настройки применятся к ней сразу'
      : 'Кот ест тех, кто ползёт к нему. Нажимай на врагов!',
    cards: [],
    options: [
      first,
      { id: 'difficulty', label: 'Сложность', value: difficultyName(settings.difficulty) },
      { id: 'sound', label: 'Звук', value: settings.sound ? 'Вкл' : 'Выкл' },
    ],
    button: '',
    visible: true,
  };
}

/**
 * Считает модель экрана по состоянию партии.
 *
 * Экран настроек считается отдельно (`settingsScreen`): он зависит не от
 * партии, а от настроек игрока. Отдельного экрана паузы нет: кнопка паузы
 * открывает меню настроек, а оттуда партия продолжается пунктом «Вернуться».
 *
 * @param state партия
 * @param offer предложенные улучшения
 */
export function screenModel(state: GameState, offer: readonly UpgradeDef[] = []): ScreenModel {
  switch (state.phase) {
    case 'intro':
      return {
        id: 'wave',
        title: `Волна ${state.wave.number}`,
        subtitle:
          state.wave.number === 1
            ? `${waveRoomName(state.wave.number)} · нажимай на врагов`
            : waveRoomName(state.wave.number),
        cards: [],
        options: [],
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
        options: [],
        button: '',
        visible: true,
      };

    case 'won':
      return {
        id: 'won',
        title: 'Победа!',
        subtitle: `Кот прошёл все ${state.wave.number} волн и съел ${state.stats.kills} врагов`,
        cards: [],
        options: [{ id: 'settings', label: 'Настройки', value: '' }],
        button: 'Ещё раз',
        visible: true,
      };

    case 'lost':
      return {
        id: 'lost',
        title: 'Поражение',
        subtitle: `Кот не дотянул до волны ${state.wave.number}`,
        cards: [],
        options: [{ id: 'settings', label: 'Настройки', value: '' }],
        button: 'Ещё раз',
        visible: true,
      };

    default:
      return {
        id: 'none',
        title: '',
        subtitle: '',
        cards: [],
        options: [],
        button: '',
        visible: false,
      };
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
  // Панель настроек по высоте трёх пунктов: пустое место под ними выглядело бы
  // как недорисованный экран.
  settings: { x: 40, y: 260, w: 460, h: 370 },
  wave: { x: 60, y: 770, w: 420, h: 130 },
  upgrade: { x: 30, y: 230, w: 480, h: 500 },
  won: { x: 50, y: 330, w: 440, h: 300 },
  lost: { x: 50, y: 330, w: 440, h: 300 },
};

/** Размер кнопки экрана в логических px. */
const BUTTON = { width: 158, height: 42 } as const;

/** Отступ иконки улучшения от края карточки, логические px. */
const CARD_ICON_PAD = 12;

/** Размер карточки улучшения и её отступы, логические px. */
const CARD = { height: 104, gap: 12, offsetX: 20, offsetY: 130 } as const;

/** Размер пункта меню и его отступы, логические px. */
const OPTION = { height: 56, gap: 12, offsetX: 20, offsetY: 130 } as const;

/** Что нажато на экране. */
export type ScreenHit =
  | { type: 'button' }
  | { type: 'card'; id: string }
  | { type: 'option'; id: string }
  | null;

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
 * Прямоугольник пункта меню по его номеру.
 *
 * @param model модель экрана
 * @param index номер пункта
 * @returns прямоугольник или null, если такого пункта нет
 */
export function screenOptionRect(model: ScreenModel, index: number): Box | null {
  if (!model.visible) return null;
  const box = SCREEN_BOXES[model.id];
  if (!box) return null;
  if (index < 0 || index >= model.options.length) return null;
  return optionRect(box, index);
}

/**
 * Прямоугольник пункта меню по его идентификатору.
 *
 * Ищет по имени (`start`, `difficulty`, `sound`), а не по номеру: иначе
 * добавление пункта в меню сдвинуло бы проверки в браузере.
 *
 * @param model модель экрана
 * @param id идентификатор пункта
 * @returns прямоугольник или null, если такого пункта нет
 */
export function screenOptionRectById(model: ScreenModel, id: string): Box | null {
  const index = model.options.findIndex((option) => option.id === id);
  if (index < 0) return null;
  return screenOptionRect(model, index);
}

/**
 * Прямоугольник пункта меню.
 *
 * @param box панель экрана
 * @param index номер пункта
 */
function optionRect(box: Box, index: number): Box {
  return {
    x: box.x + OPTION.offsetX,
    y: box.y + OPTION.offsetY + index * (OPTION.height + OPTION.gap),
    w: box.w - 40,
    h: OPTION.height,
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

  for (let index = 0; index < model.options.length; index++) {
    const rect = optionRect(box, index);
    if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
      return { type: 'option', id: model.options[index].id };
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

  if (model.options.length > 0) drawOptions(ctx, model, box);

  if (model.button) {
    const rect = buttonRect(box);
    drawSprite(ctx, buttonSprite(model.button, false, rect.w, rect.h), rect.x / 2, rect.y / 2);
    ctx.fillStyle = PALETTE.hud.text;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(model.button, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  }
}

/**
 * Пункты меню: подпись слева, текущее значение справа.
 *
 * Пункт нарисован кнопкой, поэтому на него видно, что на него нажимают. Значение
 * показано рядом с подписью, поэтому видно, что именно выбрано.
 */
function drawOptions(ctx: DrawCtx, model: ScreenModel, box: Box): void {
  model.options.forEach((option, index) => {
    const rect = optionRect(box, index);

    drawSprite(ctx, buttonSprite(option.label, false, rect.w, rect.h), rect.x / 2, rect.y / 2);

    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.hud.text;
    ctx.font = 'bold 20px system-ui, sans-serif';

    if (option.value) {
      // Подпись слева, значение справа: оба читаются с одного пункта.
      ctx.textAlign = 'left';
      ctx.fillText(option.label, rect.x + 18, rect.y + rect.h / 2 + 1);

      ctx.textAlign = 'right';
      ctx.fillText(option.value, rect.x + rect.w - 18, rect.y + rect.h / 2 + 1);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(option.label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
    }
  });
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
