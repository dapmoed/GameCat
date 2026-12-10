/**
 * Появление врагов: из-под мебели, а не с края экрана.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { advance } from '../../src/core/step';
import { spawnEnemy } from '../../src/core/enemies';
import {
  behindEdge,
  clearedEdge,
  outwardDirection,
  randomSpawnPlace,
} from '../../src/core/placement';
import { createRng } from '../../src/core/rng';
import { ENEMIES } from '../../src/config/enemies';
import { FURNITURE, ROOM_IDS, roomExits } from '../../src/config/rooms';
import type { RoomId } from '../../src/config/rooms';
import { SCREEN } from '../../src/config/screen';

describe('кромки мебели', () => {
  it('в каждой комнате есть выходы из-под мебели', () => {
    for (const room of ROOM_IDS) {
      expect(roomExits(room).length).toBeGreaterThan(0);
    }
  });

  it('выход лежит на границе мебели и пола', () => {
    for (const room of ROOM_IDS) {
      for (const edge of roomExits(room)) {
        const middle = (edge.from + edge.to) / 2;
        const out = outwardDirection(edge);
        const onEdge =
          edge.axis === 'x' ? { x: middle, y: edge.line } : { x: edge.line, y: middle };
        const inside = { x: onEdge.x - out.x * 4, y: onEdge.y - out.y * 4 };
        const outside = { x: onEdge.x + out.x * 4, y: onEdge.y + out.y * 4 };
        // По одну сторону кромки мебель, по другую — пол.
        expect(onFurniture(room, inside)).toBe(true);
        expect(onFurniture(room, outside)).toBe(false);
      }
    }
  });

  it('выходы не на краю экрана', () => {
    for (const room of ROOM_IDS) {
      for (const edge of roomExits(room)) {
        expect(edge.line).toBeGreaterThan(0);
        expect(edge.line).toBeLessThan(edge.axis === 'x' ? SCREEN.height : SCREEN.width);
        expect(edge.from).toBeGreaterThanOrEqual(0);
        expect(edge.to).toBeLessThanOrEqual(edge.axis === 'x' ? SCREEN.width : SCREEN.height);
      }
    }
  });
});

describe('появление врага', () => {
  it('враг появляется за кромкой мебели', () => {
    const rng = createRng(7);
    for (const room of ROOM_IDS) {
      for (let i = 0; i < 20; i++) {
        const place = randomSpawnPlace(rng, room, 'mouse');
        expect(place).not.toBeNull();
        const edge = place!.edge;
        const value = edge.axis === 'x' ? place!.y : place!.x;
        expect(behindEdge(value, edge)).toBe(true);
      }
    }
  });

  it('враг появляется далеко от кота', () => {
    const rng = createRng(11);
    for (const room of ROOM_IDS) {
      for (let i = 0; i < 20; i++) {
        const place = randomSpawnPlace(rng, room, 'mouse')!;
        const distance = Math.hypot(place.x - SCREEN.catX, place.y - SCREEN.catY);
        expect(distance).toBeGreaterThanOrEqual(300);
      }
    }
  });

  it('враг выходит из-под мебели и бежит вдоль неё к коту', () => {
    const state = createGameState(3);
    state.phase = 'fight';
    state.wave.room = 'kitchen';
    const place = randomSpawnPlace(createRng(5), 'kitchen', 'mouse')!;
    const enemy = spawnEnemy(state, 'mouse', place.x, place.y, place.edge, place.rail);

    // Точка вдоль мебели: она дальше от кота, чем сам выход.
    expect(place.rail).not.toBeNull();
    advance(state, 0.2);
    // Враг выбрался из-за кромки и ползёт вдоль мебели, а не к коту сразу.
    expect(behindEdge(place.edge.axis === 'x' ? enemy.y : enemy.x, place.edge)).toBe(false);
    expect(enemy.rail).not.toBeNull();
  });

  it('враг вылезает из-под мебели и потом ползёт к коту', () => {
    const state = createGameState(3);
    state.phase = 'fight';
    state.wave.room = 'kitchen';
    const place = randomSpawnPlace(createRng(5), 'kitchen', 'mouse')!;
    const enemy = spawnEnemy(state, 'mouse', place.x, place.y, place.edge);

    const start = { x: enemy.x, y: enemy.y };
    advance(state, 1);
    // За секунду враг выбрался из-за кромки.
    expect(behindEdge(place.edge.axis === 'x' ? enemy.y : enemy.x, place.edge)).toBe(false);
    // И двинулся в сторону кота.
    const toCat = Math.hypot(SCREEN.catX - enemy.x, SCREEN.catY - enemy.y);
    const fromStart = Math.hypot(SCREEN.catX - start.x, SCREEN.catY - start.y);
    expect(toCat).toBeLessThan(fromStart);
  });
});

describe('выход из-под мебели', () => {
  it('рельс бега проходит за силуэтом врага', () => {
    for (const room of ROOM_IDS) {
      for (const kind of ['mouse', 'rat'] as const) {
        const rng = createRng(3);
        for (let i = 0; i < 10; i++) {
          const place = randomSpawnPlace(rng, room, kind)!;
          const edge = place.edge;
          const railValue = edge.axis === 'x' ? place.rail.y : place.rail.x;
          // Рельс дальше силуэта: иначе враг, который бежит вдоль мебели,
          // всё время пересекает кромку, и его срезает.
          expect(Math.abs(railValue - edge.line)).toBeGreaterThanOrEqual(
            ENEMIES[kind].spriteHalf,
          );
        }
      }
    }
  });

  it('враг выходит из-под кромки целиком, а не только центром', () => {
    const state = createGameState(3);
    state.phase = 'fight';
    state.wave.room = 'kitchen';
    const place = randomSpawnPlace(createRng(5), 'kitchen', 'mouse')!;
    const enemy = spawnEnemy(state, 'mouse', place.x, place.y, place.edge, place.rail);
    advance(state, 1);
    const value = place.edge.axis === 'x' ? enemy.y : enemy.x;
    expect(clearedEdge(value, place.edge, ENEMIES.mouse.spriteHalf)).toBe(true);
  });

  it('враг, бегущий вдоль мебели, не попадает под неё', () => {
    for (const room of ROOM_IDS) {
      for (const kind of ['mouse', 'cockroach', 'rat'] as const) {
        const half = ENEMIES[kind].spriteHalf;
        const rng = createRng(17);
        for (let i = 0; i < 60; i++) {
          const place = randomSpawnPlace(rng, room, kind)!;
          // Рельс и силуэт врага на рельсе не должны попадать под мебель:
          // иначе слой мебели спрятал бы бегущего врага.
          expect(onFurniture(room, place.rail)).toBe(false);
          for (const dx of [-half, 0, half]) {
            for (const dy of [-half, 0, half]) {
              expect(
                onFurniture(room, { x: place.rail.x + dx, y: place.rail.y + dy }),
              ).toBe(false);
            }
          }
        }
      }
    }
  });

  it('дошёл до рельса — больше не привязан к мебели', () => {
    const state = createGameState(3);
    state.phase = 'fight';
    state.wave.room = 'kitchen';
    const place = randomSpawnPlace(createRng(5), 'kitchen', 'mouse')!;
    const enemy = spawnEnemy(state, 'mouse', place.x, place.y, place.edge, place.rail);
    advance(state, 12);
    expect(enemy.rail).toBeNull();
    expect(enemy.edge).toBeNull();
  });
});

/**
 * Есть ли мебель в точке комнаты.
 *
 * @param room комната
 * @param point точка в логических координатах
 */
function onFurniture(room: RoomId, point: { x: number; y: number }): boolean {
  return FURNITURE[room].some(
    (rect) =>
      point.x >= rect.x &&
      point.x <= rect.x + rect.w &&
      point.y >= rect.y &&
      point.y <= rect.y + rect.h,
  );
}
