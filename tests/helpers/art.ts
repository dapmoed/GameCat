/**
 * Поддельный арт для тестов.
 *
 * Игровой рендер рисует картинки пакета редизайна, а не пиксели. Поэтому в
 * тестах важно не «какого цвета получился прямоугольник», а какой файл и куда
 * встал. Помощник кладёт в реестр текстуры-заглушки: у них есть путь, размер и
 * опорная точка из манифеста, а вместо картинки — сам путь.
 */
import {
  assetContentBox,
  assetPaths,
  assetPivot,
  assetSize,
} from '../../src/redesign/manifest';
import { clearTextures, setTexture } from '../../src/redesign/textures';
import type { TextureImage } from '../../src/redesign/textures';
import { GRID_SCALE } from '../../src/render/pixels';

/** Прямоугольник видимой части файла относительно опорной точки, логические px. */
export interface ContentRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Кладёт в реестр заглушки всех файлов пакета.
 *
 * Вызывать перед каждой проверкой: реестр общий на весь процесс.
 */
export function stubArt(): void {
  clearTextures();
  for (const path of assetPaths()) {
    const [width, height] = assetSize(path);
    setTexture({
      path,
      image: { path } as unknown as TextureImage,
      width,
      height,
      pivot: assetPivot(path),
    });
  }
}

/**
 * Видимая часть файла относительно опорной точки, логические px.
 *
 * @param path путь к PNG
 */
export function contentRect(path: string): ContentRect {
  const [x0, y0, x1, y1] = assetContentBox(path);
  const [px, py] = assetPivot(path);
  return {
    x: (x0 - px) * GRID_SCALE,
    y: (y0 - py) * GRID_SCALE,
    w: (x1 - x0) * GRID_SCALE,
    h: (y1 - y0) * GRID_SCALE,
  };
}
