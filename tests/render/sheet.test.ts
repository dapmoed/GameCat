import { describe, it, expect, beforeEach } from 'vitest';
import { drawSheet, SHEET, fitSheet, sheetItemLayout } from '../../src/sheet';
import { createRecorder } from '../helpers/recorder';
import { ITEMS } from '../../src/config/items';
import { ROOM_IDS } from '../../src/config/rooms';
import { SCREEN } from '../../src/config/screen';
import { EXTRAS } from '../../src/redesign/manifest';
import { stubArt } from '../helpers/art';

describe('лист образцов', () => {
  beforeEach(() => {
    stubArt();
  });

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

  it('в момент блика на предметах появляется блик', () => {
    const withGlint = createRecorder();
    drawSheet(withGlint.ctx, SCREEN.itemGlintEvery + 0.15);
    expect(withGlint.hasNaN).toBe(false);
    expect(withGlint.images.map((image) => image.path)).toContain(EXTRAS.glint);
  });

  it('до блика блика на листе нет', () => {
    const withoutGlint = createRecorder();
    drawSheet(withoutGlint.ctx, 0);
    expect(withoutGlint.images.map((image) => image.path)).not.toContain(EXTRAS.glint);
  });
});

describe('раскладка предметов и обманок', () => {
  it('в каждой комнате показаны все её предметы', () => {
    for (const room of ROOM_IDS) {
      const expected = ITEMS.filter((item) => item.rooms.includes(room)).map(
        (item) => item.kind,
      );
      const shown = sheetItemLayout(room)
        .filter((slot) => slot.kind === 'item')
        .map((slot) => slot.item);
      expect(shown.sort()).toEqual([...expected].sort());
    }
  });

  it('тип слота нельзя угадать по позиции', () => {
    for (const room of ROOM_IDS) {
      const kinds = sheetItemLayout(room).map((slot) => slot.kind);

      // Столько же предметов и обманок — тип выдаёт счётчик.
      const items = kinds.filter((kind) => kind === 'item').length;
      const decoys = kinds.filter((kind) => kind === 'decoy').length;
      expect(items).not.toBe(decoys);

      // Чередование: «через один» — тоже правило по позиции.
      const alternating = kinds.every(
        (kind, index) => kind === (index % 2 === 0 ? 'item' : 'decoy'),
      );
      const alternatingBack = kinds.every(
        (kind, index) => kind === (index % 2 === 0 ? 'decoy' : 'item'),
      );
      expect(alternating).toBe(false);
      expect(alternatingBack).toBe(false);

      // Три подряд — тоже правило: «первые два, потом три» запоминается.
      let run = 1;
      let longest = 1;
      for (let i = 1; i < kinds.length; i += 1) {
        run = kinds[i] === kinds[i - 1] ? run + 1 : 1;
        longest = Math.max(longest, run);
      }
      expect(longest).toBeLessThanOrEqual(2);

      // Половина списка не выдаёт тип: ни «все предметы в начале», ни наоборот.
      const half = Math.floor(kinds.length / 2);
      const head = kinds.slice(0, half);
      const tail = kinds.slice(kinds.length - half);
      expect(head.every((kind) => kind === 'item')).toBe(false);
      expect(head.every((kind) => kind === 'decoy')).toBe(false);
      expect(tail.every((kind) => kind === 'item')).toBe(false);
      expect(tail.every((kind) => kind === 'decoy')).toBe(false);
    }
  });

  it('у каждой комнаты свой порядок типов', () => {
    const orders = ROOM_IDS.map((room) =>
      sheetItemLayout(room)
        .map((slot) => slot.kind)
        .join(','),
    );
    expect(new Set(orders).size).toBe(ROOM_IDS.length);
  });

  it('раскладка детерминирована: два вызова дают одно и то же', () => {
    for (const room of ROOM_IDS) {
      expect(sheetItemLayout(room)).toEqual(sheetItemLayout(room));
    }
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
