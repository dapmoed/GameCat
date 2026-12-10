/**
 * Возраст и способности кота. Раздел дизайна 6.6.
 */
import { describe, it, expect } from 'vitest';
import { createGameState } from '../../src/core/state';
import { advance } from '../../src/core/step';
import { spawnEnemy } from '../../src/core/enemies';
import {
  ageForXp,
  canUseAbility,
  hasAbility,
  updateAge,
  useBall,
  useLaser,
  useYell,
} from '../../src/core/abilities';
import { ABILITIES } from '../../src/config/abilities';
import { CAT } from '../../src/config/cat';
import { SCREEN } from '../../src/config/screen';

describe('возраст кота', () => {
  it('опыт ниже порога не меняет возраст', () => {
    expect(ageForXp(CAT.xpThresholds.teen - 1)).toBe('kitten');
    expect(ageForXp(0)).toBe('kitten');
  });

  it('пороги опыта меняют возраст', () => {
    expect(ageForXp(CAT.xpThresholds.teen)).toBe('teen');
    expect(ageForXp(CAT.xpThresholds.adult)).toBe('adult');
    expect(ageForXp(CAT.xpThresholds.senior)).toBe('senior');
  });

  it('при смене возраста кот лечится на CAT.stageHeal', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.health = 40;
    state.cat.xp = CAT.xpThresholds.teen;
    updateAge(state);
    expect(state.cat.age).toBe('teen');
    expect(state.cat.health).toBe(40 + CAT.stageHeal);
  });

  it('лечение не превышает запас здоровья', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.teen;
    updateAge(state);
    expect(state.cat.health).toBe(CAT.maxHealth);
  });

  it('возраст растёт по мере накопления опыта', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.adult;
    updateAge(state);
    expect(state.cat.age).toBe('adult');
    state.cat.xp = CAT.xpThresholds.senior;
    updateAge(state);
    expect(state.cat.age).toBe('senior');
  });

  it('способности накапливаются: у пожилого доступны все три', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.senior;
    updateAge(state);
    expect(hasAbility(state, 'ball')).toBe(true);
    expect(hasAbility(state, 'yell')).toBe(true);
    expect(hasAbility(state, 'laser')).toBe(true);
  });

  it('котёнок не умеет ни одной способности', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    expect(hasAbility(state, 'ball')).toBe(false);
    expect(hasAbility(state, 'yell')).toBe(false);
    expect(hasAbility(state, 'laser')).toBe(false);
  });
});

describe('крик', () => {
  it('оглушает врагов в радиусе 170 на 3 с', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.adult;
    updateAge(state);
    const near = spawnEnemy(state, 'mouse', SCREEN.catX + 100, SCREEN.catY);
    expect(useYell(state)).toBe(true);
    expect(near.stunUntil).toBeCloseTo(state.time + ABILITIES.yell.stunTime, 5);
  });

  it('далёкие враги не оглушаются', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.adult;
    updateAge(state);
    const far = spawnEnemy(state, 'mouse', SCREEN.catX + 300, SCREEN.catY);
    useYell(state);
    expect(far.stunUntil).toBe(0);
  });

  it('оглушённый враг не ползёт и не кусает', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.adult;
    updateAge(state);
    const enemy = spawnEnemy(state, 'mouse', SCREEN.catX + 20, SCREEN.catY);
    useYell(state);
    const x = enemy.x;
    const health = state.cat.health;
    advance(state, 2);
    expect(enemy.x).toBeCloseTo(x, 5);
    expect(state.cat.health).toBe(health);
  });

  it('после оглушения враг снова ползёт', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.adult;
    updateAge(state);
    const enemy = spawnEnemy(state, 'mouse', SCREEN.catX + 200, SCREEN.catY);
    useYell(state);
    const x = enemy.x;
    advance(state, ABILITIES.yell.stunTime + 0.5);
    expect(enemy.x).toBeLessThan(x);
  });

  it('крик перезаряжается 12 с', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.adult;
    updateAge(state);
    expect(useYell(state)).toBe(true);
    expect(canUseAbility(state, 'yell')).toBe(false);
    expect(useYell(state)).toBe(false);
    advance(state, ABILITIES.yell.cooldown - 0.1);
    expect(canUseAbility(state, 'yell')).toBe(false);
    advance(state, 0.2);
    expect(canUseAbility(state, 'yell')).toBe(true);
  });
});

describe('бросок клубка', () => {
  it('клубок не бросается по близкой цели', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.teen;
    updateAge(state);
    const enemy = spawnEnemy(state, 'mouse', SCREEN.catX + 100, SCREEN.catY);
    expect(useBall(state, enemy.id)).toBe(false);
    expect(state.projectiles).toHaveLength(0);
  });

  it('клубок не бросается по слишком далёкой цели', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.teen;
    updateAge(state);
    const enemy = spawnEnemy(state, 'mouse', SCREEN.catX, SCREEN.catY - 460);
    expect(useBall(state, enemy.id)).toBe(false);
  });

  it('клубок бросается по цели в нужной дистанции', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.teen;
    updateAge(state);
    const enemy = spawnEnemy(state, 'mouse', SCREEN.catX, SCREEN.catY - 300);
    expect(useBall(state, enemy.id)).toBe(true);
    expect(state.projectiles).toHaveLength(1);
  });

  it('клубок летит со скоростью 900 px/с', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.teen;
    updateAge(state);
    const enemy = spawnEnemy(state, 'mouse', SCREEN.catX, SCREEN.catY - 300);
    useBall(state, enemy.id);
    const start = { x: state.projectiles[0].x, y: state.projectiles[0].y };
    advance(state, 0.1);
    const travelled = Math.hypot(state.projectiles[0].x - start.x, state.projectiles[0].y - start.y);
    // За 0,1 с снаряд пролетает 90 px; больше — он уже попал в цель.
    expect(travelled).toBeGreaterThan(60);
    expect(travelled).toBeLessThanOrEqual(ABILITIES.ball.speed * 0.1 + 1);
  });

  it('клубок убивает обычного врага, но не даёт сытости и опыта', () => {
    const withBall = createGameState(1);
    withBall.phase = 'fight';
    const plain = createGameState(1);
    plain.phase = 'fight';
    for (const state of [withBall, plain]) {
      state.cat.xp = CAT.xpThresholds.teen;
      updateAge(state);
      spawnEnemy(state, 'mouse', SCREEN.catX, SCREEN.catY - 300);
    }
    useBall(withBall, withBall.enemies[0].id);
    advance(withBall, 1);
    advance(plain, 1);

    expect(withBall.enemies).toHaveLength(0);
    expect(withBall.cat.xp).toBe(plain.cat.xp);
    expect(withBall.cat.hunger).toBeCloseTo(plain.cat.hunger, 5);
  });

  it('по крысе клубок считается одним попаданием', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.teen;
    updateAge(state);
    const rat = spawnEnemy(state, 'rat', SCREEN.catX, SCREEN.catY - 300);
    useBall(state, rat.id);
    advance(state, 1);
    expect(rat.hp).toBe(4);
    expect(state.enemies).toHaveLength(1);
  });

  it('клубок недоступен котёнку', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'mouse', SCREEN.catX, SCREEN.catY - 300);
    expect(useBall(state, enemy.id)).toBe(false);
  });
});

describe('лазер', () => {
  it('выжигает ближайшего ядовитого врага', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.senior;
    updateAge(state);
    spawnEnemy(state, 'goldMouse', SCREEN.catX + 100, SCREEN.catY);
    const poison = spawnEnemy(state, 'poisonMouse', SCREEN.catX + 200, SCREEN.catY);
    useLaser(state);
    expect(state.enemies).toHaveLength(1);
    expect(state.enemies[0].id).not.toBe(poison.id);
  });

  it('без ядовитых выжигает самого быстрого', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.senior;
    updateAge(state);
    spawnEnemy(state, 'mouse', SCREEN.catX + 100, SCREEN.catY);
    const fast = spawnEnemy(state, 'goldMouse', SCREEN.catX + 300, SCREEN.catY);
    useLaser(state);
    expect(state.enemies).toHaveLength(1);
    expect(state.enemies[0].id).not.toBe(fast.id);
  });

  it('лазер срабатывает раз в 5 с', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.senior;
    updateAge(state);
    spawnEnemy(state, 'mouse', SCREEN.catX + 240, SCREEN.catY);
    spawnEnemy(state, 'mouse', SCREEN.catX + 260, SCREEN.catY);
    advance(state, 0.1);
    expect(state.enemies).toHaveLength(1);
    advance(state, ABILITIES.laser.period - 0.3);
    expect(state.enemies).toHaveLength(1);
    advance(state, 0.4);
    expect(state.enemies).toHaveLength(0);
  });

  it('по крысе лазер считается одним попаданием', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.senior;
    updateAge(state);
    const rat = spawnEnemy(state, 'rat', SCREEN.catX + 300, SCREEN.catY);
    useLaser(state);
    expect(rat.hp).toBe(4);
    expect(state.enemies).toHaveLength(1);
  });

  it('лазер не даёт опыта и сытости', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    state.cat.xp = CAT.xpThresholds.senior;
    updateAge(state);
    spawnEnemy(state, 'poisonMouse', SCREEN.catX + 300, SCREEN.catY);
    useLaser(state);
    expect(state.cat.xp).toBe(CAT.xpThresholds.senior);
    expect(state.cat.hunger).toBe(CAT.maxHunger);
    expect(state.cat.health).toBe(CAT.maxHealth);
  });

  it('лазер недоступен котёнку и взрослому', () => {
    const state = createGameState(1);
    state.phase = 'fight';
    const enemy = spawnEnemy(state, 'mouse', SCREEN.catX + 300, SCREEN.catY);
    expect(useLaser(state)).toBe(false);
    state.cat.xp = CAT.xpThresholds.adult;
    updateAge(state);
    expect(useLaser(state)).toBe(false);
    expect(enemy.hp).toBe(1);
  });
});
