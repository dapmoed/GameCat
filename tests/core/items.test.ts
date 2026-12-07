/**
 * Скрытые предметы: появление, нажатие, эффект. Раздел дизайна 6.4.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { applyItem, itemsPerWave, spawnItemsForWave, tapItem } from '../../src/core/items';
import { ITEMS } from '../../src/config/items';
import { FURNITURE } from '../../src/config/rooms';
import { SCREEN } from '../../src/config/screen';
import { WAVES } from '../../src/config/waves';

describe('предметы волны', () => {
  it('за волну появляется один или два предмета', () => {
    const state = createGameState(1);
    expect(itemsPerWave(state)).toBeGreaterThanOrEqual(WAVES.itemsPerWave.min);
    expect(itemsPerWave(state)).toBeLessThanOrEqual(WAVES.itemsPerWave.max);
  });

  it('улучшение «Чутьё» добавляет предмет в волне', () => {
    const state = createGameState(1);
    state.upgrades.sense = 2;
    expect(itemsPerWave(state)).toBe(WAVES.itemsPerWave.max + 2);
  });

  it('предметы появляются в комнате волны', () => {
    const state = createGameState(1);
    spawnItemsForWave(state, 1);
    expect(state.items.length).toBeGreaterThan(0);
    for (const item of state.items) {
      expect(item.room).toBe('kitchen');
    }
  });

  it('предмет не появляется на мебели', () => {
    const state = createGameState(1);
    spawnItemsForWave(state, 1);
    for (const item of state.items) {
      const onFurniture = FURNITURE[item.room].some(
        (rect) =>
          item.x > rect.x &&
          item.x < rect.x + rect.w &&
          item.y > rect.y &&
          item.y < rect.y + rect.h,
      );
      expect(onFurniture).toBe(false);
    }
  });

  it('предмет появляется не у самого кота', () => {
    const state = createGameState(1);
    spawnItemsForWave(state, 1);
    for (const item of state.items) {
      expect(Math.hypot(item.x - SCREEN.catX, item.y - SCREEN.catY)).toBeGreaterThan(60);
    }
  });

  it('предметы появляются в разные моменты', () => {
    const state = createGameState(1);
    spawnItemsForWave(state, 1);
    const times = state.items.map((item) => item.appearsAt);
    expect(new Set(times).size).toBe(times.length);
  });

  it('до момента появления предмет не берётся', () => {
    const state = createGameState(1);
    spawnItemsForWave(state, 1);
    const item = state.items[0];
    const before = state.time;
    expect(item.appearsAt).toBeGreaterThanOrEqual(before);
    if (item.appearsAt > before) {
      expect(tapItem(state, item.x, item.y)).toBeNull();
    }
  });
});

describe('нажатие на предмет', () => {
  it('нажатие рядом с предметом возвращает его', () => {
    const state = createGameState(1);
    spawnItemsForWave(state, 1);
    const item = state.items[0];
    state.time = item.appearsAt;
    expect(tapItem(state, item.x + 10, item.y)).toBe(item);
  });

  it('нажатие в стороне — промах', () => {
    const state = createGameState(1);
    spawnItemsForWave(state, 1);
    const item = state.items[0];
    state.time = item.appearsAt;
    expect(tapItem(state, item.x + 200, item.y + 200)).toBeNull();
  });

  it('предмет даёт сытость и здоровье по таблице', () => {
    const state = createGameState(1);
    state.cat.hunger = 50;
    state.cat.health = 50;
    const fish = ITEMS.find((item) => item.kind === 'fish')!;
    const item = {
      id: 1,
      kind: fish.kind,
      room: 'kitchen' as const,
      x: 100,
      y: 100,
      appearsAt: 0,
      taken: false,
    };
    state.items.push(item);
    applyItem(state, item);
    expect(state.cat.hunger).toBe(50 + fish.hunger);
    expect(state.cat.health).toBe(50 + fish.health);
    expect(state.items).toHaveLength(0);
    expect(state.stats.itemsUsed).toBe(1);
  });

  it('предмет с баффом выдаёт бафф', () => {
    const state = createGameState(1);
    const catnip = ITEMS.find((item) => item.kind === 'catnip')!;
    const item = {
      id: 1,
      kind: catnip.kind,
      room: 'kitchen' as const,
      x: 100,
      y: 100,
      appearsAt: 0,
      taken: false,
    };
    state.items.push(item);
    applyItem(state, item);
    expect(state.cat.buffs.some((buff) => buff.kind === 'haste')).toBe(true);
  });
});
