/** Внешний вид вещей и содержимое находок. Раздел дизайна 6.4. */
import type { BuffKind } from './enemies';
import type { RoomId } from './rooms';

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

export interface ItemDef {
  /** Вид предмета. */
  kind: ItemKind;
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

export const ITEMS: readonly ItemDef[] = [
  {
    kind: 'fish',
    name: 'Рыбка',
    rooms: ['kitchen'],
    hunger: 35,
    health: 0,
    buff: null,
  },
  {
    kind: 'milk',
    name: 'Молоко',
    rooms: ['kitchen'],
    hunger: 25,
    health: 0,
    buff: null,
  },
  {
    kind: 'catnip',
    name: 'Кошачья мята',
    rooms: ['kitchen', 'attic'],
    hunger: 0,
    health: 0,
    buff: { kind: 'haste', duration: 8, strength: 2 },
  },
  {
    kind: 'vitamin',
    name: 'Витаминка',
    rooms: ['kitchen', 'pantry'],
    hunger: 0,
    health: 25,
    buff: null,
  },
  {
    kind: 'cheese',
    name: 'Сыр',
    rooms: ['pantry'],
    hunger: 30,
    health: 0,
    buff: null,
  },
  {
    kind: 'driedFish',
    name: 'Сушёная рыбка',
    rooms: ['pantry'],
    hunger: 40,
    health: 0,
    buff: null,
  },
  {
    kind: 'valerian',
    name: 'Валерьянка',
    rooms: ['pantry', 'attic'],
    hunger: 0,
    health: 0,
    buff: { kind: 'full', duration: 10, strength: 1 },
  },
  {
    kind: 'sausage',
    name: 'Колбаса',
    rooms: ['attic'],
    hunger: 40,
    health: 0,
    buff: null,
  },
  {
    kind: 'sourCream',
    name: 'Сметана',
    rooms: ['attic'],
    hunger: 30,
    health: 0,
    buff: null,
  },
];

/** Вещь видна на мебели, её содержимое определяется отдельно. */
export type ItemSprite = 'plate' | 'cup' | 'jar' | 'sack' | 'box' | 'spool';

interface ItemSpot {
  /** Центр кадра 24 × 24 в пикселях фона комнаты 270 × 480. */
  x: number;
  y: number;
  sprites: readonly ItemSprite[];
}

/** Места на поверхностях. Запас нужен для пяти уровней «Чутья». */
export const ITEM_SPOTS: Record<RoomId, readonly ItemSpot[]> = {
  kitchen: [
    { x: 182, y: 74, sprites: ['cup', 'plate'] }, // столешница
    { x: 211, y: 124, sprites: ['cup'] }, // полка у плиты
    { x: 31, y: 270, sprites: ['plate', 'cup'] }, // верх холодильника
    { x: 216, y: 353, sprites: ['cup', 'plate'] }, // стол
    { x: 197, y: 398, sprites: ['plate'] }, // табурет
    { x: 149, y: 71, sprites: ['plate'] }, // столешница рядом со стопкой тарелок
    { x: 246, y: 145, sprites: ['plate'] }, // плита
    { x: 31, y: 128, sprites: ['plate'] }, // полка с фруктами
    { x: 29, y: 172, sprites: ['cup'] }, // полка с книгами
    { x: 29, y: 211, sprites: ['plate', 'cup'] }, // полка с банками
  ],
  pantry: [
    { x: 30, y: 93, sprites: ['jar'] }, // верхняя боковая полка
    { x: 29, y: 197, sprites: ['sack'] }, // край ящика
    { x: 245, y: 275, sprites: ['jar', 'sack'] }, // полка
    { x: 248, y: 320, sprites: ['sack', 'jar'] }, // нижняя полка
    { x: 190, y: 372, sprites: ['sack', 'jar'] }, // стол с весами
    { x: 26, y: 142, sprites: ['jar'] }, // полка с банкой
    { x: 27, y: 245, sprites: ['sack'] }, // край ящика с овощами
    { x: 45, y: 387, sprites: ['jar'] }, // левый стол
    { x: 241, y: 123, sprites: ['jar'] }, // полка с банками
    { x: 246, y: 228, sprites: ['sack'] }, // корзина
  ],
  attic: [
    { x: 33, y: 181, sprites: ['spool', 'box'] }, // столик с салфеткой
    { x: 36, y: 263, sprites: ['box', 'spool'] }, // полка с поездом
    { x: 245, y: 242, sprites: ['box', 'spool'] }, // верх правой тумбы
    { x: 184, y: 376, sprites: ['spool', 'box'] }, // швейный стол
    { x: 238, y: 435, sprites: ['box'] }, // табурет
    { x: 115, y: 43, sprites: ['box'] }, // крышка сундука
    { x: 33, y: 116, sprites: ['spool'] }, // полка с кувшином
    { x: 31, y: 314, sprites: ['box'] }, // полка с игрушками
    { x: 243, y: 294, sprites: ['spool', 'box'] }, // правая полка
    { x: 225, y: 374, sprites: ['spool'] }, // у швейной машинки
  ],
};
