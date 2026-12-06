import { describe, it, expect } from 'vitest';
import { PALETTE } from '../../src/config/palette';

const HEX = /^#[0-9a-fA-F]{6}$/;

function colors(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value === 'object' && value !== null) {
    return Object.values(value).flatMap(colors);
  }
  return [];
}

describe('палитра', () => {
  it('все цвета записаны как #rrggbb', () => {
    for (const color of colors(PALETTE)) expect(color).toMatch(HEX);
  });
});
