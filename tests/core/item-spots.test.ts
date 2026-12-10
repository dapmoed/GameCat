/**
 * Геометрия мест находок: зоны нажатия не перекрываются и не залезают под
 * шкалы, границу холста и карточку справки. План этапа 1.
 */
import { describe, expect, it } from 'vitest';
import { ITEM_SPOTS } from '../../src/config/items';
import { SCREEN, HUD } from '../../src/config/screen';
import { CARD } from '../../src/game/help';
import type { RoomId } from '../../src/config/rooms';

const ROOMS: RoomId[] = ['kitchen', 'pantry', 'attic'];
/** Радиус нажатия вокруг спрайта: зона нажатия целиком. */
const R = SCREEN.itemHitRadius;
/** Нижняя граница шкал: под ней находки стоять не могут. */
const HUD_BOTTOM = Math.max(
  HUD.counter.y + HUD.counter.h,
  HUD.hint.y + HUD.hint.h,
  HUD.ball.y + HUD.ball.h,
  HUD.score.y + HUD.score.h,
);

describe('места находок', () => {
  it('в каждой комнате ровно пятнадцать мест', () => {
    for (const room of ROOMS) expect(ITEM_SPOTS[room]).toHaveLength(15);
  });

  it('места в комнате не повторяются', () => {
    for (const room of ROOMS) {
      const keys = ITEM_SPOTS[room].map((spot) => `${spot.x}:${spot.y}`);
      expect(new Set(keys).size).toBe(15);
    }
  });

  it('зоны нажатия соседних мест не перекрываются', () => {
    for (const room of ROOMS) {
      const points = ITEM_SPOTS[room].map((spot) => ({ x: spot.x * 2, y: spot.y * 2 }));
      for (let i = 0; i < points.length; i++) {
        for (let j = i + 1; j < points.length; j++) {
          const distance = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y);
          expect(distance).toBeGreaterThanOrEqual(R * 2);
        }
      }
    }
  });

  it('места помещаются в холст и не залезают под шкалы', () => {
    for (const room of ROOMS) {
      for (const spot of ITEM_SPOTS[room]) {
        const x = spot.x * 2;
        const y = spot.y * 2;
        expect(x - R).toBeGreaterThanOrEqual(0);
        expect(x + R).toBeLessThanOrEqual(SCREEN.width);
        expect(y - R).toBeGreaterThanOrEqual(HUD_BOTTOM);
        expect(y + R).toBeLessThanOrEqual(SCREEN.height);
      }
    }
  });

  it('места не попадают под карточку справки о враге', () => {
    for (const room of ROOMS) {
      for (const spot of ITEM_SPOTS[room]) {
        const x = spot.x * 2;
        const y = spot.y * 2;
        const outsideCard =
          x + R < CARD.x ||
          x - R > CARD.x + CARD.w ||
          y + R < CARD.y ||
          y - R > CARD.y + CARD.h;
        expect(outsideCard).toBe(true);
      }
    }
  });

  it('в каждой комнате свой набор силуэтов мебели', () => {
    const sprites = (room: RoomId) => new Set(ITEM_SPOTS[room].flatMap((spot) => spot.sprites));
    expect([...sprites('kitchen')].sort()).toEqual(['cup', 'plate']);
    expect([...sprites('pantry')].sort()).toEqual(['jar', 'sack']);
    expect([...sprites('attic')].sort()).toEqual(['box', 'spool']);
  });

  it('счётчик прогресса помещается в шкалы', () => {
    expect(HUD.counter.y + HUD.counter.h).toBeLessThan(HUD.hint.y);
  });
});
