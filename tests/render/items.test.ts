import { describe, it, expect } from 'vitest';
import { drawItem, ITEM_BOX } from '../../src/render/items';
import { ITEMS } from '../../src/config/items';
import { ROOM_IDS } from '../../src/config/rooms';
import { SCREEN } from '../../src/config/screen';
import { PALETTE } from '../../src/config/palette';
import { createRecorder } from '../helpers/recorder';

const GLINT_TIME = SCREEN.itemGlintEvery + 0.1;

/** Наибольшая разница двух цветов по каналам R, G, B. */
function colorDistance(a: string, b: string): number {
  const parse = (hex: string): number[] => [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
  const pa = parse(a);
  const pb = parse(b);
  return Math.max(
    Math.abs(pa[0] - pb[0]),
    Math.abs(pa[1] - pb[1]),
    Math.abs(pa[2] - pb[2]),
  );
}

/** Порог различия цвета пола и корпуса предмета. */
const VISIBLE_DIFF = 20;

/** Порог различия корпуса предмета и его деталей. */
const DETAIL_DIFF = 15;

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

  it('корпус предмета виден и на светлой, и на тёмной плитке', () => {
    for (const item of ITEMS) {
      for (const room of item.rooms) {
        const pal = PALETTE.rooms[room];
        const r = createRecorder();
        drawItem(r.ctx, item.kind, room, 0);
        const colors = r.fills.filter((color) => color !== PALETTE.items.glint);
        // Часть предмета должна отличаться от обоих цветов пола: иначе на
        // половине кухонной плитки предмет не виден вовсе.
        const visible = colors.some(
          (color) =>
            colorDistance(color, pal.floor) >= VISIBLE_DIFF &&
            colorDistance(color, pal.floorAlt) >= VISIBLE_DIFF,
        );
        expect(visible).toBe(true);
      }
    }
  });

  it('корпус предмета отличается от обоих цветов пола своей комнаты', () => {
    for (const room of ROOM_IDS) {
      const pal = PALETTE.rooms[room];
      // Корпус — цвет линий комнаты: на кухне это тёмная линия шва, и она
      // должна читаться и на светлой плитке, и на тёмной.
      expect(colorDistance(pal.line, pal.floor)).toBeGreaterThanOrEqual(VISIBLE_DIFF);
      expect(colorDistance(pal.line, pal.floorAlt)).toBeGreaterThanOrEqual(VISIBLE_DIFF);
    }
  });

  it('предмет не нарисован цветом клетки пола', () => {
    for (const item of ITEMS) {
      for (const room of item.rooms) {
        const pal = PALETTE.rooms[room];
        const r = createRecorder();
        drawItem(r.ctx, item.kind, room, 0);
        // На кухне `floorAlt` — это цвет целой тёмной плитки: часть предмета
        // такого цвета на ней пропадает. Поэтому предмет этот цвет не берёт.
        expect(r.fills).not.toContain(pal.floorAlt);
      }
    }
  });

  it('корпус предмета нарисован цветом линий комнаты', () => {
    for (const item of ITEMS) {
      for (const room of item.rooms) {
        const pal = PALETTE.rooms[room];
        const r = createRecorder();
        drawItem(r.ctx, item.kind, room, 0);
        expect(r.fills).toContain(pal.line);
      }
    }
  });

  it('детали предмета не пропадают в корпусе', () => {
    for (const item of ITEMS) {
      for (const room of item.rooms) {
        const pal = PALETTE.rooms[room];
        const r = createRecorder();
        drawItem(r.ctx, item.kind, room, 0);
        const details = r.fills.filter(
          (color) => color !== PALETTE.items.glint && color !== pal.line,
        );
        for (const detail of details) {
          expect(colorDistance(detail, pal.line)).toBeGreaterThanOrEqual(DETAIL_DIFF);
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
