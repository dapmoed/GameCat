import { describe, it, expect } from 'vitest';
import { drawEnemy, ENEMY_BOX } from '../../src/render/enemies';
import { ENEMY_KINDS, ENEMIES } from '../../src/config/enemies';
import { PALETTE } from '../../src/config/palette';
import { createRecorder } from '../helpers/recorder';
import { rgb } from '../helpers/colors';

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

    it(`${kind}: помещается в свою область во всех направлениях`, () => {
      for (const dir of ['up', 'right', 'down', 'left'] as const) {
        const r = createRecorder();
        drawEnemy(r.ctx, kind, 0.3, { dir });
        expect(r.hasNaN).toBe(false);
        expectInside(ENEMY_BOX[kind], r.bounds());
      }
    });
  }

  it('у ядовитых врагов есть значок черепа', () => {
    for (const kind of ['poisonMouse', 'poisonCockroach'] as const) {
      const r = createRecorder();
      drawEnemy(r.ctx, kind, 0.3);
      expect(r.fills).toContain(rgb(PALETTE.badges.skull));
    }
  });

  it('у мыши-разгона есть значок молнии', () => {
    const r = createRecorder();
    drawEnemy(r.ctx, 'boostMouse', 0.3);
    expect(r.fills).toContain(rgb(PALETTE.badges.bolt));
  });

  it('таракан-сытость светится', () => {
    const r = createRecorder();
    drawEnemy(r.ctx, 'fullCockroach', 0.3);
    expect(r.fills).toContain(rgb(PALETTE.badges.glow));
  });

  it('область врага не меньше его радиуса', () => {
    for (const kind of ENEMY_KINDS) {
      expect(ENEMY_BOX[kind]).toBeGreaterThanOrEqual(ENEMIES[kind].radius);
    }
  });

  it('тело мыши и крысы заметно больше радиуса попадания', () => {
    for (const kind of ['mouse', 'poisonMouse', 'boostMouse', 'goldMouse', 'rat'] as const) {
      const r = createRecorder();
      drawEnemy(r.ctx, kind, 0.3);
      const b = r.bounds()!;
      const radius = ENEMIES[kind].radius;
      // Нос врага выходит за радиус попадания: игрок видит, куда целить.
      expect(b.maxX).toBeGreaterThan(radius);
      // При этом спрайт не разрастается: длина от хвоста до носа — от трёх до
      // шести радиусов.
      expect(b.maxX - b.minX).toBeGreaterThan(radius * 3);
      expect(b.maxX - b.minX).toBeLessThan(radius * 6);
    }
  });

  it('оглушённый враг нарисован иначе, чем обычный', () => {
    const normal = createRecorder();
    drawEnemy(normal.ctx, 'mouse', 0.3);
    const stunned = createRecorder();
    drawEnemy(stunned.ctx, 'mouse', 0.3, { stunned: true });
    // Оглушённый враг лежит: и силуэт, и набор цветов у него другие.
    expect(stunned.fills).not.toEqual(normal.fills);
    expect(stunned.bounds()).not.toEqual(normal.bounds());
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

  it('влево враг — зеркало вправо', () => {
    const right = createRecorder();
    drawEnemy(right.ctx, 'mouse', 0.3, { dir: 'right' });
    const left = createRecorder();
    drawEnemy(left.ctx, 'mouse', 0.3, { dir: 'left' });
    // Оба направления — один и тот же силуэт, только зеркальный.
    const r = right.bounds()!;
    const l = left.bounds()!;
    expect(r.maxX - r.minX).toBeCloseTo(l.maxX - l.minX, 5);
  });
});
