import { describe, it, expect } from 'vitest';
import { drawItem, ITEM_BOX } from '../../src/render/items';
import { ITEMS } from '../../src/config/items';
import { SCREEN } from '../../src/config/screen';
import { PALETTE } from '../../src/config/palette';
import { createRecorder } from '../helpers/recorder';

const GLINT_TIME = SCREEN.itemGlintEvery + 0.1;

describe('скрытые предметы', () => {
  for (const item of ITEMS) {
    for (const room of item.rooms) {
      it(`${item.kind} / ${room}: помещается в ±${ITEM_BOX} px и без блика, и с бликом`, () => {
        for (const t of [0, GLINT_TIME]) {
          const r = createRecorder();
          drawItem(r.ctx, item.kind, room, t);
          const b = r.bounds();
          expect(r.hasNaN).toBe(false);
          expect(b).not.toBeNull();
          expect(b!.minX).toBeGreaterThanOrEqual(-ITEM_BOX);
          expect(b!.maxX).toBeLessThanOrEqual(ITEM_BOX);
          expect(b!.minY).toBeGreaterThanOrEqual(-ITEM_BOX);
          expect(b!.maxY).toBeLessThanOrEqual(ITEM_BOX);
        }
      });

      it(`${item.kind} / ${room}: вне блика цвет блика не используется`, () => {
        const r = createRecorder();
        drawItem(r.ctx, item.kind, room, 0);
        expect(r.fills).not.toContain(PALETTE.items.glint);
      });

      it(`${item.kind} / ${room}: в момент блика цвет блика используется`, () => {
        const r = createRecorder();
        drawItem(r.ctx, item.kind, room, GLINT_TIME);
        expect(r.fills).toContain(PALETTE.items.glint);
      });
    }
  }

  it('предмет что-то рисует', () => {
    for (const item of ITEMS) {
      for (const room of item.rooms) {
        const r = createRecorder();
        drawItem(r.ctx, item.kind, room, 0);
        // Предмет обязан что-то рисовать: иначе проверки ниже проходили бы
        // вхолостую.
        expect(r.fills.length).toBeGreaterThan(0);
      }
    }
  });

  it('вне блика предмет нарисован цветами комнаты', () => {
    for (const item of ITEMS) {
      for (const room of item.rooms) {
        const pal = PALETTE.rooms[room];
        const roomColors = [pal.floor, pal.floorAlt, pal.line, pal.wall];
        const r = createRecorder();
        drawItem(r.ctx, item.kind, room, 0);
        for (const color of r.fills) {
          expect(roomColors).toContain(color);
        }
      }
    }
  });

  it('необычное время не ломает рисунок', () => {
    const times = [0, -1, 0.5, -0.2, 1e9, NaN, Infinity, -Infinity];
    for (const item of ITEMS) {
      for (const room of item.rooms) {
        for (const t of times) {
          const r = createRecorder();
          drawItem(r.ctx, item.kind, room, t);
          const b = r.bounds();
          expect(r.hasNaN).toBe(false);
          expect(b).not.toBeNull();
          expect(b!.minX).toBeGreaterThanOrEqual(-ITEM_BOX);
          expect(b!.maxX).toBeLessThanOrEqual(ITEM_BOX);
          expect(b!.minY).toBeGreaterThanOrEqual(-ITEM_BOX);
          expect(b!.maxY).toBeLessThanOrEqual(ITEM_BOX);
        }
      }
    }
  });

  it('блик длится как в SCREEN и начинается каждые itemGlintEvery с', () => {
    const every = SCREEN.itemGlintEvery;
    const duration = SCREEN.itemGlintDuration;
    // Конец окна блика ведёт себя одинаково во всех циклах: float не должен решать
    // иначе в зависимости от номера цикла.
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
          expect(r.fills).toContain(PALETTE.items.glint);
        }
        for (const t of withoutGlint) {
          const r = createRecorder();
          drawItem(r.ctx, item.kind, room, t);
          expect(r.fills).not.toContain(PALETTE.items.glint);
        }
      }
    }
  });

  it('предмет рисуется одинаково от кадра к кадру', () => {
    for (const item of ITEMS) {
      for (const room of item.rooms) {
        const r = createRecorder();
        drawItem(r.ctx, item.kind, room, 3.1);
        const fills = [...r.fills];
        drawItem(r.ctx, item.kind, room, 3.1);
        expect(r.fills.slice(fills.length)).toEqual(fills);
      }
    }
  });
});
