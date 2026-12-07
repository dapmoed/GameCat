import { describe, it, expect } from 'vitest';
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
import { PALETTE } from '../../src/config/palette';
import { createRecorder } from '../helpers/recorder';
import { rgb } from '../helpers/colors';

describe('комнаты', () => {
  for (const room of ROOM_IDS) {
    it(`${room}: закрывает весь экран`, () => {
      const r = createRecorder();
      drawRoom(r.ctx, room, SCREEN.width, SCREEN.height);
      const b = r.bounds();
      expect(r.hasNaN).toBe(false);
      expect(b!.minX).toBeLessThanOrEqual(0);
      expect(b!.minY).toBeLessThanOrEqual(0);
      expect(b!.maxX).toBeGreaterThanOrEqual(SCREEN.width);
      expect(b!.maxY).toBeGreaterThanOrEqual(SCREEN.height);
    });

    it(`${room}: три вида обманок в пределах ±${DECOY_BOX} px`, () => {
      expect(DECOY_VARIANTS[room]).toBe(3);
      for (let variant = 0; variant < DECOY_VARIANTS[room]; variant++) {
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

    it(`${room}: обманки нарисованы цветами пола`, () => {
      const pal = PALETTE.rooms[room];
      const floorColors = [pal.decoy, pal.decoyDark].map(rgb);
      for (let variant = 0; variant < DECOY_VARIANTS[room]; variant++) {
        const r = createRecorder();
        drawDecoy(r.ctx, room, variant);
        // Обманка обязана что-то рисовать: иначе проверка цветов прошла бы
        // вхолостую.
        expect(r.fills.length + r.strokes.length).toBeGreaterThan(0);
        for (const color of [...r.fills, ...r.strokes]) {
          expect(floorColors).toContain(color);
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
      const fills = [...r.fills];
      const strokes = [...r.strokes];
      drawRoom(r.ctx, room, SCREEN.width, SCREEN.height);
      expect(r.fills.slice(fills.length)).toEqual(fills);
      expect(r.strokes.slice(strokes.length)).toEqual(strokes);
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
      expect(roomCtx.ctx.lineCap).toBe('round');
      expect(roomCtx.ctx.lineJoin).toBe('round');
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
