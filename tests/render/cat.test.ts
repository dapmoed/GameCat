/**
 * Кот: четыре возраста и семь поз. Раздел дизайна 6.6, 8.
 *
 * Кот рисуется картинкой из пакета редизайна: проверяем, что выбран нужный
 * файл, что он стоит по опорной точке из манифеста и что видимая часть
 * помещается в свою область.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { drawCat, CAT_POSES, CAT_BOX } from '../../src/render/cat';
import { STAGE_ORDER } from '../../src/config/cat';
import { catFramePath, assetPivot, assetSize } from '../../src/redesign/manifest';
import { GRID_SCALE } from '../../src/render/pixels';
import { createRecorder } from '../helpers/recorder';
import { contentRect, stubArt } from '../helpers/art';

describe('кот', () => {
  beforeEach(() => {
    stubArt();
  });

  for (const age of STAGE_ORDER) {
    for (const pose of CAT_POSES) {
      it(`${age} / ${pose}: рисует свой файл по опорной точке`, () => {
        const path = catFramePath(age, pose)!;
        const r = createRecorder();
        drawCat(r.ctx, age, pose, 0);
        expect(r.hasNaN).toBe(false);
        expect(r.images).toHaveLength(1);
        expect(r.images[0].path).toBe(path);

        const [width, height] = assetSize(path);
        const [px, py] = assetPivot(path);
        expect(r.images[0].w).toBe(width * GRID_SCALE);
        expect(r.images[0].h).toBe(height * GRID_SCALE);
        expect(r.images[0].x).toBe(-px * GRID_SCALE);
        expect(r.images[0].y).toBe(-py * GRID_SCALE);
      });

      it(`${age} / ${pose}: видимая часть помещается в ±${CAT_BOX} px`, () => {
        const path = catFramePath(age, pose)!;
        const box = contentRect(path);
        expect(box.x).toBeGreaterThanOrEqual(-CAT_BOX);
        expect(box.x + box.w).toBeLessThanOrEqual(CAT_BOX);
        // Кот стоит на опорной точке: он выше неё, а не вокруг неё.
        expect(box.y + box.h).toBeLessThanOrEqual(0);
        expect(box.y).toBeGreaterThan(-3 * CAT_BOX);
      });
    }
  }

  it('у каждой позы свой файл', () => {
    for (const age of STAGE_ORDER) {
      const paths = CAT_POSES.map((pose) => catFramePath(age, pose)!);
      expect(new Set(paths).size).toBe(CAT_POSES.length);
    }
  });

  it('возрасты отличаются друг от друга', () => {
    const paths = STAGE_ORDER.map((age) => catFramePath(age, 'sit')!);
    expect(new Set(paths).size).toBe(STAGE_ORDER.length);
  });

  it('влево кот — зеркало вправо', () => {
    const right = createRecorder();
    drawCat(right.ctx, 'adult', 'sit', 0);
    const left = createRecorder();
    drawCat(left.ctx, 'adult', 'sit', 0, { flip: true });
    expect(left.images[0].path).toBe(right.images[0].path);
    // Место на экране то же: зеркалится картинка, а не точка опоры.
    expect(left.images[0].x).toBe(right.images[0].x);
    expect(left.images[0].y).toBe(right.images[0].y);
    expect(left.images[0].w).toBe(right.images[0].w);
  });

  it('позы кота отличаются друг от друга', () => {
    const heights = CAT_POSES.map((pose) => {
      const r = createRecorder();
      drawCat(r.ctx, 'adult', pose, 0);
      return contentRect(catFramePath('adult', pose)!).h;
    });
    expect(new Set(heights).size).toBeGreaterThan(1);
  });
});
