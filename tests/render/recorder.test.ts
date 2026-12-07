import { describe, it, expect } from 'vitest';
import { createRecorder } from '../helpers/recorder';

describe('записывающий контекст', () => {
  it('без рисования границ нет', () => {
    expect(createRecorder().bounds()).toBeNull();
  });

  it('учитывает перенос', () => {
    const r = createRecorder();
    r.ctx.translate(100, 50);
    r.ctx.beginPath();
    r.ctx.arc(0, 0, 10, 0, Math.PI * 2);
    expect(r.bounds()).toEqual({ minX: 90, maxX: 110, minY: 40, maxY: 60 });
  });

  it('учитывает масштаб', () => {
    const r = createRecorder();
    r.ctx.scale(2, 2);
    r.ctx.beginPath();
    r.ctx.arc(0, 0, 10, 0, Math.PI * 2);
    expect(r.bounds()).toEqual({ minX: -20, maxX: 20, minY: -20, maxY: 20 });
  });

  it('учитывает поворот на 90°', () => {
    const r = createRecorder();
    r.ctx.rotate(Math.PI / 2);
    r.ctx.beginPath();
    r.ctx.moveTo(10, 0);
    r.ctx.lineTo(10, 0);
    const b = r.bounds();
    expect(b?.maxX).toBeCloseTo(0);
    expect(b?.maxY).toBeCloseTo(10);
  });

  it('круг под масштабом и поворотом измеряется точно по осям', () => {
    const r = createRecorder();
    r.ctx.scale(1, 2);
    r.ctx.rotate(Math.PI / 4);
    r.ctx.beginPath();
    r.ctx.arc(0, 0, 10, 0, Math.PI * 2);
    expect(r.bounds()).toEqual({ minX: -10, maxX: 10, minY: -20, maxY: 20 });
  });

  it('повёрнутый эллипс измеряется точно по осям', () => {
    const r = createRecorder();
    r.ctx.scale(1, 2);
    r.ctx.rotate(Math.PI / 4);
    r.ctx.beginPath();
    r.ctx.ellipse(0, 0, 4, 3, Math.PI / 6, 0, Math.PI * 2);
    const b = r.bounds()!;
    expect(b.minX).toBeCloseTo(-3.08, 2);
    expect(b.maxX).toBeCloseTo(3.08, 2);
    expect(b.minY).toBeCloseTo(-7.88, 2);
    expect(b.maxY).toBeCloseTo(7.88, 2);
  });

  it('restore возвращает прежнее преобразование', () => {
    const r = createRecorder();
    r.ctx.save();
    r.ctx.translate(100, 0);
    r.ctx.restore();
    r.ctx.beginPath();
    r.ctx.arc(0, 0, 5, 0, Math.PI * 2);
    expect(r.bounds()).toEqual({ minX: -5, maxX: 5, minY: -5, maxY: 5 });
  });

  it('restore возвращает цвет заливки', () => {
    const r = createRecorder();
    r.ctx.fillStyle = '#ff0000';
    r.ctx.save();
    r.ctx.fillStyle = '#00ff00';
    r.ctx.restore();
    r.ctx.fill();
    expect(r.fills).toEqual(['#ff0000']);
  });

  it('запоминает цвет каждой заливки', () => {
    const r = createRecorder();
    r.ctx.fillStyle = '#ff0000';
    r.ctx.fillRect(0, 0, 10, 10);
    r.ctx.fillStyle = '#00ff00';
    r.ctx.fill();
    expect(r.fills).toEqual(['#ff0000', '#00ff00']);
  });

  it('запоминает цвет каждой обводки', () => {
    const r = createRecorder();
    r.ctx.strokeStyle = '#ff0000';
    r.ctx.beginPath();
    r.ctx.moveTo(0, 0);
    r.ctx.lineTo(10, 10);
    r.ctx.stroke();
    r.ctx.strokeStyle = '#00ff00';
    r.ctx.strokeRect(0, 0, 5, 5);
    expect(r.strokes).toEqual(['#ff0000', '#00ff00']);
  });

  it('замечает NaN в координатах', () => {
    const r = createRecorder();
    r.ctx.beginPath();
    r.ctx.arc(NaN, 0, 5, 0, Math.PI * 2);
    expect(r.hasNaN).toBe(true);
  });
});
