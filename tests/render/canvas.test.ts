import { describe, it, expect, vi } from 'vitest';
import { fitScreen, fitCanvas } from '../../src/render/canvas';

describe('fitScreen', () => {
  it('в окне телефона 360×640 занимает всё окно', () => {
    const r = fitScreen(360, 640);
    expect(r.scale).toBeCloseTo(360 / 540);
    expect([r.cssWidth, r.cssHeight]).toEqual([360, 640]);
  });

  it('в окне компьютера 1280×800 вписывается по высоте', () => {
    const r = fitScreen(1280, 800);
    expect(r.scale).toBeCloseTo(800 / 960);
    expect(r.cssHeight).toBe(800);
    expect(r.cssWidth).toBeCloseTo(450);
  });
});

describe('fitCanvas', () => {
  it('буфер равен размеру в CSS, умноженному на плотность пикселей', () => {
    const setTransform = vi.fn();
    const canvas = {
      width: 0,
      height: 0,
      style: { width: '', height: '' },
      getContext: () => ({ setTransform }) as unknown as CanvasRenderingContext2D,
    };
    const ctx = fitCanvas(canvas, 360, 640, 2);
    expect(canvas.width).toBe(720);
    expect(canvas.height).toBe(1280);
    expect(canvas.style.width).toBe('360px');
    expect(canvas.style.height).toBe('640px');
    expect(setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
    expect(ctx).toBeDefined();
  });
});
