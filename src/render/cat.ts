/**
 * Кот: четыре возраста и семь поз. Раздел дизайна 6.6, 8.
 *
 * Кот приходит готовой картинкой из пакета редизайна `art/redesign/`: по
 * возрасту и позе выбирается файл, он выводится на экран целыми пикселями
 * сетки. Поэтому в игре нет ни сглаживания, ни полупрозрачных краёв.
 *
 * Все позы смотрят вправо-вниз. «Влево» получается зеркалом: кот никогда не
 * поворачивается на угол, поэтому картинка всегда остаётся на сетке.
 */
import type { DrawCtx } from './draw';
import type { CatAge } from '../config/cat';
import { CAT_POSES } from '../art/sprites';
import type { CatPose } from '../art/sprites';
import { catFramePath } from '../redesign/manifest';
import { getTexture } from '../redesign/textures';
import { drawTexture } from '../redesign/draw';

export type { CatPose };

/** Все позы: в этом порядке кот показан на листе образцов. */
export { CAT_POSES };

/**
 * Полуразмер области кота, px: половина ширины самого крупного силуэта
 * (пожилой кот в прыжке) с запасом на контур.
 */
export const CAT_BOX = 64;

/** Пропорции кота: полуширина тела и отношение радиуса головы к телу. */
export const CAT_SHAPE: Record<CatAge, { body: number; headRatio: number }> = {
  kitten: { body: 20, headRatio: 0.85 },
  teen: { body: 28, headRatio: 0.66 },
  adult: { body: 34, headRatio: 0.6 },
  senior: { body: 34, headRatio: 0.62 },
};

/**
 * Рисует кота в локальных координатах с центром тела в (0, 0).
 *
 * Положение и поворот делает вызывающий код: спрайт всегда стоит на пиксельной
 * сетке, поэтому кот не поворачивается на угол — вместо этого зеркалится.
 *
 * @param ctx холст
 * @param age возраст кота
 * @param pose поза
 * @param t время партии: в новом арте у кота один кадр на позу, поэтому
 *   на картинку оно не влияет
 * @param opts `flip` — зеркалить спрайт, кот смотрит влево
 */
export function drawCat(
  ctx: DrawCtx,
  age: CatAge,
  pose: CatPose,
  t: number,
  opts?: { flip?: boolean },
): void {
  void t;
  const texture = getTexture(catFramePath(age, pose));
  if (!texture) return;
  drawTexture(ctx, texture, 0, 0, { flip: opts?.flip === true });
}
