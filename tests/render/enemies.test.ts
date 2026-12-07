/**
 * Враги: восемь видов, оглушение, зеркало. Раздел дизайна 6.3.
 *
 * Враг рисуется картинкой из пакета редизайна: проверяем, что для каждого
 * вида и состояния выбран свой файл, что оглушённый враг отличается от
 * обычного и что «влево» получается зеркалом.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { drawEnemy, ENEMY_BOX } from '../../src/render/enemies';
import { ENEMY_KINDS, ENEMIES } from '../../src/config/enemies';
import { enemyFramePath } from '../../src/redesign/manifest';
import { createRecorder } from '../helpers/recorder';
import { contentRect, stubArt } from '../helpers/art';

describe('враги', () => {
  beforeEach(() => {
    stubArt();
  });

  for (const kind of ENEMY_KINDS) {
    it(`${kind}: рисует свой файл по опорной точке`, () => {
      const path = enemyFramePath(kind, 'active')!;
      const r = createRecorder();
      drawEnemy(r.ctx, kind, 0.3);
      expect(r.hasNaN).toBe(false);
      expect(r.images).toHaveLength(1);
      expect(r.images[0].path).toBe(path);
    });

    it(`${kind}: оглушённый враг — другой файл`, () => {
      const r = createRecorder();
      drawEnemy(r.ctx, kind, 0.3, { stunned: true });
      expect(r.images[0].path).toBe(enemyFramePath(kind, 'stunned')!);
      expect(r.images[0].path).not.toBe(enemyFramePath(kind, 'active')!);
    });

    it(`${kind}: видимая часть помещается в ±${ENEMY_BOX[kind]} px`, () => {
      const box = contentRect(enemyFramePath(kind, 'active')!);
      expect(box.x).toBeGreaterThanOrEqual(-ENEMY_BOX[kind]);
      expect(box.x + box.w).toBeLessThanOrEqual(ENEMY_BOX[kind]);
      expect(box.y).toBeGreaterThanOrEqual(-ENEMY_BOX[kind]);
      expect(box.y + box.h).toBeLessThanOrEqual(ENEMY_BOX[kind]);
    });
  }

  it('у каждого вида врага свой файл', () => {
    const paths = ENEMY_KINDS.map((kind) => enemyFramePath(kind, 'active')!);
    expect(new Set(paths).size).toBe(ENEMY_KINDS.length);
  });

  it('ядовитый враг отличается от обычного: даже в оттенках серого', () => {
    // Разные файлы и разные силуэты: иначе игрок не отличит, кого не трогать.
    for (const [plain, other] of [
      ['mouse', 'poisonMouse'],
      ['cockroach', 'poisonCockroach'],
    ] as const) {
      expect(enemyFramePath(plain, 'active')!).not.toBe(enemyFramePath(other, 'active')!);
      const a = contentRect(enemyFramePath(plain, 'active')!);
      const b = contentRect(enemyFramePath(other, 'active')!);
      expect(a.w).not.toBe(b.w);
      expect(a.h).not.toBe(b.h);
    }
  });

  it('область врага не меньше его радиуса', () => {
    for (const kind of ENEMY_KINDS) {
      expect(ENEMY_BOX[kind]).toBeGreaterThanOrEqual(ENEMIES[kind].radius);
    }
  });

  it('тело мыши и крысы заметно больше радиуса попадания', () => {
    for (const kind of ['mouse', 'poisonMouse', 'boostMouse', 'goldMouse', 'rat'] as const) {
      const box = contentRect(enemyFramePath(kind, 'active')!);
      const radius = ENEMIES[kind].radius;
      // Нос врага выходит за радиус попадания: игрок видит, куда целить.
      expect(box.w).toBeGreaterThan(radius * 2);
      // При этом спрайт не разрастается: длина от хвоста до носа — от трёх до
      // шести радиусов.
      expect(box.w).toBeGreaterThan(radius * 3);
      expect(box.w).toBeLessThan(radius * 6);
    }
  });

  it('влево враг — зеркало вправо', () => {
    const right = createRecorder();
    drawEnemy(right.ctx, 'mouse', 0.3, { dir: 'right' });
    const left = createRecorder();
    drawEnemy(left.ctx, 'mouse', 0.3, { dir: 'left' });
    expect(left.images[0].path).toBe(right.images[0].path);
    expect(left.images[0].x).toBe(right.images[0].x);
    expect(left.images[0].w).toBe(right.images[0].w);
  });

  it('направление вверх и вниз не ломает рисунок', () => {
    for (const dir of ['up', 'right', 'down', 'left'] as const) {
      const r = createRecorder();
      drawEnemy(r.ctx, 'cockroach', 0.3, { dir });
      expect(r.hasNaN).toBe(false);
      expect(r.images).toHaveLength(1);
    }
  });
});
