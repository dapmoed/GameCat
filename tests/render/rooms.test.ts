import { describe, it, expect } from 'vitest';
import { drawRoom, drawDecoy, DECOY_VARIANTS, DECOY_BOX } from '../../src/render/rooms';
import { ROOM_IDS } from '../../src/config/rooms';
import { SCREEN } from '../../src/config/screen';
import { PALETTE } from '../../src/config/palette';
import { createRecorder } from '../helpers/recorder';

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
      const floorColors = [pal.floor, pal.floorAlt, pal.line];
      for (let variant = 0; variant < DECOY_VARIANTS[room]; variant++) {
        const r = createRecorder();
        drawDecoy(r.ctx, room, variant);
        for (const color of r.fills) {
          expect(floorColors).toContain(color);
        }
      }
    });

    it(`${room}: неизвестный номер вида не ломает рисунок`, () => {
      for (const variant of [DECOY_VARIANTS[room], DECOY_VARIANTS[room] + 5]) {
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
  }
});
