/**
 * Вывод картинок пакета редизайна на холст.
 *
 * Правила те же, что у старых пиксельных спрайтов:
 *
 *   - картинка лежит на сетке 270×480 и выводится в логическое поле 540×960
 *     ровно в два раза больше, поэтому на экране нет ни сглаживания, ни
 *     полупрозрачных краёв;
 *   - объект привязан к опорной точке из манифеста: у кота и врага это центр
 *     тела, у предмета — его середина;
 *   - кот и враг смотрят вправо-вниз; «влево» получается зеркалом, поэтому
 *     картинка всегда остаётся на сетке.
 */
import type { DrawCtx } from '../render/draw';
import { GRID_SCALE } from '../render/pixels';
import type { Texture } from './textures';

/** Как рисовать текстуру. */
export interface TextureOptions {
  /** Зеркалить по горизонтали: кот и враг смотрят влево. */
  flip?: boolean;
  /** Увеличение относительно сетки. */
  scale?: number;
}

/**
 * Рисует текстуру опорной точкой в точке (cx, cy).
 *
 * Координаты точки — логические пиксели игры; опорная точка — в пикселях
 * сетки, как в манифесте.
 *
 * @param ctx холст
 * @param texture текстура
 * @param cx опорная точка по X, логические px
 * @param cy опорная точка по Y, логические px
 * @param opts зеркало и увеличение
 */
export function drawTexture(
  ctx: DrawCtx,
  texture: Texture,
  cx: number,
  cy: number,
  opts?: TextureOptions,
): void {
  const scale = opts?.scale ?? GRID_SCALE;
  const width = texture.width * scale;
  const height = texture.height * scale;
  const pivotX = texture.pivot[0] * scale;
  const pivotY = texture.pivot[1] * scale;

  const flip = opts?.flip === true;
  const left = Math.round(flip ? cx + pivotX - width : cx - pivotX);
  const top = Math.round(cy - pivotY);

  ctx.imageSmoothingEnabled = false;
  if (!flip) {
    ctx.drawImage(texture.image, left, top, width, height);
    return;
  }

  // Зеркало: отражаем картинку относительно опорной точки, а не относительно
  // края холста, поэтому кот и враг «смотрят» в ту же точку, что и до
  // отражения.
  ctx.save();
  ctx.translate(left + width, top);
  ctx.scale(-1, 1);
  ctx.drawImage(texture.image, 0, 0, width, height);
  ctx.restore();
}

/**
 * Рисует текстуру в прямоугольник: так кладётся фон комнаты.
 *
 * @param ctx холст
 * @param texture текстура
 * @param x левый край, логические px
 * @param y верхний край, логические px
 * @param width ширина, логические px
 * @param height высота, логические px
 */
export function drawTextureRect(
  ctx: DrawCtx,
  texture: Texture,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(texture.image, Math.round(x), Math.round(y), Math.round(width), Math.round(height));
}
