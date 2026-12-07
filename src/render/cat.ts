/**
 * Спрайты кота: четыре возраста и семь поз. Раздел дизайна 6.6, 8.
 *
 * Кот рисуется пиксельным спрайтом из `src/art/sprites.ts`: один раз
 * собирается буфер на сетке 270×480 и выводится на экран целыми пикселями.
 * Поэтому в игре нет ни сглаживания, ни полупрозрачных краёв — только честные
 * пиксели с чёрным контуром в один пиксель сетки.
 *
 * Прозрачность вызывающего кода модуль не меняет на входе и восстанавливает
 * на выходе: его альфы — это альфа вызывающего кода, умноженная на множитель
 * модуля.
 */
import type { DrawCtx } from './draw';
import type { CatAge } from '../config/cat';
import { CAT_POSES, catSpriteAnchored } from '../art/sprites';
import type { CatPose } from '../art/sprites';
import { drawSpriteAnchored } from './pixels';

export type { CatPose };

/** Все позы: в этом порядке кот показан на листе образцов. */
export { CAT_POSES };

/** Полуразмер области, в которую помещается любой спрайт кота, px. */
export const CAT_BOX = 70;

/** Пропорции кота: полуширина тела и отношение радиуса головы к телу. */
export const CAT_SHAPE: Record<CatAge, { body: number; headRatio: number }> = {
  kitten: { body: 20, headRatio: 0.85 },
  teen: { body: 28, headRatio: 0.66 },
  adult: { body: 34, headRatio: 0.6 },
  senior: { body: 34, headRatio: 0.62 },
};

/** Сколько раз в секунду хвост переходит из одного положения в другое. */
const TAIL_RATE = 2;

/**
 * Рисует кота в локальных координатах с центром тела в (0, 0).
 *
 * Положение и поворот делает вызывающий код: спрайт всегда стоит на пиксельной
 * сетке, поэтому кот не поворачивается на угол — вместо этого зеркалится.
 *
 * @param ctx холст
 * @param age возраст кота
 * @param pose поза
 * @param t время: по нему качается хвост
 * @param opts `flip` — зеркалить спрайт, кот смотрит влево
 */
export function drawCat(
  ctx: DrawCtx,
  age: CatAge,
  pose: CatPose,
  t: number,
  opts?: { flip?: boolean },
): void {
  const base = ctx.globalAlpha;
  const frame = Math.floor(Math.max(0, t) * TAIL_RATE) % 2;
  const built = catSpriteAnchored(age, pose, frame, opts?.flip === true);
  drawSpriteAnchored(ctx, built.sprite, built.anchor, 0, 0);
  ctx.globalAlpha = base;
}
