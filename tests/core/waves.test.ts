/**
 * Волны: расписание, конец волны, смена комнаты. Раздел дизайна 6.5.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { advance } from '../../src/core/step';
import {
  startWave,
  updateWaves,
  waveComposition,
  waveEnemyCount,
  waveFinished,
  waveRoom,
} from '../../src/core/waves';
import { WAVES } from '../../src/config/waves';
import { SCREEN } from '../../src/config/screen';
import type { EnemyKind } from '../../src/config/enemies';
import { bossState } from '../../src/core/boss';
import { hitEnemy } from '../../src/core/lunge';
import { behindEdge } from '../../src/core/placement';

describe('комнаты волн', () => {
  it('волны 1–5 — кухня, 6–10 — кладовая, 11–15 — чердак', () => {
    for (let wave = 1; wave <= 5; wave++) expect(waveRoom(wave)).toBe('kitchen');
    for (let wave = 6; wave <= 10; wave++) expect(waveRoom(wave)).toBe('pantry');
    for (let wave = 11; wave <= 15; wave++) expect(waveRoom(wave)).toBe('attic');
  });

  it('число врагов в волне — 6 + 3n', () => {
    expect(waveEnemyCount(1)).toBe(9);
    expect(waveEnemyCount(5)).toBe(21);
    expect(waveEnemyCount(15)).toBe(51);
  });
});

describe('состав волны', () => {
  it('в кухне 70 % мышей, 20 % тараканов, 10 % яда', () => {
    const state = createGameState(1);
    const kinds = waveComposition(state, 5);
    const total = kinds.length;
    const mice = kinds.filter((k) => k === 'mouse' || k === 'boostMouse' || k === 'goldMouse').length;
    const roaches = kinds.filter((k) => k === 'cockroach' || k === 'fullCockroach').length;
    const poison = kinds.filter((k) => k === 'poisonMouse' || k === 'poisonCockroach').length;
    expect(total).toBe(waveEnemyCount(5));
    expect(mice / total).toBeCloseTo(0.7, 1);
    expect(roaches / total).toBeCloseTo(0.2, 1);
    expect(poison / total).toBeCloseTo(0.1, 1);
  });

  it('в кладовой 45 / 30 / 25', () => {
    const state = createGameState(1);
    const kinds = waveComposition(state, 8);
    const total = kinds.length;
    const mice = kinds.filter((k) => k === 'mouse' || k === 'boostMouse' || k === 'goldMouse').length;
    const roaches = kinds.filter((k) => k === 'cockroach' || k === 'fullCockroach').length;
    const poison = kinds.filter((k) => k === 'poisonMouse' || k === 'poisonCockroach').length;
    expect(mice / total).toBeCloseTo(0.45, 1);
    expect(roaches / total).toBeCloseTo(0.3, 1);
    expect(poison / total).toBeCloseTo(0.25, 1);
  });

  it('до третьей волны ядовитых нет', () => {
    const state = createGameState(1);
    const kinds = waveComposition(state, 2);
    expect(kinds.some((k) => k === 'poisonMouse' || k === 'poisonCockroach')).toBe(false);
  });

  it('с третьей волны ядовитые есть', () => {
    const state = createGameState(1);
    const kinds = waveComposition(state, 3);
    expect(kinds.some((k) => k === 'poisonMouse' || k === 'poisonCockroach')).toBe(true);
  });

  it('в первой волне врагов с баффами нет, со второй — около 8 %', () => {
    const state = createGameState(1);
    const first = waveComposition(state, 1);
    expect(
      first.some((k) => k === 'boostMouse' || k === 'goldMouse' || k === 'fullCockroach'),
    ).toBe(false);

    const second = waveComposition(state, 2);
    const buffs = second.filter(
      (k) => k === 'boostMouse' || k === 'goldMouse' || k === 'fullCockroach',
    ).length;
    expect(buffs / second.length).toBeCloseTo(WAVES.buffShare, 1);
  });

  it('враги с баффами заменяют обычных, а не добавляются', () => {
    const state = createGameState(1);
    const kinds = waveComposition(state, 6);
    expect(kinds).toHaveLength(waveEnemyCount(6));
  });

  it('улучшение «Удача» повышает долю врагов с баффами', () => {
    const plain = createGameState(1);
    const lucky = createGameState(1);
    lucky.upgrades.luck = 4;
    const count = (state: ReturnType<typeof createGameState>): number => {
      const kinds: EnemyKind[] = waveComposition(state, 6);
      return kinds.filter((k) => k === 'boostMouse' || k === 'goldMouse' || k === 'fullCockroach')
        .length;
    };
    expect(count(lucky)).toBeGreaterThan(count(plain));
  });
});

describe('ход волны', () => {
  it('волна начинается с объявления в 1,5 с', () => {
    const state = createGameState(1);
    startWave(state, 1);
    expect(state.phase).toBe('intro');
    expect(state.wave.introTimer).toBeCloseTo(WAVES.introTime, 5);
    advance(state, WAVES.introTime + 0.1);
    expect(state.phase).toBe('fight');
  });

  it('враги появляются с нужным интервалом', () => {
    const state = createGameState(1);
    startWave(state, 1);
    advance(state, WAVES.introTime + 0.1);
    expect(state.enemies).toHaveLength(1);
    advance(state, WAVES.spawnInterval(1));
    expect(state.enemies).toHaveLength(2);
  });

  it('враг появляется из-под мебели, а не с края экрана', () => {
    const state = createGameState(1);
    startWave(state, 1);
    advance(state, WAVES.introTime + 0.1);
    const enemy = state.enemies[0];
    // У врага есть кромка мебели, из-под которой он выходит.
    const edge = enemy.edge;
    expect(edge).not.toBeNull();
    // Пока враг не выбрался, он за кромкой: с той стороны, где мебель.
    expect(behindEdge(edge!.axis === 'x' ? enemy.y : enemy.x, edge!)).toBe(true);
    // Края экрана враг не касается: он появляется внутри комнаты.
    const toEdge = Math.min(enemy.x, enemy.y, SCREEN.width - enemy.x, SCREEN.height - enemy.y);
    expect(toEdge).toBeGreaterThan(0);
  });

  it('волна не закончена, пока враги не появились', () => {
    const state = createGameState(1);
    startWave(state, 1);
    advance(state, WAVES.introTime + 0.1);
    expect(waveFinished(state)).toBe(false);
  });

  it('после последней волны партия закончена', () => {
    const state = createGameState(1);
    startWave(state, WAVES.total);
    state.phase = 'fight';
    state.wave.spawned = state.wave.total;
    state.wave.eaten = state.wave.total;
    updateWaves(state, 1 / 60);
    // В последней волне появляется крыса: пока она жива, партия не кончена.
    const boss = bossState(state);
    expect(boss).not.toBeNull();
    for (let i = 0; i < 5; i++) hitEnemy(state, boss!);
    updateWaves(state, 1 / 60);
    expect(state.phase).toBe('won');
  });

  it('промежуточная волна зовёт выбрать улучшение', () => {
    const state = createGameState(1);
    startWave(state, 1);
    state.phase = 'fight';
    state.wave.spawned = state.wave.total;
    state.wave.eaten = state.wave.total;
    updateWaves(state, 1 / 60);
    expect(state.phase).toBe('upgrade');
  });
});
