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

export type ItemReward = ItemKind | 'ordinary';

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
    rooms: ['kitchen', 'pantry', 'attic'],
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

/** Центры находок на боковых предметах мебели в координатах арта 270 × 480. */
export const ITEM_SPOTS: Record<RoomId, readonly ItemSpot[]> = {
  kitchen: [
    { x: 33, y: 174, sprites: ['cup'] }, { x: 22, y: 211, sprites: ['plate'] },
    { x: 43, y: 247, sprites: ['cup'] }, { x: 24, y: 283, sprites: ['plate'] },
    { x: 42, y: 319, sprites: ['cup'] }, { x: 21, y: 355, sprites: ['plate'] },
    { x: 43, y: 393, sprites: ['cup'] }, { x: 26, y: 435, sprites: ['plate'] },
    { x: 243, y: 179, sprites: ['plate'] }, { x: 225, y: 215, sprites: ['cup'] },
    { x: 245, y: 253, sprites: ['plate'] }, { x: 225, y: 289, sprites: ['cup'] },
    { x: 242, y: 326, sprites: ['plate'] }, { x: 217, y: 365, sprites: ['cup'] },
    { x: 195, y: 405, sprites: ['plate'] },
  ],
  pantry: [
    { x: 23, y: 175, sprites: ['jar'] }, { x: 39, y: 212, sprites: ['sack'] },
    { x: 24, y: 248, sprites: ['jar'] }, { x: 39, y: 284, sprites: ['sack'] },
    { x: 23, y: 320, sprites: ['jar'] }, { x: 39, y: 356, sprites: ['sack'] },
    { x: 32, y: 394, sprites: ['jar'] }, { x: 23, y: 434, sprites: ['sack'] },
    { x: 244, y: 177, sprites: ['jar'] }, { x: 225, y: 213, sprites: ['sack'] },
    { x: 244, y: 250, sprites: ['jar'] }, { x: 226, y: 286, sprites: ['sack'] },
    { x: 244, y: 323, sprites: ['jar'] }, { x: 223, y: 359, sprites: ['sack'] },
    { x: 190, y: 399, sprites: ['jar'] },
  ],
  attic: [
    { x: 24, y: 174, sprites: ['spool'] }, { x: 43, y: 210, sprites: ['box'] },
    { x: 25, y: 246, sprites: ['spool'] }, { x: 45, y: 282, sprites: ['box'] },
    { x: 24, y: 318, sprites: ['spool'] }, { x: 43, y: 355, sprites: ['box'] },
    { x: 23, y: 391, sprites: ['spool'] }, { x: 42, y: 428, sprites: ['box'] },
    { x: 242, y: 177, sprites: ['box'] }, { x: 224, y: 214, sprites: ['spool'] },
    { x: 244, y: 251, sprites: ['box'] }, { x: 225, y: 288, sprites: ['spool'] },
    { x: 244, y: 324, sprites: ['box'] }, { x: 225, y: 371, sprites: ['spool'] },
    { x: 184, y: 400, sprites: ['box'] },
  ],
};

/** Обычная находка использует внешний вид мебели и не имеет отдельного спрайта еды. */
export const ORDINARY_ITEM: ItemDef<'ordinary'> = { kind: 'ordinary', name: 'Находка', rooms: ['kitchen', 'pantry', 'attic'], hunger: 0, health: 0, buff: null };
