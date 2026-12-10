/**
 * Геометрия мест находок: зоны нажатия не перекрываются и не залезают под
 * шкалы, границу холста и карточку справки. План этапа 1.
 *
 * Тут же проверка уникальности: в комнате пятнадцать разных вещей, и у
 * каждой свой спрайт.
 */
import { describe, expect, it } from 'vitest';
import { FIND_SPOTS, FINDS, ROOM_FINDS } from '../../src/config/items';
import { SCREEN, HUD } from '../../src/config/screen';
import { CARD } from '../../src/game/help';
import { FURNITURE } from '../../src/config/rooms';
import { MANIFEST } from '../../src/redesign/manifest';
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
    for (const room of ROOMS) expect(FIND_SPOTS[room]).toHaveLength(15);
  });

  it('места в комнате не повторяются', () => {
    for (const room of ROOMS) {
      const keys = FIND_SPOTS[room].map((spot) => `${spot.x}:${spot.y}`);
      expect(new Set(keys).size).toBe(15);
    }
  });

  it('зоны нажатия соседних мест не перекрываются', () => {
    for (const room of ROOMS) {
      const points = FIND_SPOTS[room].map((spot) => ({ x: spot.x * 2, y: spot.y * 2 }));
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
      for (const spot of FIND_SPOTS[room]) {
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
      for (const spot of FIND_SPOTS[room]) {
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

  it('каждая находка лежит на мебели, а не на пустом полу', () => {
    for (const room of ROOMS) {
      for (const spot of FIND_SPOTS[room]) {
        const x = spot.x * 2;
        const y = spot.y * 2;
        const onFurniture = FURNITURE[room].some(
          (rect) => x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h,
        );
        expect(onFurniture, `${room}: ${spot.x},${spot.y}`).toBe(true);
      }
    }
  });

  it('вещь целиком помещается в полосу мебели и не свисает с края', () => {
    for (const room of ROOMS) {
      for (const spot of FIND_SPOTS[room]) {
        const x = spot.x * 2;
        const y = spot.y * 2;
        const inside = FURNITURE[room].some(
          (rect) =>
            x - R / 2 >= rect.x && x + R / 2 <= rect.x + rect.w &&
            y - R / 2 >= rect.y && y + R / 2 <= rect.y + rect.h,
        );
        expect(inside, `${room}: ${spot.x},${spot.y}`).toBe(true);
      }
    }
  });

  it('счётчик прогресса помещается в шкалы', () => {
    expect(HUD.counter.y + HUD.counter.h).toBeLessThan(HUD.hint.y);
  });
});

describe('уникальность находок', () => {
  it('все находки игры разные: сорок пять штук', () => {
    expect(FINDS).toHaveLength(45);
    expect(new Set(FINDS.map((find) => find.kind)).size).toBe(45);
    expect(new Set(FINDS.map((find) => find.name)).size).toBe(45);
  });

  it('в каждой комнате пятнадцать своих находок', () => {
    for (const room of ROOMS) {
      expect(ROOM_FINDS[room]).toHaveLength(15);
      expect(new Set(ROOM_FINDS[room]).size).toBe(15);
      for (const kind of ROOM_FINDS[room]) {
        expect(FINDS.find((find) => find.kind === kind)?.room).toBe(room);
      }
    }
  });

  it('у каждой находки свой спрайт в пакете арта', () => {
    const sprites = MANIFEST.finds.map((find) => find.id);
    expect(new Set(sprites).size).toBe(sprites.length);
    for (const find of FINDS) {
      expect(sprites).toContain(find.kind);
    }
  });
});
