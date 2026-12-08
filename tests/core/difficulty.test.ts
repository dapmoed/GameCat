/**
 * Сложности партии: множители чисел. Бэклог B3.
 */
import { describe, it, expect } from 'vitest';
import { DIFFICULTIES, DIFFICULTY_ORDER, nextDifficulty, difficultyDef } from '../../src/config/difficulty';
import {
  difficultyBiteDamage,
  difficultyCatHealth,
  difficultyCatHunger,
  difficultyEnemyCount,
  difficultyItemsDelta,
  difficultySpeedMultiplier,
} from '../../src/core/difficulty';
import { createGameState } from '../../src/core/state';
import { startWave, waveEnemyCountFor } from '../../src/core/waves';
import { effectiveItemsPerWave } from '../../src/core/upgrades';
import { WAVES } from '../../src/config/waves';

describe('таблица сложностей', () => {
  it('три сложности, каждая со своим идентификатором', () => {
    expect(DIFFICULTIES).toHaveLength(3);
    expect(new Set(DIFFICULTIES.map((d) => d.id)).size).toBe(3);
    expect(DIFFICULTY_ORDER).toEqual(['easy', 'normal', 'hard']);
  });

  it('обычная сложность не меняет нынешние числа', () => {
    const normal = difficultyDef('normal');
    expect(normal.enemyCount).toBe(1);
    expect(normal.enemySpeed).toBe(1);
    expect(normal.catHealth).toBe(1);
    expect(normal.catHunger).toBe(1);
    expect(normal.biteDamage).toBe(1);
    expect(normal.itemsPerWave).toBe(0);
  });

  it('сложности переключаются по кругу', () => {
    expect(nextDifficulty('easy')).toBe('normal');
    expect(nextDifficulty('normal')).toBe('hard');
    expect(nextDifficulty('hard')).toBe('easy');
  });

  it('незнакомая сложность даёт обычную', () => {
    expect(difficultyDef('impossible' as never).id).toBe('normal');
  });
});

describe('множители сложности', () => {
  it('лёгкая: врагов меньше, кот крепче, кусают слабее', () => {
    expect(difficultyEnemyCount('easy', 5)).toBeLessThan(WAVES.enemyCount(5));
    expect(difficultySpeedMultiplier('easy', 5)).toBeLessThan(WAVES.speedMultiplier(5));
    expect(difficultyCatHealth('easy', 100)).toBe(130);
    expect(difficultyCatHunger('easy', 100)).toBe(120);
    expect(difficultyBiteDamage('easy', 10)).toBeCloseTo(7, 6);
    expect(difficultyItemsDelta('easy')).toBe(1);
  });

  it('сложная: врагов больше, кот слабее, кусают сильнее', () => {
    expect(difficultyEnemyCount('hard', 5)).toBeGreaterThan(WAVES.enemyCount(5));
    expect(difficultySpeedMultiplier('hard', 5)).toBeGreaterThan(WAVES.speedMultiplier(5));
    expect(difficultyCatHealth('hard', 100)).toBe(80);
    expect(difficultyCatHunger('hard', 100)).toBe(100);
    expect(difficultyBiteDamage('hard', 10)).toBeCloseTo(13, 6);
    expect(difficultyItemsDelta('hard')).toBe(-1);
  });

  it('число врагов в волне остаётся целым', () => {
    for (const id of DIFFICULTY_ORDER) {
      for (let wave = 1; wave <= WAVES.total; wave++) {
        expect(Number.isInteger(difficultyEnemyCount(id, wave))).toBe(true);
        expect(difficultyEnemyCount(id, wave)).toBeGreaterThan(0);
      }
    }
  });
});

describe('сложность в состоянии партии', () => {
  it('сложность хранится в партии и по умолчанию обычная', () => {
    expect(createGameState(1).difficulty).toBe('normal');
    expect(createGameState(1, 'hard').difficulty).toBe('hard');
  });

  it('здоровье и сытость кота считаются по сложности', () => {
    const easy = createGameState(1, 'easy');
    expect(easy.cat.maxHealth).toBe(130);
    expect(easy.cat.health).toBe(130);
    expect(easy.cat.maxHunger).toBe(120);
    expect(easy.cat.hunger).toBe(120);

    const hard = createGameState(1, 'hard');
    expect(hard.cat.maxHealth).toBe(80);
    expect(hard.cat.health).toBe(80);
  });

  it('число врагов в волне зависит от сложности', () => {
    const easy = createGameState(1, 'easy');
    const normal = createGameState(1, 'normal');
    const hard = createGameState(1, 'hard');

    expect(waveEnemyCountFor(easy, 5)).toBeLessThan(waveEnemyCountFor(normal, 5));
    expect(waveEnemyCountFor(hard, 5)).toBeGreaterThan(waveEnemyCountFor(normal, 5));
  });

  it('состав волны и её счётчик согласованы со сложностью', () => {
    const easy = createGameState(1, 'easy');
    startWave(easy, 5);
    expect(easy.wave.total).toBe(waveEnemyCountFor(easy, 5));
    expect(easy.wave.composition).toHaveLength(easy.wave.total);
  });

  it('число предметов за волну зависит от сложности', () => {
    const easy = createGameState(1, 'easy');
    const normal = createGameState(1, 'normal');
    const hard = createGameState(1, 'hard');

    expect(effectiveItemsPerWave(easy)).toBe(effectiveItemsPerWave(normal) + 1);
    expect(effectiveItemsPerWave(hard)).toBe(effectiveItemsPerWave(normal) - 1);
  });

  it('улучшение «Чутьё» работает на любой сложности', () => {
    const hard = createGameState(1, 'hard');
    const plain = effectiveItemsPerWave(hard);
    hard.upgrades.sense = 2;
    expect(effectiveItemsPerWave(hard)).toBe(plain + 2);
  });
});
