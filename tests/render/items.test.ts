/**
 * Скрытые предметы: девять видов из таблицы дизайна 6.4.
 *
 * Предмет рисуется картинкой из пакета редизайна: у каждого предмета есть
 * вариант под комнату, и именно он попадает на пол. Блик появляется в те же
 * моменты, что и раньше.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { drawFurnitureItem, drawItem, ITEM_BOX } from '../../src/render/items';
import { ITEMS } from '../../src/config/items';
import { ROOM_IDS } from '../../src/config/rooms';
import { SCREEN } from '../../src/config/screen';
import { EXTRAS, itemPath } from '../../src/redesign/manifest';
import { createRecorder } from '../helpers/recorder';
import { contentRect, stubArt } from '../helpers/art';

const GLINT_TIME = SCREEN.itemGlintEvery + 0.1;

describe('скрытые предметы', () => {
  beforeEach(() => {
    stubArt();
  });

  for (const item of ITEMS) {
    for (const room of item.rooms) {
      it(`${item.kind} / ${room}: рисует вариант своей комнаты`, () => {
        const r = createRecorder();
        drawItem(r.ctx, item.kind, room, 0);
        expect(r.hasNaN).toBe(false);
        expect(r.images).toHaveLength(1);
        expect(r.images[0].path).toBe(itemPath(item.kind, room)!);
      });

      it(`${item.kind} / ${room}: видимая часть помещается в ±${ITEM_BOX} px`, () => {
        const box = contentRect(itemPath(item.kind, room)!);
        expect(box.x).toBeGreaterThanOrEqual(-ITEM_BOX);
        expect(box.x + box.w).toBeLessThanOrEqual(ITEM_BOX);
        expect(box.y).toBeGreaterThanOrEqual(-ITEM_BOX);
        expect(box.y + box.h).toBeLessThanOrEqual(ITEM_BOX);
      });

      it(`${item.kind} / ${room}: вне блика блика нет`, () => {
        const r = createRecorder();
        drawItem(r.ctx, item.kind, room, 0);
        expect(r.images.map((image) => image.path)).not.toContain(EXTRAS.glint);
      });

      it(`${item.kind} / ${room}: в момент блика блик есть`, () => {
        const r = createRecorder();
        drawItem(r.ctx, item.kind, room, GLINT_TIME);
        expect(r.images.map((image) => image.path)).toContain(EXTRAS.glint);
      });
    }
  }

  it('у предметов разных комнат разные файлы', () => {
    // Предмет в кухне и в чердаке не должен выглядеть одинаково: иначе
    // подсказка «цвет комнаты» ничего не значит.
    const kitchen = itemPath('catnip', 'kitchen')!;
    const attic = itemPath('catnip', 'attic')!;
    expect(kitchen).not.toBe(attic);
  });

  it('необычное время не ломает рисунок', () => {
    const times = [0, -1, 0.5, -0.2, 1e9, NaN, Infinity, -Infinity];
    for (const item of ITEMS) {
      for (const room of item.rooms) {
        for (const t of times) {
          const r = createRecorder();
          drawItem(r.ctx, item.kind, room, t);
          expect(r.hasNaN).toBe(false);
          expect(r.images.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('блик длится как в SCREEN и начинается каждые itemGlintEvery с', () => {
    const every = SCREEN.itemGlintEvery;
    const duration = SCREEN.itemGlintDuration;
    const withGlint = [
      every,
      every + 0.1,
      every + duration - 0.1,
      every + duration,
      2 * every,
      3 * every + 0.1,
      3 * every + duration,
      4 * every + duration,
      5 * every + duration,
    ];
    const withoutGlint = [
      0,
      0.2,
      every - 0.1,
      every + duration + 0.01,
      2 * every - 0.1,
      2 * every + 0.9,
      3 * every + duration + 0.01,
      3 * every + 0.9,
    ];
    for (const item of ITEMS) {
      for (const room of item.rooms) {
        for (const t of withGlint) {
          const r = createRecorder();
          drawItem(r.ctx, item.kind, room, t);
          expect(r.images.map((image) => image.path)).toContain(EXTRAS.glint);
        }
        for (const t of withoutGlint) {
          const r = createRecorder();
          drawItem(r.ctx, item.kind, room, t);
          expect(r.images.map((image) => image.path)).not.toContain(EXTRAS.glint);
        }
      }
    }
  });

  it('предмет рисуется одинаково от кадра к кадру', () => {
    for (const item of ITEMS) {
      for (const room of item.rooms) {
        const r = createRecorder();
        drawItem(r.ctx, item.kind, room, 3.1);
        const images = [...r.images];
        drawItem(r.ctx, item.kind, room, 3.1);
        expect(r.images.slice(images.length)).toEqual(images);
      }
    }
  });

  it('у каждой комнаты есть предметы', () => {
    for (const room of ROOM_IDS) {
      const kinds = ITEMS.filter((item) => item.rooms.includes(room));
      expect(kinds.length).toBeGreaterThan(0);
    }
  });
});

describe('вещи B1', () => {
  beforeEach(() => stubArt());

  it('контур — отдельный кадр того же спрайта', () => {
    const r = createRecorder();
    drawFurnitureItem(r.ctx, 'plate', 400, 800, true);
    expect(r.images.map(({ path }) => path)).toEqual([
      'sprites/furniture-items/plate-outline.png',
      'sprites/furniture-items/plate.png',
    ]);
  });

  it('обычная вещь рисуется без контура и подсказок', () => {
    const r = createRecorder();
    drawFurnitureItem(r.ctx, 'plate', 400, 800, false);
    expect(r.images.map(({ path }) => path)).toEqual(['sprites/furniture-items/plate.png']);
  });
});
