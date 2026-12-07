import { describe, it, expect } from 'vitest';
import { drawSheet, SHEET, fitSheet } from '../../src/sheet';
import { createRecorder } from '../helpers/recorder';

describe('лист образцов', () => {
  it('рисуется без ошибок и не выходит за пределы листа', () => {
    const r = createRecorder();
    drawSheet(r.ctx, 0.5);
    const b = r.bounds();
    expect(r.hasNaN).toBe(false);
    expect(b).not.toBeNull();
    expect(b!.minX).toBeGreaterThanOrEqual(0);
    expect(b!.minY).toBeGreaterThanOrEqual(0);
    expect(b!.maxX).toBeLessThanOrEqual(SHEET.width);
    expect(b!.maxY).toBeLessThanOrEqual(SHEET.height);
  });

  it('рисуется в момент блика и не ломается', () => {
    const r = createRecorder();
    drawSheet(r.ctx, 3.15);
    expect(r.hasNaN).toBe(false);
    expect(r.fills.length + r.strokes.length).toBeGreaterThan(0);
  });
});

describe('fitSheet', () => {
  it('в окне телефона 360 лист вписывается в ширину окна', () => {
    const r = fitSheet(360);
    expect(r.cssWidth).toBe(360);
    expect(r.cssHeight).toBe(633);
    expect(r.scale).toBeCloseTo(1 / 3);
  });

  it('в широком окне лист не увеличивается', () => {
    const r = fitSheet(1280);
    expect(r.cssWidth).toBe(SHEET.width);
    expect(r.cssHeight).toBe(SHEET.height);
    expect(r.scale).toBe(1);
  });

  it('плохая ширина окна не даёт NaN и пустых размеров', () => {
    for (const width of [0, -100, Number.NaN, Number.POSITIVE_INFINITY]) {
      const r = fitSheet(width);
      expect(Number.isFinite(r.cssWidth)).toBe(true);
      expect(Number.isFinite(r.cssHeight)).toBe(true);
      expect(Number.isFinite(r.scale)).toBe(true);
      expect(r.cssWidth).toBeGreaterThan(0);
      expect(r.cssHeight).toBeGreaterThan(0);
    }
  });
});
