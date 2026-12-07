/**
 * Реестр картинок пакета редизайна.
 *
 * Игра рисует не файлы, а текстуры из реестра: путь файла превращается в
 * текстуру один раз — при загрузке — а дальше рисуется она сама. Так рендер
 * остаётся чистым: он просит текстуру по пути и не знает, откуда она взялась.
 *
 * Реестр нужен и тестам: они подставляют свои картинки и смотрят, какую
 * именно файл выбрал рендер.
 */

/** Картинка, которую можно нарисовать на холсте. */
export type TextureImage = CanvasImageSource & {
  /** Путь к файлу пакета: по нему тесты узнают, что именно нарисовано. */
  readonly path?: string;
};

/** Готовый к отрисовке файл пакета. */
export interface Texture {
  /** Путь к PNG относительно `art/redesign/`. */
  readonly path: string;
  /** Сама картинка. */
  readonly image: TextureImage;
  /** Ширина в пикселях сетки. */
  readonly width: number;
  /** Высота в пикселях сетки. */
  readonly height: number;
  /** Опорная точка в пикселях сетки: к чему привязан объект в игре. */
  readonly pivot: readonly [number, number];
}

const REGISTRY = new Map<string, Texture>();

/**
 * Кладёт текстуру в реестр.
 *
 * @param texture текстура
 */
export function setTexture(texture: Texture): void {
  REGISTRY.set(texture.path, texture);
}

/**
 * Текстура по пути файла.
 *
 * @param path путь к PNG относительно `art/redesign/`
 */
export function getTexture(path: string | undefined): Texture | undefined {
  if (!path) return undefined;
  return REGISTRY.get(path);
}

/** Убирает все текстуры: нужно тестам перед каждой проверкой. */
export function clearTextures(): void {
  REGISTRY.clear();
}

/** Сколько текстур лежит в реестре. */
export function textureCount(): number {
  return REGISTRY.size;
}
