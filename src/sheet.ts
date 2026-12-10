/**
 * Лист образцов: вся внешность игры на одной странице.
 *
 * Модуль чистый: рисует в переданном контексте и ничего не знает о DOM.
 * Страница `sheet.html` отвечает за холст, кнопки звуков и цикл анимации.
 *
 * Лист состоит из четырёх секций с русскими подписями:
 *
 * 1. «Кот» — четыре возраста и семь поз.
 * 2. «Враги» — восемь типов и их оглушённый вид.
 * 3. «Комнаты» — три комнаты такими, какими их видит игрок, кот в середине.
 * 4. «Предметы и обманки» — предметы комнаты вперемешку с её обманками.
 *
 * Числа раскладки — размеры листа, а не числа игры: числа игры лежат в
 * `src/config/`.
 *
 * Две особенности рисунка комнаты задают всю вёрстку:
 *
 * - Комната показывается ровно так, как игрок её видит: в рамке 540×960, с
 *   обрезкой по краям экрана. Поэтому в секции «Комнаты» комнаты уменьшены и
 *   стоят рядом, а не вылезают друг на друга.
 * - Полоса пола в секции «Предметы и обманки» взята из комнаты один к одному:
 *   логические координаты те же, что в игре, поэтому предметы на полосе
 *   выглядят ровно так же, как в игре. Рамка полосы обрезает всё, что в неё
 *   не попало.
 */
import type { DrawCtx } from './render/draw';
import { drawCat } from './render/cat';
import { CAT_POSES } from './render/cat';
import type { CatPose } from './render/cat';
import { drawEnemy } from './render/enemies';
import { ENEMY_KINDS } from './config/enemies';
import { ENEMIES } from './config/enemies';
import { drawRoom, drawDecoy, DECOY_VARIANTS } from './render/rooms';
import { drawItem } from './render/items';
import { ITEMS } from './config/items';
import type { ItemKind } from './config/items';
import { ROOM_IDS } from './config/rooms';
import { ROOM_NAMES } from './config/rooms';
import type { RoomId } from './config/rooms';
import { STAGE_ORDER } from './config/cat';
import type { CatAge } from './config/cat';
import { PALETTE } from './config/palette';
import { SCREEN } from './config/screen';
import { drawSprite } from './render/pixels';
import { panelSprite, abilityIconSprite } from './art/ui';

/** Размер листа в логических пикселях. */
export const SHEET = { width: 1080, height: 1900 } as const;

/** Русские названия возрастов кота. */
const AGE_NAMES: Record<CatAge, string> = {
  kitten: 'Котёнок',
  teen: 'Подросток',
  adult: 'Взрослый',
  senior: 'Пожилой',
};

/** Русские названия поз кота. */
const POSE_NAMES: Record<CatPose, string> = {
  sit: 'Сидит',
  pounce: 'Прыжок',
  bite: 'Укус',
  yell: 'Мяу',
  laser: 'Лазер',
  hurt: 'Ранение',
  sad: 'Грусть',
};

/** Логический размер комнаты: как в игре, из `SCREEN`. */
const ROOM_W = SCREEN.width;
const ROOM_H = SCREEN.height;

/** Раскладка секции «Кот». */
const CAT_GRID_X = 130;
const CAT_GRID_TOP = 156;
const CAT_COL_W = 132;
const CAT_ROW_H = 92;
const CAT_SCALE = 0.72;

/**
 * Рамки секций листа: пиксельные панели вокруг каждой секции.
 *
 * Панель того же цвета, что и лист, поэтому видны только её тёмный контур и
 * нижняя кромка. Рамки заданы явно, чтобы секции не наезжали друг на друга.
 */
const SECTION_FRAMES = [
  { x: 16, y: 90, w: 1048, h: 452 },
  { x: 16, y: 548, w: 1048, h: 272 },
  { x: 16, y: 830, w: 1048, h: 558 },
  { x: 16, y: 1394, w: 1048, h: 476 },
] as const;

/**
 * Позы кота, у которых есть своя способность: рядом с подписью стоит иконка.
 *
 * Иконка показывает, какая именно способность за позой: мяу — это крик,
 * лазер — это лазерный взгляд.
 */
const POSE_ABILITIES: Partial<Record<CatPose, 'yell' | 'laser'>> = {
  yell: 'yell',
  laser: 'laser',
};

/** Раскладка секции «Враги». */
const ENEMY_GRID_X = 30;
const ENEMY_GRID_TOP = 588;
const ENEMY_COL_W = 255;
const ENEMY_CELL_W = 240;
const ENEMY_SCALE = 0.8;
/** Высота первого ряда врагов: второй ряд ниже, там крыса, она вдвое выше мыши. */
const ENEMY_ROW_H = 104;
/** Смещение спрайта от начала ряда: первый ряд — обычные враги, второй — крыса. */
const ENEMY_SPRITE_DY = 76;
const ENEMY_SPRITE_DY_ROW2 = 88;

/** Раскладка секции «Комнаты». */
const ROOM_TOP = 875;
const ROOM_SCALE = 0.5;
const ROOM_XS = [60, 400, 700];

/**
 * Раскладка секции «Предметы и обманки».
 *
 * Полоса пола взята из комнаты один к одному: логические координаты те же,
 * что в игре, поэтому предметы на полосе выглядят ровно так же, как в игре.
 * Рамка полосы обрезает всё, что в неё не попало.
 *
 * Рисунок комнаты выходит за свои логические границы: щели плитки, трещины и
 * волокна досок уходят вбок. Поэтому полосы берут не из середины комнаты, а
 * из чистого пола, и каждая полоса рисуется от своей точки отсчёта.
 */
const ITEM_STRIP_X = 40;
const ITEM_STRIP_W = SCREEN.width;
const ITEM_STRIP_H = 110;
/** Точка отсчёта комнаты для всех полос: верх полосы минус её место в комнате. */
const ITEM_ROOM_ORIGIN_Y = 890;
/** Где в комнате начинается полоса: кухня — плитка, кладовая — бетон, чердак — доски. */
const ITEM_BANDS: readonly { room: RoomId; cropY: number }[] = [
  { room: 'kitchen', cropY: 560 },
  { room: 'pantry', cropY: 700 },
  { room: 'attic', cropY: 830 },
];

/**
 * Места слотов полосы в логических координатах комнаты: под ними свободный
 * пол, а не мебель. У каждой комнаты свои места и своё число слотов в ряду.
 */
const ITEM_POSITIONS: Record<RoomId, readonly { x: number; y: number }[]> = {
  kitchen: [
    { x: 130, y: 585 },
    { x: 240, y: 585 },
    { x: 350, y: 585 },
    { x: 460, y: 585 },
    { x: 130, y: 645 },
    { x: 240, y: 645 },
    { x: 350, y: 645 },
  ],
  pantry: [
    { x: 150, y: 725 },
    { x: 250, y: 725 },
    { x: 350, y: 725 },
    { x: 150, y: 785 },
    { x: 250, y: 785 },
    { x: 350, y: 785 },
    { x: 450, y: 785 },
  ],
  attic: [
    { x: 190, y: 855 },
    { x: 290, y: 855 },
    { x: 390, y: 855 },
    { x: 480, y: 855 },
    { x: 190, y: 915 },
    { x: 290, y: 915 },
    { x: 390, y: 915 },
    { x: 480, y: 915 },
  ],
};

/**
 * Порядок типов в полосе: предмет или обманка. Для каждой комнаты свой
 * порядок, и ни в одном нет правила, по которому тип читается по позиции:
 * не чередование, не «предметы в начале», и предметов не столько же, сколько
 * обманок. Порядок зашит в текст, поэтому он одинаковый от запуска к запуску.
 */
const ITEM_ORDER: Record<RoomId, readonly SheetSlotKind[]> = {
  kitchen: ['item', 'decoy', 'item', 'decoy', 'decoy', 'item', 'item'],
  pantry: ['decoy', 'item', 'decoy', 'item', 'item', 'decoy', 'item'],
  attic: ['item', 'item', 'decoy', 'decoy', 'item', 'decoy', 'item', 'item'],
};

/** Что стоит в слоте полосы предметов. */
export type SheetSlotKind = 'item' | 'decoy';

/** Слот полосы предметов: что в нём нарисовано и где. */
export interface SheetSlot {
  /** Что стоит в слоте: предмет или обманка. */
  kind: SheetSlotKind;
  /** Предмет, если в слоте предмет. */
  item?: ItemKind;
  /** Номер вида обманки, если в слоте обманка. */
  decoy?: number;
  /** Место слота в логических координатах комнаты. */
  x: number;
  /** Место слота по вертикали в логических координатах комнаты. */
  y: number;
}

/**
 * Раскладка полосы предметов и обманок для комнаты: что стоит в каждом слоте
 * и где. Функция чистая и детерминированная: один и тот же результат при
 * любом числе вызовов.
 *
 * В полосе показан каждый предмет комнаты — все виды из `ITEMS`, у которых
 * комната стоит в поле `rooms`, — и три обманки. Порядок нерегулярный, поэтому
 * по позиции нельзя догадаться, где предмет.
 */
export function sheetItemLayout(room: RoomId): readonly SheetSlot[] {
  const positions = ITEM_POSITIONS[room];
  const order = ITEM_ORDER[room];
  const kinds = ITEMS.filter((item) => item.rooms.includes(room)).map(
    (item) => item.kind,
  );

  let itemIndex = 0;
  let decoyIndex = 0;
  return positions.map((position, index): SheetSlot => {
    if (order[index] === 'item') {
      const item = kinds[itemIndex % kinds.length];
      itemIndex += 1;
      return { kind: 'item', item, x: position.x, y: position.y };
    }
    const decoy = decoyIndex % DECOY_VARIANTS[room];
    decoyIndex += 1;
    return { kind: 'decoy', decoy, x: position.x, y: position.y };
  });
}

/** Чем замощён пол комнаты: короткой подписью к полосе предметов. */
const ROOM_FLOOR_NAMES: Record<RoomId, string> = {
  kitchen: 'пол: плитка',
  pantry: 'пол: бетон',
  attic: 'пол: доски',
};

/** Опции текста на листе. */
interface TextOptions {
  /** Начертание: 400 или 600. */
  weight?: number;
  /** Выравнивание по горизонтали. */
  align?: CanvasTextAlign;
  /** Цвет. */
  color?: string;
  /** Базовая линия по вертикали. */
  baseline?: CanvasTextBaseline;
}

/** Пишет текст на листе. */
function text(
  ctx: DrawCtx,
  value: string,
  x: number,
  y: number,
  size: number,
  options: TextOptions = {},
): void {
  ctx.font = `${options.weight ?? 400} ${size}px system-ui, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = options.color ?? PALETTE.hud.text;
  ctx.textAlign = options.align ?? 'left';
  ctx.textBaseline = options.baseline ?? 'alphabetic';
  ctx.fillText(value, x, y);
}

/** Заголовок секции. */
function sectionTitle(ctx: DrawCtx, value: string, y: number): void {
  text(ctx, value, 30, y, 26, { weight: 600 });
}

/** Секция «Кот»: четыре возраста и семь поз. */
function drawCatSection(ctx: DrawCtx, t: number): void {
  sectionTitle(ctx, 'Кот: четыре возраста и семь поз', 114);

  CAT_POSES.forEach((pose, index) => {
    const center = CAT_GRID_X + index * CAT_COL_W + CAT_COL_W / 2;
    text(ctx, POSE_NAMES[pose], center, 140, 16, { align: 'center' });

    // Иконка способности — рядом с подписью позы, не вместо неё.
    const ability = POSE_ABILITIES[pose];
    if (!ability) return;
    const icon = abilityIconSprite(ability);
    drawSprite(ctx, icon, (center + 30) / 2, 58);
  });

  STAGE_ORDER.forEach((age, row) => {
    const top = CAT_GRID_TOP + row * CAT_ROW_H;
    const centerY = top + CAT_ROW_H / 2;
    text(ctx, AGE_NAMES[age], 30, centerY, 18, { baseline: 'middle' });
    CAT_POSES.forEach((pose, column) => {
      const center = CAT_GRID_X + column * CAT_COL_W + CAT_COL_W / 2;
      ctx.save();
      ctx.translate(center, centerY);
      ctx.scale(CAT_SCALE, CAT_SCALE);
      drawCat(ctx, age, pose, t);
      ctx.restore();
    });
  });
}

/** Секция «Враги»: восемь типов и их оглушённый вид. */
function drawEnemySection(ctx: DrawCtx, t: number): void {
  sectionTitle(ctx, 'Враги: восемь типов и их оглушённый вид', 570);

  ENEMY_KINDS.forEach((kind, index) => {
    const row = Math.floor(index / 4);
    const cellX = ENEMY_GRID_X + (index % 4) * ENEMY_COL_W;
    const cellY = row === 0 ? ENEMY_GRID_TOP : ENEMY_GRID_TOP + ENEMY_ROW_H;
    const center = cellX + ENEMY_CELL_W / 2;
    const spriteY = cellY + (row === 0 ? ENEMY_SPRITE_DY : ENEMY_SPRITE_DY_ROW2);

    text(ctx, ENEMIES[kind].name, center, cellY + 16, 17, { align: 'center' });
    // Подписи под самими спрайтами: слева обычный, справа оглушённый.
    text(ctx, 'обычный', center - 55, cellY + 34, 12, { align: 'center' });
    text(ctx, 'оглушён', center + 55, cellY + 34, 12, { align: 'center' });

    ctx.save();
    ctx.translate(center - 55, spriteY);
    ctx.scale(ENEMY_SCALE, ENEMY_SCALE);
    drawEnemy(ctx, kind, t);
    ctx.restore();

    ctx.save();
    ctx.translate(center + 55, spriteY);
    ctx.scale(ENEMY_SCALE, ENEMY_SCALE);
    drawEnemy(ctx, kind, t, { stunned: true });
    ctx.restore();
  });
}

/** Секция «Комнаты»: три комнаты такими, какими их видит игрок. */
function drawRoomSection(ctx: DrawCtx, t: number): void {
  sectionTitle(ctx, 'Комнаты: как видно в игре, кот в середине', 852);

  ROOM_IDS.forEach((room, index) => {
    const x = ROOM_XS[index];
    ctx.save();
    ctx.translate(x, ROOM_TOP);
    ctx.scale(ROOM_SCALE, ROOM_SCALE);
    // Комната показывается ровно как в игре: в рамке экрана, с обрезкой.
    ctx.beginPath();
    ctx.rect(0, 0, ROOM_W, ROOM_H);
    ctx.clip();
    drawRoom(ctx, room, ROOM_W, ROOM_H);
    ctx.save();
    ctx.translate(ROOM_W / 2, ROOM_H / 2);
    drawCat(ctx, 'adult', 'sit', t);
    ctx.restore();
    ctx.restore();

    text(ctx, ROOM_NAMES[room], x + (ROOM_W * ROOM_SCALE) / 2, 1380, 18, {
      align: 'center',
    });
  });
}

/** Секция «Предметы и обманки»: предметы вперемешку с обманками. */
function drawItemSection(ctx: DrawCtx, t: number): void {
  // Заголовок и его пояснение — на разных строках, иначе они читаются как
  // одна фраза.
  sectionTitle(ctx, 'Предметы и обманки', 1420);
  text(ctx, 'предметы вперемешку с обманками — видно ли, где предмет?', 30, 1446, 15);

  for (const band of ITEM_BANDS) {
    const stripY = ITEM_ROOM_ORIGIN_Y + band.cropY;

    ctx.save();
    // Рамка полосы: всё, что в неё не попало, обрезается.
    ctx.beginPath();
    ctx.rect(ITEM_STRIP_X, stripY, ITEM_STRIP_W, ITEM_STRIP_H);
    ctx.clip();
    ctx.translate(ITEM_STRIP_X, ITEM_ROOM_ORIGIN_Y);
    drawRoom(ctx, band.room, ROOM_W, ROOM_H);

    for (const slot of sheetItemLayout(band.room)) {
      ctx.save();
      ctx.translate(slot.x, slot.y);
      if (slot.kind === 'item' && slot.item) {
        drawItem(ctx, slot.item, band.room, t);
      } else {
        drawDecoy(ctx, band.room, slot.decoy ?? 0);
      }
      ctx.restore();
    }
    ctx.restore();

    // Рамка полосы поверх рисунка — видно, где кончился пол.
    ctx.save();
    ctx.strokeStyle = PALETTE.hud.text;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1;
    ctx.strokeRect(ITEM_STRIP_X, stripY, ITEM_STRIP_W, ITEM_STRIP_H);
    ctx.restore();

    text(ctx, ROOM_NAMES[band.room], 610, stripY + 40, 20, { weight: 600 });
    text(ctx, ROOM_FLOOR_NAMES[band.room], 610, stripY + 66, 15);
  }
}

/**
 * Рисует весь лист образцов. `t` — время в секундах: от него зависят дыхание
 * кота, шаг врагов и блик на предметах.
 */
export function drawSheet(ctx: DrawCtx, t: number): void {
  ctx.fillStyle = PALETTE.hud.panel;
  ctx.fillRect(0, 0, SHEET.width, SHEET.height);

  // Рамки секций — под содержимым, поэтому рисунок остаётся поверх них.
  for (const frame of SECTION_FRAMES) {
    drawSprite(ctx, panelSprite(frame.w, frame.h), frame.x / 2, frame.y / 2);
  }

  text(ctx, 'Лист образцов GameCat', 30, 48, 28, { weight: 600 });
  text(
    ctx,
    'Спрайты, комнаты и звуки: посмотрите и послушайте, потом скажите, что поправить.',
    30,
    76,
    15,
  );

  drawCatSection(ctx, t);
  drawEnemySection(ctx, t);
  drawRoomSection(ctx, t);
  drawItemSection(ctx, t);
}

/** Результат вписывания листа в окно. */
export interface SheetFit {
  /** Ширина листа в CSS-пикселях, целое число. */
  cssWidth: number;
  /** Высота листа в CSS-пикселях, целое число. */
  cssHeight: number;
  /** Масштаб листа относительно логического размера. */
  scale: number;
}

/** Минимальная ширина окна: меньше одного пикселя лист не бывает. */
const MIN_SHEET_WIDTH = 1;

/**
 * Вписывает лист в ширину окна: масштаб по ширине, но не больше единицы.
 * Страница прокручивается по вертикали, поэтому высота не ограничивается.
 */
export function fitSheet(windowWidth: number): SheetFit {
  const width =
    Number.isFinite(windowWidth) && windowWidth > 0 ? windowWidth : MIN_SHEET_WIDTH;
  const scale = Math.min(1, width / SHEET.width);
  return {
    cssWidth: Math.max(MIN_SHEET_WIDTH, Math.round(SHEET.width * scale)),
    cssHeight: Math.max(MIN_SHEET_WIDTH, Math.round(SHEET.height * scale)),
    scale,
  };
}
