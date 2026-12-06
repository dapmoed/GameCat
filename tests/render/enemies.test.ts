import { describe, it, expect } from 'vitest';
import { drawEnemy, ENEMY_BOX } from '../../src/render/enemies';
import { ENEMY_KINDS, ENEMIES } from '../../src/config/enemies';
import { PALETTE } from '../../src/config/palette';
import { createRecorder } from '../helpers/recorder';

function expectInside(box: number, b: ReturnType<ReturnType<typeof createRecorder>['bounds']>) {
  expect(b).not.toBeNull();
  expect(b!.minX).toBeGreaterThanOrEqual(-box);
  expect(b!.maxX).toBeLessThanOrEqual(box);
  expect(b!.minY).toBeGreaterThanOrEqual(-box);
  expect(b!.maxY).toBeLessThanOrEqual(box);
}

describe('враги', () => {
  for (const kind of ENEMY_KINDS) {
    it(`${kind}: помещается в свою область`, () => {
      const r = createRecorder();
      drawEnemy(r.ctx, kind, 0.3);
      expect(r.hasNaN).toBe(false);
      expectInside(ENEMY_BOX[kind], r.bounds());
    });

    it(`${kind}: оглушённый вид помещается в ту же область`, () => {
      const r = createRecorder();
      drawEnemy(r.ctx, kind, 0.3, { stunned: true });
      expect(r.hasNaN).toBe(false);
      expectInside(ENEMY_BOX[kind], r.bounds());
    });
  }

  it('у ядовитых врагов есть значок черепа', () => {
    for (const kind of ['poisonMouse', 'poisonCockroach'] as const) {
      const r = createRecorder();
      drawEnemy(r.ctx, kind, 0.3);
      expect(r.fills).toContain(PALETTE.badges.skull);
    }
  });

  it('у мыши-разгона есть значок молнии', () => {
    const r = createRecorder();
    drawEnemy(r.ctx, 'boostMouse', 0.3);
    expect(r.fills).toContain(PALETTE.badges.bolt);
  });

  it('таракан-сытость светится', () => {
    const r = createRecorder();
    drawEnemy(r.ctx, 'fullCockroach', 0.3);
    expect(r.fills).toContain(PALETTE.badges.glow);
  });

  it('область врага не меньше его радиуса', () => {
    for (const kind of ENEMY_KINDS) {
      expect(ENEMY_BOX[kind]).toBeGreaterThanOrEqual(ENEMIES[kind].radius);
    }
  });

  it('тело мыши и крысы шириной в два радиуса', () => {
    for (const kind of ['mouse', 'poisonMouse', 'boostMouse', 'goldMouse', 'rat'] as const) {
      const r = createRecorder();
      drawEnemy(r.ctx, kind, 0.3);
      // Нос врага — ровно на радиусе от центра: тело тянется от -radius до +radius.
      expect(r.bounds()!.maxX).toBeCloseTo(ENEMIES[kind].radius, 5);
    }
  });

  it('оглушённый враг нарисован иначе, чем обычный', () => {
    const normal = createRecorder();
    drawEnemy(normal.ctx, 'mouse', 0.3);
    const stunned = createRecorder();
    drawEnemy(stunned.ctx, 'mouse', 0.3, { stunned: true });
    // У оглушённого мыши глаза закрыты линией, а не точкой: заливок на одну меньше.
    expect(stunned.fills.length).toBe(normal.fills.length - 1);
  });

  it('лапы и усики движутся со временем', () => {
    const samples = [0, 0.26, 0.52, 0.79, 1.05].map((t) => {
      const r = createRecorder();
      drawEnemy(r.ctx, 'cockroach', t);
      return r.bounds()!;
    });
    const spread = (pick: (b: (typeof samples)[number]) => number): number => {
      const values = samples.map(pick);
      return Math.max(...values) - Math.min(...values);
    };
    expect(spread((b) => b.minY)).toBeGreaterThan(0.5);
    expect(spread((b) => b.maxY)).toBeGreaterThan(0.2);
  });
});
