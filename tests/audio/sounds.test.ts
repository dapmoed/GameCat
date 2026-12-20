import { describe, it, expect } from 'vitest';
import { renderSound, SOUND_IDS } from '../../src/audio/sounds';

const RATE = 44100;

describe('звуки', () => {
  it('двенадцать сигналов', () => {
    expect(SOUND_IDS).toHaveLength(12);
    expect(new Set(SOUND_IDS).size).toBe(12);
  });

  for (const id of SOUND_IDS) {
    it(`${id}: длительность от 0,05 до 1,5 с, громкость, без щелчков`, () => {
      const s = renderSound(id, RATE);
      const seconds = s.length / RATE;
      expect(seconds).toBeGreaterThanOrEqual(0.05);
      expect(seconds).toBeLessThanOrEqual(1.5);
      let peak = 0;
      for (const v of s) {
        expect(Number.isNaN(v)).toBe(false);
        peak = Math.max(peak, Math.abs(v));
      }
      expect(peak).toBeGreaterThanOrEqual(0.05);
      expect(peak).toBeLessThanOrEqual(0.9);
      expect(Math.abs(s[0])).toBeLessThan(0.01);
      expect(Math.abs(s[s.length - 1])).toBeLessThan(0.01);
    });

    it(`${id}: одинаковый результат при одинаковом входе`, () => {
      expect(Array.from(renderSound(id, RATE))).toEqual(Array.from(renderSound(id, RATE)));
    });
  }
});

/** Пик сигнала на отрезке отсчётов. */
function peakOf(s: Float32Array, from: number, to: number): number {
  let peak = 0;
  const a = Math.max(0, Math.floor(from));
  const b = Math.min(s.length, Math.ceil(to));
  for (let i = a; i < b; i++) peak = Math.max(peak, Math.abs(s[i]));
  return peak;
}

/**
 * Пересечения нуля в секунду на отрезке отсчётов: чем выше тон, тем больше
 * пересечений. Это мера высоты звука, которой можно поймать направление
 * движения тона.
 *
 * Мера следит за знаком отсчёта и не смотрит на громкость, поэтому шум в знаке
 * считал бы лишние пересечения. У звуков, у которых проверяется направление
 * (`buff`, `poison`, `lose`), шума нет: это чистые тоны и ноты.
 */
function crossings(s: Float32Array, from: number, to: number, rate: number): number {
  const a = Math.max(1, Math.floor(from));
  const b = Math.min(s.length, Math.ceil(to));
  let count = 0;
  for (let i = a; i < b; i++) {
    if ((s[i - 1] < 0 && s[i] >= 0) || (s[i - 1] > 0 && s[i] <= 0)) count++;
  }
  return count / ((b - a) / rate);
}

/** Одинаковы ли два сигнала. */
function sameSignal(a: Float32Array, b: Float32Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Поддерживаемые частоты дискретизации, включая дробную. */
const RATES = [8000, 22050, 44100, 48000, 96000, 44100.5];

describe('звуки: форма сигнала', () => {
  it('сигнал — массив Float32', () => {
    for (const id of SOUND_IDS) {
      expect(renderSound(id, RATE)).toBeInstanceOf(Float32Array);
    }
  });

  it('ни один звук не повторяет другой', () => {
    const signals = SOUND_IDS.map((id) => renderSound(id, RATE));
    for (let i = 0; i < signals.length; i++) {
      for (let j = i + 1; j < signals.length; j++) {
        expect(sameSignal(signals[i], signals[j])).toBe(false);
      }
    }
  });

  it('у каждого звука настоящая огибающая: края тише середины', () => {
    for (const rate of RATES) {
      const head = Math.round(0.003 * rate);
      const tail = Math.round(0.015 * rate);
      for (const id of SOUND_IDS) {
        const s = renderSound(id, rate);
        const body = peakOf(s, head, s.length - tail);
        expect(body).toBeGreaterThan(0.1);
        // Края не просто нулевые: громкость на них заметно меньше, чем в теле.
        expect(peakOf(s, 0, head)).toBeLessThan(body * 0.5);
        expect(peakOf(s, s.length - tail, s.length)).toBeLessThan(body * 0.5);
      }
    }
  });

  it('пики звуков сопоставимы: громкость у всех одна и та же', () => {
    for (const id of SOUND_IDS) {
      const s = renderSound(id, RATE);
      const peak = peakOf(s, 0, s.length);
      expect(peak).toBeGreaterThanOrEqual(0.4);
      expect(peak).toBeLessThanOrEqual(0.8);
    }
  });
});

describe('звуки: направление тона', () => {
  /** Пересечения нуля в первой и последней четвертях сигнала. */
  function quarters(s: Float32Array): { first: number; last: number } {
    const q = Math.floor(s.length / 4);
    return {
      first: crossings(s, 0, q, RATE),
      last: crossings(s, s.length - q, s.length, RATE),
    };
  }

  it('buff: тон идёт вверх', () => {
    const q = quarters(renderSound('buff', RATE));
    expect(q.first).toBeLessThan(q.last);
  });

  it('poison: тон идёт вниз', () => {
    const q = quarters(renderSound('poison', RATE));
    expect(q.first).toBeGreaterThan(q.last);
  });

  it('lose: тон идёт вниз', () => {
    const q = quarters(renderSound('lose', RATE));
    expect(q.first).toBeGreaterThan(q.last);
  });

  it('win: фанфара заметно длиннее, чем waveEnd', () => {
    const win = renderSound('win', RATE);
    const waveEnd = renderSound('waveEnd', RATE);
    expect(win.length / waveEnd.length).toBeGreaterThan(2);
  });
});

describe('звуки: частота дискретизации', () => {
  it('на любой поддерживаемой частоте сигнал остаётся корректным', () => {
    for (const rate of RATES) {
      for (const id of SOUND_IDS) {
        const s = renderSound(id, rate);
        const seconds = s.length / rate;
        expect(seconds).toBeGreaterThanOrEqual(0.05);
        expect(seconds).toBeLessThanOrEqual(1.5);
        let peak = 0;
        let nonFiniteIndex = -1;
        for (let i = 0; i < s.length; i++) {
          const v = s[i];
          if (!Number.isFinite(v)) {
            nonFiniteIndex = i;
            break;
          }
          peak = Math.max(peak, Math.abs(v));
        }
        expect(nonFiniteIndex, `${id}, ${rate} Гц: индекс некорректного отсчёта`).toBe(-1);
        expect(peak).toBeGreaterThanOrEqual(0.05);
        expect(peak).toBeLessThanOrEqual(0.9);
        expect(Math.abs(s[0])).toBeLessThan(0.01);
        expect(Math.abs(s[s.length - 1])).toBeLessThan(0.01);
      }
    }
  });

  it('негодная частота дискретизации — ошибка программиста', () => {
    for (const bad of [0, -1, -44100, NaN, Infinity, -Infinity, 4000]) {
      expect(() => renderSound('pounce', bad)).toThrow(RangeError);
    }
  });
});
