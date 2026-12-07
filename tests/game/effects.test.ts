/**
 * Игровые эффекты: укус, промах, яд, смена возраста и комнаты.
 */
import { describe, it, expect } from 'vitest';
import {
  addEffect,
  activeEffects,
  effectLeft,
  hasEffect,
  pruneEffects,
} from '../../src/game/effects';
import { EFFECTS } from '../../src/config/effects';
import type { EffectList } from '../../src/game/effects';

describe('эффекты', () => {
  it('эффект появляется и исчезает по своему сроку', () => {
    const effects: EffectList = [];
    addEffect(effects, 'bite', 0, { x: 10, y: 20 });
    expect(activeEffects(effects, 0)).toHaveLength(1);
    expect(activeEffects(effects, EFFECTS.bite + 0.01)).toHaveLength(0);
  });

  it('эффект виден, пока не истёк', () => {
    const effects: EffectList = [];
    addEffect(effects, 'miss', 0);
    expect(hasEffect(effects, 0.1, 'miss')).toBe(true);
    expect(hasEffect(effects, 1, 'miss')).toBe(false);
  });

  it('повторный эффект продлевает старый', () => {
    const effects: EffectList = [];
    addEffect(effects, 'age', 0);
    addEffect(effects, 'age', 1);
    expect(effects).toHaveLength(1);
    expect(effectLeft(effects[0], 1)).toBeCloseTo(EFFECTS.age, 6);
  });

  it('истёкшие эффекты убираются', () => {
    const effects: EffectList = [];
    addEffect(effects, 'bite', 0);
    addEffect(effects, 'miss', 0);
    pruneEffects(effects, 10);
    expect(effects).toHaveLength(0);
  });

  it('у эффекта есть точка и текст', () => {
    const effects: EffectList = [];
    addEffect(effects, 'room', 0, { x: 5, y: 6, text: 'Чердак' });
    expect(effects[0].x).toBe(5);
    expect(effects[0].y).toBe(6);
    expect(effects[0].text).toBe('Чердак');
  });
});
