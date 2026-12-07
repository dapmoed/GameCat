/// <reference types="vite/client" />
/**
 * Загрузка картинок пакета редизайна.
 *
 * Пакет лежит в `art/redesign/` и попадает в сборку как обычные файлы: сборщик
 * сам даёт каждому PNG имя и адрес. Здесь эти адреса превращаются в текстуры
 * реестра — до начала партии.
 *
 * Модуль работает только в браузере: картинки грузятся объектом `Image`.
 */
import { assetPaths, assetPivot, assetSize } from './manifest';
import { setTexture } from './textures';
import type { TextureImage } from './textures';

/** Все PNG пакета, которые нужны игре: спрайты и фоны комнат. */
const FILES = {
  ...import.meta.glob('/art/redesign/sprites/**/*.png', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
  ...import.meta.glob('/art/redesign/rooms/*.png', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
};

/** Префикс пути пакета: из него делается путь манифеста. */
const PREFIX = '/art/redesign/';

/**
 * Адрес файла по пути манифеста.
 *
 * @returns адрес файла по его пути в манифесте
 */
function fileUrls(): Map<string, string> {
  const urls = new Map<string, string>();
  for (const [file, url] of Object.entries(FILES)) {
    urls.set(file.slice(PREFIX.length), url as string);
  }
  return urls;
}

/** Пути файлов пакета, которые попадут в сборку. */
export function packFiles(): string[] {
  return Object.keys(FILES).map((file) => file.slice(PREFIX.length));
}

/**
 * Загружает картинку.
 *
 * @param url адрес файла
 */
function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`GameCat: не загрузился файл арта ${url}`));
    image.src = url;
  });
}

/**
 * Загружает весь пакет редизайна и кладёт картинки в реестр.
 *
 * Возвращает число загруженных файлов: столько же должно быть записей в
 * манифесте, иначе в игре не хватит картинки.
 */
export async function loadRedesignAssets(): Promise<number> {
  const urls = fileUrls();
  const paths = assetPaths();

  await Promise.all(
    paths.map(async (path) => {
      const url = urls.get(path);
      if (!url) throw new Error(`GameCat: в пакете нет файла ${path}`);
      const image = await loadImage(url);
      const [width, height] = assetSize(path);
      setTexture({
        path,
        image: image as unknown as TextureImage,
        width,
        height,
        pivot: assetPivot(path),
      });
    }),
  );

  return paths.length;
}
