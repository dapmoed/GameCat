/**
 * Справка о новых врагах: карточка перед первым появлением.
 */
import { describe, it, expect } from 'vitest';
import { helpCard, HELP_TIME } from '../../src/game/help';
import { ENEMIES, ENEMY_KINDS } from '../../src/config/enemies';

describe('справка о врагах', () => {
  it('у каждого врага есть название и объяснение угрозы', () => {
    for (const kind of ENEMY_KINDS) {
      expect(ENEMIES[kind].name.length).toBeGreaterThan(0);
      expect(ENEMIES[kind].threat.length).toBeGreaterThan(10);
    }
  });

  it('карточка берёт имя и справку из описания врага', () => {
    const card = helpCard('poisonMouse');
    expect(card.kind).toBe('poisonMouse');
    expect(card.name).toBe(ENEMIES.poisonMouse.name);
    expect(card.threat).toBe(ENEMIES.poisonMouse.threat);
  });

  it('карточка показывается не меньше двух с половиной секунд', () => {
    expect(HELP_TIME).toBeGreaterThanOrEqual(2.5);
  });
});
