/**
 * Находки комнаты: 45 уникальных вещей — по 15 в каждой комнате.
 * Раздел дизайна 6.4.
 *
 * У каждой находки свой вид, своё имя и своё содержимое: в комнате не бывает
 * двух одинаковых вещей. Содержимое задано самим предметом, поэтому игрок
 * ищет конкретную вещь, а не «любую находку».
 *
 * Второй раздел файла — справочник предметов еды для листа образцов: это
 * иконки пакета арта, в самой игре находки выглядят иначе.
 */
import type { BuffKind } from './enemies';
import type { RoomId } from './rooms';

/* ---------------------------------------------------------------- находки */

/** Идентификатор находки. Он же имя файла спрайта. */
export type FindKind = string;

/** Что находка даёт коту. */
export interface FindDef {
  /** Вид находки: он же идентификатор спрайта. */
  kind: FindKind;
  /** Название для интерфейса. */
  name: string;
  /** Комната, в которой вещь лежит. */
  room: RoomId;
  /** Сколько сытости даёт. */
  hunger: number;
  /** Сколько здоровья даёт. */
  health: number;
  /** Бафф, если вещь его даёт: вид, длительность и множитель эффекта. */
  buff: { kind: BuffKind; duration: number; strength: number } | null;
}

/** Баффы находок: у каждого вида свой предмет и своя длительность. */
const HASTE = { kind: 'haste', duration: 8, strength: 2 } as const;
const FULL = { kind: 'full', duration: 10, strength: 1 } as const;
const DOUBLE_XP = { kind: 'doubleXp', duration: 10, strength: 2 } as const;

/**
 * Все находки игры: 45 штук, по 15 на комнату.
 *
 * Расклад каждой комнаты одинаков по правилам: 3 временных баффа
 * (разгон, сытость, опыт ×2), 3 пополнения сытости, 1 лечебная вещь и
 * 8 обычных находок. Обычные находки дают только очки, но у каждой своё
 * имя и свой вид.
 */
export const FINDS: readonly FindDef[] = [
  // Кухня.
  { kind: 'kitchen-mint', name: 'Кошачья мята', room: 'kitchen', hunger: 0, health: 0, buff: HASTE },
  { kind: 'kitchen-milk', name: 'Тёплое молоко', room: 'kitchen', hunger: 0, health: 0, buff: FULL },
  { kind: 'kitchen-compass', name: 'Старый компас', room: 'kitchen', hunger: 0, health: 0, buff: DOUBLE_XP },
  { kind: 'kitchen-fish', name: 'Свежая рыбка', room: 'kitchen', hunger: 35, health: 0, buff: null },
  { kind: 'kitchen-honey', name: 'Медовый горшочек', room: 'kitchen', hunger: 30, health: 0, buff: null },
  { kind: 'kitchen-cookies', name: 'Коробка печенья', room: 'kitchen', hunger: 25, health: 0, buff: null },
  { kind: 'kitchen-vitamin', name: 'Витаминка', room: 'kitchen', hunger: 0, health: 25, buff: null },
  { kind: 'kitchen-tea', name: 'Чайная заварка', room: 'kitchen', hunger: 0, health: 0, buff: null },
  { kind: 'kitchen-spoon', name: 'Деревянная ложка', room: 'kitchen', hunger: 0, health: 0, buff: null },
  { kind: 'kitchen-pan', name: 'Чугунная сковорода', room: 'kitchen', hunger: 0, health: 0, buff: null },
  { kind: 'kitchen-board', name: 'Разделочная доска', room: 'kitchen', hunger: 0, health: 0, buff: null },
  { kind: 'kitchen-grinder', name: 'Кофемолка', room: 'kitchen', hunger: 0, health: 0, buff: null },
  { kind: 'kitchen-lid', name: 'Крышка от кастрюли', room: 'kitchen', hunger: 0, health: 0, buff: null },
  { kind: 'kitchen-pot', name: 'Глиняный горшочек', room: 'kitchen', hunger: 0, health: 0, buff: null },
  { kind: 'kitchen-towel', name: 'Льняное полотенце', room: 'kitchen', hunger: 0, health: 0, buff: null },
  // Кладовая.
  { kind: 'pantry-cinnamon', name: 'Коричная трубочка', room: 'pantry', hunger: 0, health: 0, buff: HASTE },
  { kind: 'pantry-jam', name: 'Банка варенья', room: 'pantry', hunger: 0, health: 0, buff: FULL },
  { kind: 'pantry-hourglass', name: 'Песочные часы', room: 'pantry', hunger: 0, health: 0, buff: DOUBLE_XP },
  { kind: 'pantry-cheese', name: 'Сыр', room: 'pantry', hunger: 30, health: 0, buff: null },
  { kind: 'pantry-driedfish', name: 'Сушёная рыбка', room: 'pantry', hunger: 40, health: 0, buff: null },
  { kind: 'pantry-pickles', name: 'Солёные огурцы', room: 'pantry', hunger: 25, health: 0, buff: null },
  { kind: 'pantry-vitamin', name: 'Пузырёк с витаминами', room: 'pantry', hunger: 0, health: 25, buff: null },
  { kind: 'pantry-mill', name: 'Каменная мельница', room: 'pantry', hunger: 0, health: 0, buff: null },
  { kind: 'pantry-tray', name: 'Старый поднос', room: 'pantry', hunger: 0, health: 0, buff: null },
  { kind: 'pantry-can', name: 'Медная лейка', room: 'pantry', hunger: 0, health: 0, buff: null },
  { kind: 'pantry-rollingpin', name: 'Скалка', room: 'pantry', hunger: 0, health: 0, buff: null },
  { kind: 'pantry-basket', name: 'Плетёная корзинка', room: 'pantry', hunger: 0, health: 0, buff: null },
  { kind: 'pantry-tin', name: 'Жестяная банка', room: 'pantry', hunger: 0, health: 0, buff: null },
  { kind: 'pantry-tongs', name: 'Кузнечные клещи', room: 'pantry', hunger: 0, health: 0, buff: null },
  { kind: 'pantry-cloth', name: 'Льняная салфетка', room: 'pantry', hunger: 0, health: 0, buff: null },
  // Чердак.
  { kind: 'attic-mouse', name: 'Войлочная мышь', room: 'attic', hunger: 0, health: 0, buff: HASTE },
  { kind: 'attic-honey', name: 'Горшочек с мёдом', room: 'attic', hunger: 0, health: 0, buff: FULL },
  { kind: 'attic-telescope', name: 'Подзорная труба', room: 'attic', hunger: 0, health: 0, buff: DOUBLE_XP },
  { kind: 'attic-sausage', name: 'Колбаса', room: 'attic', hunger: 40, health: 0, buff: null },
  { kind: 'attic-sourcream', name: 'Горшочек сметаны', room: 'attic', hunger: 30, health: 0, buff: null },
  { kind: 'attic-apples', name: 'Сушёные яблоки', room: 'attic', hunger: 25, health: 0, buff: null },
  { kind: 'attic-vitamin', name: 'Баночка витаминов', room: 'attic', hunger: 0, health: 25, buff: null },
  { kind: 'attic-book', name: 'Пыльная книга', room: 'attic', hunger: 0, health: 0, buff: null },
  { kind: 'attic-lantern', name: 'Старый фонарь', room: 'attic', hunger: 0, health: 0, buff: null },
  { kind: 'attic-doll', name: 'Тряпичная кукла', room: 'attic', hunger: 0, health: 0, buff: null },
  { kind: 'attic-glasses', name: 'Старые очки', room: 'attic', hunger: 0, health: 0, buff: null },
  { kind: 'attic-frame', name: 'Пустая рамка', room: 'attic', hunger: 0, health: 0, buff: null },
  { kind: 'attic-block', name: 'Деревянный кубик', room: 'attic', hunger: 0, health: 0, buff: null },
  { kind: 'attic-figurine', name: 'Фарфоровая статуэтка', room: 'attic', hunger: 0, health: 0, buff: null },
  { kind: 'attic-keys', name: 'Связка ключей', room: 'attic', hunger: 0, health: 0, buff: null },
];

/** Находки каждой комнаты: пятнадцать, и ни одна не повторяется. */
export const ROOM_FINDS: Record<RoomId, readonly FindKind[]> = {
  kitchen: FINDS.filter((find) => find.room === 'kitchen').map((find) => find.kind),
  pantry: FINDS.filter((find) => find.room === 'pantry').map((find) => find.kind),
  attic: FINDS.filter((find) => find.room === 'attic').map((find) => find.kind),
};

/** Находка по её виду. */
export function findDef(kind: FindKind): FindDef | undefined {
  return FINDS.find((find) => find.kind === kind);
}

/** Место находки на мебели. */
export interface FindSpot {
  /** Центр кадра 24 × 24 в пикселях фона комнаты 270 × 480. */
  x: number;
  y: number;
}

/**
 * Пятнадцать мест комнаты в координатах арта 270 × 480.
 *
 * Места фиксированы: вещь всегда лежит на своём месте, а набор вещей на
 * местах меняется от партии к партии. Зоны нажатия соседних мест не
 * перекрываются, отступ от шкал, края холста и карточки справки есть —
 * это проверяет `tests/core/item-spots.test.ts`.
 */
export const FIND_SPOTS: Record<RoomId, readonly FindSpot[]> = {
  kitchen: [
    { x: 33, y: 174 }, { x: 22, y: 211 }, { x: 43, y: 247 }, { x: 24, y: 283 },
    { x: 42, y: 319 }, { x: 21, y: 355 }, { x: 43, y: 393 }, { x: 26, y: 435 },
    { x: 243, y: 179 }, { x: 225, y: 215 }, { x: 245, y: 253 }, { x: 225, y: 289 },
    { x: 242, y: 326 }, { x: 217, y: 365 }, { x: 195, y: 405 },
  ],
  pantry: [
    { x: 23, y: 175 }, { x: 39, y: 212 }, { x: 24, y: 248 }, { x: 39, y: 284 },
    { x: 23, y: 320 }, { x: 39, y: 356 }, { x: 32, y: 394 }, { x: 23, y: 434 },
    { x: 244, y: 177 }, { x: 225, y: 213 }, { x: 244, y: 250 }, { x: 226, y: 286 },
    { x: 244, y: 323 }, { x: 223, y: 359 }, { x: 190, y: 399 },
  ],
  attic: [
    { x: 24, y: 174 }, { x: 43, y: 210 }, { x: 25, y: 246 }, { x: 45, y: 282 },
    { x: 24, y: 318 }, { x: 43, y: 355 }, { x: 23, y: 391 }, { x: 42, y: 428 },
    { x: 242, y: 177 }, { x: 224, y: 214 }, { x: 244, y: 251 }, { x: 225, y: 288 },
    { x: 244, y: 324 }, { x: 225, y: 371 }, { x: 184, y: 400 },
  ],
};

/* ------------------------------------------------- предметы для галереи */

/** Вид иконки предмета еды в пакете арта. */
export type ItemKind =
  | 'fish'
  | 'milk'
  | 'catnip'
  | 'vitamin'
  | 'cheese'
  | 'driedFish'
  | 'valerian'
  | 'sausage'
  | 'sourCream';

export type ItemReward = ItemKind | 'ordinary';

/** Иконка предмета еды: как выглядит и что даёт. */
export interface ItemDef<K extends ItemReward = ItemKind> {
  /** Вид предмета. */
  kind: K;
  /** Название для интерфейса. */
  name: string;
  /** В каких комнатах предмет лежит. */
  rooms: readonly RoomId[];
  /** Сколько сытости даёт. */
  hunger: number;
  /** Сколько здоровья даёт. */
  health: number;
  /** Бафф, если предмет его даёт: вид, длительность и множитель эффекта. */
  buff: { kind: BuffKind; duration: number; strength: number } | null;
}

/** Иконки предметов еды: ими наполнен лист образцов. */
export const ITEMS: readonly ItemDef[] = [
  { kind: 'fish', name: 'Рыбка', rooms: ['kitchen'], hunger: 35, health: 0, buff: null },
  { kind: 'milk', name: 'Молоко', rooms: ['kitchen'], hunger: 25, health: 0, buff: null },
  { kind: 'catnip', name: 'Кошачья мята', rooms: ['kitchen', 'attic'], hunger: 0, health: 0, buff: { kind: 'haste', duration: 8, strength: 2 } },
  { kind: 'vitamin', name: 'Витаминка', rooms: ['kitchen', 'pantry', 'attic'], hunger: 0, health: 25, buff: null },
  { kind: 'cheese', name: 'Сыр', rooms: ['pantry'], hunger: 30, health: 0, buff: null },
  { kind: 'driedFish', name: 'Сушёная рыбка', rooms: ['pantry'], hunger: 40, health: 0, buff: null },
  { kind: 'valerian', name: 'Валерьянка', rooms: ['pantry', 'attic'], hunger: 0, health: 0, buff: { kind: 'full', duration: 10, strength: 1 } },
  { kind: 'sausage', name: 'Колбаса', rooms: ['attic'], hunger: 40, health: 0, buff: null },
  { kind: 'sourCream', name: 'Сметана', rooms: ['attic'], hunger: 30, health: 0, buff: null },
];

/** Бытовой силуэт из пакета арта: тарелка, кружка, банка и прочие. */
export type ItemSprite = 'plate' | 'cup' | 'jar' | 'sack' | 'box' | 'spool';

/** Обычная находка без отдельной иконки еды. */
export const ORDINARY_ITEM: ItemDef<'ordinary'> = {
  kind: 'ordinary',
  name: 'Находка',
  rooms: ['kitchen', 'pantry', 'attic'],
  hunger: 0,
  health: 0,
  buff: null,
};
