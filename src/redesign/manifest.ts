/**
 * Манифест пакета редизайна: игровые ID ↔ файлы PNG.
 *
 * Пакет `art/redesign/` — это новое художественное оформление игры: комнаты,
 * кот, враги, предметы, обманки и мелочи. Манифест рядом с ним перечисляет
 * файлы, их размеры в пикселях сетки и опорные точки.
 *
 * Модуль превращает манифест в то, чем удобно пользоваться игре: по игровому
 * ID (возраст кота, вид врага, вид предмета, комната) отдаёт путь к файлу и
 * его опорную точку. Пути — те же строки, что в манифесте: `sprites/...`.
 *
 * Модуль чистый: ни одного обращения к DOM. Поэтому его можно проверять
 * тестами и в Node, и в браузере.
 */
import raw from '../../art/redesign/manifest.json';
import type { CatAge } from '../config/cat';
import type { EnemyKind } from '../config/enemies';
import type { FindKind, ItemKind, ItemSprite } from '../config/items';
import type { RoomId } from '../config/rooms';
import type { CatPose } from '../art/sprites';

/** Один кадр или один файл пакета: путь, размер и опорная точка. */
export interface FrameEntry {
  /** Путь к PNG относительно `art/redesign/`. */
  png: string;
  /** Размер в пикселях сетки 270×480. */
  size: [number, number];
  /** Опорная точка в пикселях сетки: к чему привязан объект в игре. */
  pivot: [number, number];
  /** Видимая часть картинки: левый верхний и правый нижний угол, px сетки. */
  contentBox: [number, number, number, number];
  /** Игровой ID кадра: поза кота, состояние врага, комната предмета. */
  id?: string;
  /** Подпись для человека. */
  name?: string;
}

/** Возраст кота в манифесте. */
export interface CatEntry {
  id: string;
  name: string;
  description?: string;
  frames: FrameEntry[];
}

/** Вид врага в манифесте. */
export interface EnemyEntry {
  id: string;
  name: string;
  description?: string;
  frames: FrameEntry[];
}

/** Предмет в манифесте: базовый файл и варианты под комнаты. */
export interface ItemEntry extends Omit<FrameEntry, 'id'> {
  /** Игровой ID предмета. */
  id: string;
  /** Файлы предмета в цветах конкретных комнат. */
  variants?: FrameEntry[];
}

/** Один бытовой спрайт и контур для наведения. */
interface FurnitureItemEntry extends FrameEntry {
  id: ItemSprite;
  outline: FrameEntry;
}

/** Находка: свой вид, свой файл и свой контур для наведения. */
export interface FindEntry extends FrameEntry {
  /** Вид находки: он же имя файла спрайта. */
  id: FindKind;
  /** Название для человека. */
  name: string;
  /** Комната, в которой вещь лежит. */
  room: string;
  /** Вариант под комнату: вещь подкрашена в её цвета. */
  variant?: FrameEntry;
  /** Контур для наведения. */
  outline: FrameEntry;
}

/** Мелочь: клубок, знаки, блик, звёзды оглушения. */
export interface ExtraEntry extends FrameEntry {}

/** Обманка на полу комнаты. */
export interface DecoyEntry extends FrameEntry {}

/** Комната в манифесте. */
export interface RoomEntry extends FrameEntry {
  id: string;
  name: string;
  waves?: string;
  description?: string;
  /** Виды обманок комнаты; порядок файлов задаёт номер обманки. */
  decoys: DecoyEntry[];
  /** Слой мебели по периметру: та же комната с прозрачным полом. */
  props?: FrameEntry;
}

/** Манифест пакета редизайна. */
export interface RedesignManifest {
  logicalSize: [number, number];
  filter: string;
  cats: CatEntry[];
  enemies: EnemyEntry[];
  items: ItemEntry[];
  finds: FindEntry[];
  furnitureItems: FurnitureItemEntry[];
  extras: ExtraEntry[];
  rooms: RoomEntry[];
}

/** Манифест как есть. */
export const MANIFEST = raw as unknown as RedesignManifest;

/** Позы кота: те же, что в игре. */
export const CAT_POSES: readonly CatPose[] = [
  'sit',
  'pounce',
  'bite',
  'yell',
  'laser',
  'hurt',
  'sad',
];

/** Состояния врага в пакете. */
export type EnemyState = 'active' | 'stunned';

/** Мелочь пакета: что именно нужно игре. */
export const EXTRAS = {
  /** Клубок: летящий снаряд кота. */
  yarn: 'sprites/extras/yarn.png',
  /** Знак яда. */
  skull: 'sprites/extras/skull.png',
  /** Знак разгона. */
  bolt: 'sprites/extras/bolt.png',
  /** Звёзды над оглушённым врагом. */
  stunStars: 'sprites/extras/stun-stars.png',
  /** Блик на скрытом предмете. */
  glint: 'sprites/extras/item-glint.png',
} as const;

/** Ключ одного файла пакета: путь и его опорная точка. */
export interface AssetEntry {
  /** Путь к PNG относительно `art/redesign/`. */
  path: string;
  /** Опорная точка в пикселях сетки. */
  pivot: [number, number];
  /** Размер в пикселях сетки. */
  size: [number, number];
  /** Видимая часть картинки в пикселях сетки. */
  contentBox: [number, number, number, number];
}

const CAT_ENTRIES = new Map<string, CatEntry>(MANIFEST.cats.map((cat) => [cat.id, cat]));
const ENEMY_ENTRIES = new Map<string, EnemyEntry>(
  MANIFEST.enemies.map((enemy) => [enemy.id, enemy]),
);
const ITEM_ENTRIES = new Map<string, ItemEntry>(MANIFEST.items.map((item) => [item.id, item]));
const FURNITURE_ITEM_ENTRIES = new Map(MANIFEST.furnitureItems.map((item) => [item.id, item]));
const ROOM_ENTRIES = new Map<string, RoomEntry>(MANIFEST.rooms.map((room) => [room.id, room]));
const FIND_ENTRIES = new Map<string, FindEntry>(MANIFEST.finds.map((find) => [find.id, find]));

/** Все файлы пакета с их опорными точками: по этому списку грузятся картинки. */
const ASSETS = new Map<string, AssetEntry>();

function remember(entry: FrameEntry): void {
  ASSETS.set(entry.png, {
    path: entry.png,
    pivot: entry.pivot,
    size: entry.size,
    contentBox: entry.contentBox,
  });
}

for (const cat of MANIFEST.cats) for (const frame of cat.frames) remember(frame);
for (const enemy of MANIFEST.enemies) for (const frame of enemy.frames) remember(frame);
for (const item of MANIFEST.items) {
  remember(item);
  for (const variant of item.variants ?? []) remember(variant);
}
for (const item of MANIFEST.furnitureItems) {
  remember(item);
  remember(item.outline);
}
for (const find of MANIFEST.finds) {
  remember(find);
  remember(find.outline);
  if (find.variant) remember(find.variant);
}
for (const extra of MANIFEST.extras) remember(extra);
for (const room of MANIFEST.rooms) {
  remember(room);
  for (const decoy of room.decoys) remember(decoy);
  // Слой мебели комнаты: та же картинка, но с прозрачным полом.
  if (room.props) remember(room.props);
}

/**
 * Файл кадра кота: по возрасту и позе.
 *
 * @param age возраст кота
 * @param pose поза
 */
export function catFramePath(age: CatAge, pose: CatPose): string | undefined {
  const entry = CAT_ENTRIES.get(age);
  if (!entry) return undefined;
  const frame = entry.frames.find((one) => one.id === pose);
  return frame?.png;
}

/**
 * Файл врага: по виду и состоянию.
 *
 * @param kind вид врага
 * @param state оглушён или активен
 */
export function enemyFramePath(kind: EnemyKind, state: EnemyState): string | undefined {
  const entry = ENEMY_ENTRIES.get(kind);
  if (!entry) return undefined;
  const frame = entry.frames.find((one) => one.id === state);
  return frame?.png;
}

/**
 * Файл предмета: вариант под комнату, если он есть, иначе базовый.
 *
 * @param kind вид предмета
 * @param room комната, где предмет лежит
 */
export function itemPath(kind: ItemKind, room: RoomId): string | undefined {
  const entry = ITEM_ENTRIES.get(kind);
  if (!entry) return undefined;
  const variant = entry.variants?.find((one) => one.id === room);
  return variant?.png ?? entry.png;
}

/**
 * Файл находки: вид вещи в цветах своей комнаты.
 *
 * Игра рисует подкрашенный вариант: так находка не вылезает из обстановки.
 */
export function findPath(kind: FindKind): string | undefined {
  const entry = FIND_ENTRIES.get(kind);
  return entry?.variant?.png ?? entry?.png;
}

/** Файл контура находки для наведения. */
export function findOutlinePath(kind: FindKind): string | undefined {
  return FIND_ENTRIES.get(kind)?.outline.png;
}

/** Файл вещи на мебели или её отдельного контура. */
export function furnitureItemPath(sprite: ItemSprite, outline = false): string | undefined {
  const entry = FURNITURE_ITEM_ENTRIES.get(sprite);
  return outline ? entry?.outline.png : entry?.png;
}

/**
 * Файл комнаты.
 *
 * @param room комната
 */
export function roomPath(room: RoomId): string | undefined {
  return ROOM_ENTRIES.get(room)?.png;
}

/**
 * Файл слоя мебели комнаты: периметровая мебель отдельной картинкой.
 *
 * Слой лежит в пакете отдельным ассетом: та же комната, но с прозрачным
 * полом. В игре он не рисуется — мебель она берёт из самой картины комнаты.
 *
 * @param room комната
 */
export function roomPropsPath(room: RoomId): string | undefined {
  return ROOM_ENTRIES.get(room)?.props?.png;
}

/**
 * Файл обманки комнаты.
 *
 * @param room комната
 * @param variant номер обманки: 0, 1 или 2
 */
export function decoyPath(room: RoomId, variant: number): string | undefined {
  const decoys = ROOM_ENTRIES.get(room)?.decoys ?? [];
  const decoy = decoys[variant];
  return decoy?.png;
}

/**
 * Сколько видов обманок в комнате.
 *
 * @param room комната
 */
export function decoyCount(room: RoomId): number {
  return ROOM_ENTRIES.get(room)?.decoys.length ?? 0;
}

/**
 * Опорная точка файла пакета.
 *
 * @param path путь к PNG
 */
export function assetPivot(path: string): [number, number] {
  return ASSETS.get(path)?.pivot ?? [0, 0];
}

/**
 * Размер файла пакета в пикселях сетки.
 *
 * @param path путь к PNG
 */
export function assetSize(path: string): [number, number] {
  return ASSETS.get(path)?.size ?? [0, 0];
}

/**
 * Видимая часть файла: прямоугольник в пикселях сетки.
 *
 * @param path путь к PNG
 */
export function assetContentBox(path: string): [number, number, number, number] {
  return ASSETS.get(path)?.contentBox ?? [0, 0, 0, 0];
}

/** Все файлы пакета: их и надо загрузить перед игрой. */
export function assetPaths(): string[] {
  return [...ASSETS.keys()];
}
