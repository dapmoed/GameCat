/** Скрытые предметы в комнатах. Раздел дизайна 6.4. */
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
