/**
 * Комнаты и обманки: фон комнаты и детали пола. Раздел дизайна 6.4, 6.5.
 *
 * Комната приходит готовой картинкой 270×480 и выводится на всё поле
 * 540×960 ровно вдвое. Обманка — своя картинка у каждой комнаты.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  drawRoom,
  drawDecoy,
  DECOY_VARIANTS,
  DECOY_BOX,
  NOISE_SCOPES,
  roomNoise,
} from '../../src/render/rooms';
import { ROOM_IDS } from '../../src/config/rooms';
import { SCREEN } from '../../src/config/screen';
import { decoyPath, roomPath, assetSize } from '../../src/redesign/manifest';
import { GRID_SCALE } from '../../src/render/pixels';
import { createRecorder } from '../helpers/recorder';
import { contentRect, stubArt } from '../helpers/art';

describe('комнаты', () => {
  beforeEach(() => {
    stubArt();
  });

  for (const room of ROOM_IDS) {
    it(`${room}: закрывает весь экран`, () => {
      const r = createRecorder();
      drawRoom(r.ctx, room, SCREEN.width, SCREEN.height);
      const b = r.bounds();
      expect(r.hasNaN).toBe(false);
      expect(r.images).toHaveLength(1);
      expect(r.images[0].path).toBe(roomPath(room)!);
      expect(b!.minX).toBeLessThanOrEqual(0);
      expect(b!.minY).toBeLessThanOrEqual(0);
      expect(b!.maxX).toBeGreaterThanOrEqual(SCREEN.width);
      expect(b!.maxY).toBeGreaterThanOrEqual(SCREEN.height);
    });

    it(`${room}: фон выводится целым кратным, пиксели сетки не разъезжаются`, () => {
      const [width, height] = assetSize(roomPath(room)!);
      const r = createRecorder();
      drawRoom(r.ctx, room, SCREEN.width, SCREEN.height);
      expect(r.images[0].w).toBe(width * GRID_SCALE);
      expect(r.images[0].h).toBe(height * GRID_SCALE);
      expect(r.images[0].x).toBe(0);
      expect(r.images[0].y).toBe(0);
    });

    it(`${room}: три вида обманок в пределах ±${DECOY_BOX} px`, () => {
      expect(DECOY_VARIANTS[room]).toBe(3);
      for (let variant = 0; variant < DECOY_VARIANTS[room]; variant++) {
        const r = createRecorder();
        drawDecoy(r.ctx, room, variant);
        const b = r.bounds();
        expect(r.hasNaN).toBe(false);
        expect(b).not.toBeNull();
        expect(r.images[0].path).toBe(decoyPath(room, variant)!);
        const box = contentRect(decoyPath(room, variant)!);
        expect(box.x).toBeGreaterThanOrEqual(-DECOY_BOX);
        expect(box.x + box.w).toBeLessThanOrEqual(DECOY_BOX);
        expect(box.y).toBeGreaterThanOrEqual(-DECOY_BOX);
        expect(box.y + box.h).toBeLessThanOrEqual(DECOY_BOX);
      }
    });

    it(`${room}: обманки комнаты отличаются от обманок другой комнаты`, () => {
      const here = DECOY_VARIANTS[room];
      for (const other of ROOM_IDS) {
        if (other === room) continue;
        const mine = Array.from({ length: here }, (_, index) => decoyPath(room, index)!);
        const theirs = Array.from(
          { length: DECOY_VARIANTS[other] },
          (_, index) => decoyPath(other, index)!,
        );
        for (const path of mine) {
          expect(theirs).not.toContain(path);
        }
      }
    });

    it(`${room}: неизвестный номер вида не ломает рисунок`, () => {
      const variants = [
        DECOY_VARIANTS[room],
        DECOY_VARIANTS[room] + 5,
        1.5,
        -1,
        NaN,
        Infinity,
        -Infinity,
      ];
      for (const variant of variants) {
        const r = createRecorder();
        drawDecoy(r.ctx, room, variant);
        const b = r.bounds();
        expect(r.hasNaN).toBe(false);
        expect(b).not.toBeNull();
        expect(b!.minX).toBeGreaterThanOrEqual(-DECOY_BOX);
        expect(b!.maxX).toBeLessThanOrEqual(DECOY_BOX);
        expect(b!.minY).toBeGreaterThanOrEqual(-DECOY_BOX);
        expect(b!.maxY).toBeLessThanOrEqual(DECOY_BOX);
      }
    });

    it(`${room}: пол рисуется одинаково от кадра к кадру`, () => {
      const r = createRecorder();
      drawRoom(r.ctx, room, SCREEN.width, SCREEN.height);
      const images = [...r.images];
      drawRoom(r.ctx, room, SCREEN.width, SCREEN.height);
      expect(r.images.slice(images.length)).toEqual(images);
    });

    it(`${room}: оба входа оставляют одинаковое состояние контекста`, () => {
      const roomCtx = createRecorder();
      drawRoom(roomCtx.ctx, room, SCREEN.width, SCREEN.height);
      const decoyCtx = createRecorder();
      drawDecoy(decoyCtx.ctx, room, 0);
      expect(roomCtx.ctx.globalAlpha).toBe(decoyCtx.ctx.globalAlpha);
      expect(roomCtx.ctx.lineCap).toBe(decoyCtx.ctx.lineCap);
      expect(roomCtx.ctx.lineJoin).toBe(decoyCtx.ctx.lineJoin);
      // Внутренние рисователи состояние не молча меняют.
      expect(roomCtx.ctx.globalAlpha).toBe(1);
      expect(decoyCtx.ctx.globalAlpha).toBe(1);
    });
  }
});

describe('шум рисунка', () => {
  it('пространства шума не пересекаются', () => {
    // Разные элементы рисунка берут числа из разных пространств, поэтому
    // пятно и трещина не могут случайно совпасть.
    expect(new Set(NOISE_SCOPES).size).toBe(NOISE_SCOPES.length);
    for (const a of NOISE_SCOPES) {
      for (const b of NOISE_SCOPES) {
        if (a === b) continue;
        for (let index = 0; index < 600; index++) {
          expect(roomNoise(a, index)).not.toBe(roomNoise(b, index));
        }
      }
    }
  });

  it('шум детерминирован', () => {
    for (const scope of NOISE_SCOPES) {
      for (let index = 0; index < 50; index++) {
        expect(roomNoise(scope, index)).toBe(roomNoise(scope, index));
      }
    }
  });
});
