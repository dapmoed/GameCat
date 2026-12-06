import { describe, it, expect } from 'vitest';
import { drawCat, CAT_POSES, CAT_BOX, CAT_SHAPE } from '../../src/render/cat';
import { STAGE_ORDER } from '../../src/config/cat';
import { createRecorder } from '../helpers/recorder';

describe('кот', () => {
  it('семь поз', () => {
    expect(CAT_POSES).toHaveLength(7);
  });

  for (const age of STAGE_ORDER) {
    for (const pose of CAT_POSES) {
      it(`${age} / ${pose}: рисуется и помещается в ±${CAT_BOX} px`, () => {
        const r = createRecorder();
        drawCat(r.ctx, age, pose, 0.3);
        const b = r.bounds();
        expect(r.hasNaN).toBe(false);
        expect(b).not.toBeNull();
        expect(b!.minX).toBeGreaterThanOrEqual(-CAT_BOX);
        expect(b!.maxX).toBeLessThanOrEqual(CAT_BOX);
        expect(b!.minY).toBeGreaterThanOrEqual(-CAT_BOX);
        expect(b!.maxY).toBeLessThanOrEqual(CAT_BOX);
        expect(b!.maxX - b!.minX).toBeGreaterThan(40);
      });
    }
  }

  it('котёнок меньше взрослого, а голова у него относительно больше', () => {
    expect(CAT_SHAPE.kitten.body).toBeLessThan(CAT_SHAPE.teen.body);
    expect(CAT_SHAPE.teen.body).toBeLessThan(CAT_SHAPE.adult.body);
    expect(CAT_SHAPE.kitten.headRatio).toBeGreaterThan(CAT_SHAPE.adult.headRatio);
  });

  it('хвост качается со временем', () => {
    const boundsAt = (t: number) => {
      const r = createRecorder();
      drawCat(r.ctx, 'adult', 'sit', t);
      return r.bounds()!;
    };
    const first = boundsAt(0);
    const second = boundsAt(1.6);
    expect(Math.abs(first.minX - second.minX)).toBeGreaterThan(1);
  });
});
