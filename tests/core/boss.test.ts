/**
 * Крыса-босс, победа и поражение. Раздел дизайна 6.5, 6.8.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { advance } from '../../src/core/step';
import { spawnEnemy } from '../../src/core/enemies';
import { hitEnemy } from '../../src/core/lunge';
import {
  bossAlive,
  bossState,
  checkOutcome,
  shouldSpawnBoss,
  spawnBoss,
} from '../../src/core/boss';
import { startWave } from '../../src/core/waves';
import { damageCat } from '../../src/core/cat';
import { ENEMIES } from '../../src/config/enemies';
import { WAVES } from '../../src/config/waves';

/** Партия на пятнадцатой волне, в бою. */
function waveFifteen(): ReturnType<typeof createGameState> {
  const state = createGameState(1);
  startWave(state, 15);
  state.phase = 'fight';
  return state;
}

describe('крыса-босс', () => {
  it('крыса нужна только в пятнадцатой волне', () => {
    const state = createGameState(1);
    state.wave.number = 14;
    state.wave.spawned = 100;
    expect(shouldSpawnBoss(state)).toBe(false);
    state.wave.number = 15;
    expect(shouldSpawnBoss(state)).toBe(true);
  });

  it('крыса ждёт, пока появится 60 % врагов волны', () => {
    const state = waveFifteen();
    const needed = Math.ceil(state.wave.total * WAVES.boss.afterShare);
    state.wave.spawned = needed - 1;
    expect(shouldSpawnBoss(state)).toBe(false);
    state.wave.spawned = needed;
    expect(shouldSpawnBoss(state)).toBe(true);
  });

  it('крыса не входит в счёт врагов волны', () => {
    const state = waveFifteen();
    const total = state.wave.total;
    spawnBoss(state);
    expect(state.wave.total).toBe(total);
    expect(state.enemies).toHaveLength(1);
  });

  it('у крысы пять попаданий', () => {
    const state = waveFifteen();
    const boss = spawnBoss(state);
    expect(boss.hp).toBe(ENEMIES.rat.hits);
    expect(boss.hp).toBe(5);
  });

  it('крыса появляется один раз', () => {
    const state = waveFifteen();
    state.wave.spawned = state.wave.total;
    spawnBoss(state);
    expect(shouldSpawnBoss(state)).toBe(false);
    expect(state.enemies.filter((enemy) => enemy.kind === 'rat')).toHaveLength(1);
  });

  it('крыса находится среди врагов и остаётся живой', () => {
    const state = waveFifteen();
    spawnBoss(state);
    expect(bossAlive(state)).toBe(true);
    expect(bossState(state)).not.toBeNull();
  });

  it('крыса погибает после пяти попаданий', () => {
    const state = waveFifteen();
    const boss = spawnBoss(state);
    for (let i = 0; i < 4; i++) hitEnemy(state, boss);
    expect(bossAlive(state)).toBe(true);
    hitEnemy(state, boss);
    expect(bossAlive(state)).toBe(false);
    expect(state.enemies).toHaveLength(0);
  });
});

describe('исход партии', () => {
  it('победа: пятнадцатая волна зачищена вместе с крысой', () => {
    const state = waveFifteen();
    state.wave.spawned = state.wave.total;
    state.wave.eaten = state.wave.total;
    advance(state, 1 / 60);
    // Крыса появляется в последней волне: пока она жива, партия не кончена.
    const boss = bossState(state);
    expect(boss).not.toBeNull();
    for (let i = 0; i < 5; i++) hitEnemy(state, boss!);
    advance(state, 1 / 60);
    expect(state.phase).toBe('won');
    expect(checkOutcome(state)).toBe('won');
  });

  it('пока крыса жива, волна не закончена', () => {
    const state = waveFifteen();
    state.wave.spawned = state.wave.total;
    state.wave.eaten = state.wave.total;
    spawnBoss(state);
    advance(state, 1 / 60);
    expect(state.phase).toBe('fight');
  });

  it('поражение: здоровье кота упало до нуля', () => {
    const state = createGameState(1);
    damageCat(state, 200);
    expect(checkOutcome(state)).toBe('lost');
    expect(state.phase).toBe('lost');
  });

  it('после поражения партия больше не живёт', () => {
    const state = createGameState(1);
    damageCat(state, 200);
    advance(state, 1 / 60);
    const time = state.time;
    advance(state, 1);
    expect(state.time).toBe(time);
  });

  it('игра продолжается, пока кот жив', () => {
    const state = createGameState(1);
    expect(checkOutcome(state)).toBe('playing');
    expect(state.phase).not.toBe('lost');
  });

  it('враг, убитый у кота, считается зачищенным', () => {
    const state = createGameState(1);
    const enemy = spawnEnemy(state, 'mouse', 100, 100);
    hitEnemy(state, enemy);
    expect(state.enemies).toHaveLength(0);
    expect(state.wave.eaten).toBe(1);
  });
});
