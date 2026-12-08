/**
 * Съедание врага: сытость, опыт, яд и баффы. Раздел дизайна 6.3.
 *
 * Ядовитый враг при съедании отравляет: урон сразу и на `poison.duration`
 * секунд сытость падает вдвое быстрее. Отравление не копится: новое
 * отравление обновляет срок, а не складывает его.
 */
import type { BuffState, EnemyState, GameState } from './state';
import { ENEMIES } from '../config/enemies';
import { CAT } from '../config/cat';
import { ENEMY_TIER } from '../config/score';
import { damageCat, feedCat } from './cat';
import { effectivePoisonDamage, effectivePoisonDuration } from './upgrades';

/** Съедает врага: сытость, опыт, яд и бафф. */
export function eatEnemy(state: GameState, enemy: EnemyState): void {
  const def = ENEMIES[enemy.kind];

  feedCat(state, def.eat.hunger);
  state.cat.xp += xpGain(state, def.eat.xp);

  // Съеденные враги считаются по виду: у каждого вида свой вес в очках.
  const tier = ENEMY_TIER[enemy.kind];
  if (tier === 'gold') state.stats.eatenGold += 1;
  else if (tier === 'poison') state.stats.eatenPoison += 1;
  else if (tier === 'boss') state.stats.eatenBoss += 1;
  else state.stats.eatenNormal += 1;

  if (def.poison) {
    state.stats.poisonEaten += 1;
    state.stats.poisonEatenInWave += 1;
    damageCat(state, effectivePoisonDamage(state, def.poison.damage));
    // Яд обновляет срок: отравление не накапливается.
    state.cat.poisonUntil = Math.max(
      state.cat.poisonUntil,
      state.time + effectivePoisonDuration(state, def.poison.duration),
    );
  }

  if (def.buff) {
    addBuff(state, {
      kind: def.buff.kind,
      strength: def.buff.strength,
      until: state.time + def.buff.duration,
    });
  }
}

/** Опыт с учётом баффа «Опыт ×2». */
export function xpGain(state: GameState, base: number): number {
  const buff = activeBuffs(state).find((b) => b.kind === 'doubleXp');
  return buff ? Math.round(base * buff.strength) : base;
}

/** Действующие баффы: просроченные отбрасываются. */
export function activeBuffs(state: GameState): BuffState[] {
  state.cat.buffs = state.cat.buffs.filter((buff) => buff.until > state.time);
  return state.cat.buffs;
}

/** Есть ли действующий бафф такого вида. */
export function hasBuff(state: GameState, kind: BuffState['kind']): boolean {
  return activeBuffs(state).some((buff) => buff.kind === kind);
}

/** Добавляет бафф: такой же вид обновляет срок и силу. */
export function addBuff(state: GameState, buff: BuffState): void {
  const existing = state.cat.buffs.find((b) => b.kind === buff.kind);
  if (existing) {
    existing.until = Math.max(existing.until, buff.until);
    existing.strength = Math.max(existing.strength, buff.strength);
    return;
  }
  state.cat.buffs.push(buff);
}

/** Сытость не падает, пока действует бафф «Сытость». */
export function isFullBuffed(state: GameState): boolean {
  return hasBuff(state, 'full');
}

/** Скорость падения сытости с учётом отравления. */
export function hungerDrain(state: GameState): number {
  if (isFullBuffed(state)) return 0;
  return CAT.hungerDrain * (state.time < state.cat.poisonUntil ? CAT.poisonHungerMultiplier : 1);
}
