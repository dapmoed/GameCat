import { describe, it, expect } from 'vitest';
import { SCREEN } from '../../src/config/screen';
import { ROOM_IDS } from '../../src/config/rooms';
import { CAT, STAGE_ORDER } from '../../src/config/cat';
import { ENEMIES, ENEMY_KINDS } from '../../src/config/enemies';
import { WAVES } from '../../src/config/waves';
import { UPGRADES } from '../../src/config/upgrades';
import { ITEMS } from '../../src/config/items';

describe('экран', () => {
  it('портретный 540×960, кот в центре', () => {
    expect([SCREEN.width, SCREEN.height]).toEqual([540, 960]);
    expect([SCREEN.catX, SCREEN.catY]).toEqual([270, 480]);
  });
});

describe('возраст кота', () => {
  it('четыре этапа по порядку', () => {
    expect(STAGE_ORDER).toEqual(['kitten', 'teen', 'adult', 'senior']);
  });

  it('пороги опыта растут', () => {
    const t = CAT.xpThresholds;
    expect(t.teen).toBeGreaterThan(0);
    expect(t.adult).toBeGreaterThan(t.teen);
    expect(t.senior).toBeGreaterThan(t.adult);
  });
});

describe('враги', () => {
  it('восемь типов', () => {
    expect(ENEMY_KINDS).toHaveLength(8);
    expect(new Set(ENEMY_KINDS).size).toBe(8);
  });

  it('мышь и таракан съедобны и кусают', () => {
    for (const kind of ['mouse', 'cockroach'] as const) {
      expect(ENEMIES[kind].eat.hunger).toBeGreaterThan(0);
      expect(ENEMIES[kind].eat.xp).toBeGreaterThan(0);
      expect(ENEMIES[kind].bite?.damage).toBeGreaterThan(0);
      expect(ENEMIES[kind].poison).toBeNull();
      expect(ENEMIES[kind].steal).toBeNull();
    }
  });

  it('ядовитые не кусают, а воруют сытость и отравляют при съедании', () => {
    for (const kind of ['poisonMouse', 'poisonCockroach'] as const) {
      expect(ENEMIES[kind].bite).toBeNull();
      expect(ENEMIES[kind].steal?.hunger).toBeGreaterThan(0);
      expect(ENEMIES[kind].poison?.damage).toBeGreaterThan(0);
      expect(ENEMIES[kind].poison?.duration).toBeGreaterThan(0);
    }
  });

  it('трое врагов дают бафф', () => {
    expect(ENEMIES.boostMouse.buff?.kind).toBe('haste');
    expect(ENEMIES.fullCockroach.buff?.kind).toBe('full');
    expect(ENEMIES.goldMouse.buff?.kind).toBe('doubleXp');
  });

  it('только крысе нужно пять попаданий', () => {
    expect(ENEMIES.rat.hits).toBe(5);
    for (const kind of ENEMY_KINDS) {
      if (kind !== 'rat') expect(ENEMIES[kind].hits).toBe(1);
    }
  });

  it('таракан быстрее мыши', () => {
    expect(ENEMIES.cockroach.speed).toBeGreaterThan(ENEMIES.mouse.speed);
  });
});

describe('волны', () => {
  it('15 волн, три комнаты по пять', () => {
    expect(WAVES.total).toBe(15);
    expect(WAVES.rooms.map((r) => [r.id, r.from, r.to])).toEqual([
      ['kitchen', 1, 5],
      ['pantry', 6, 10],
      ['attic', 11, 15],
    ]);
  });

  it('число врагов растёт с волной', () => {
    expect(Number.isInteger(WAVES.enemyCount(1))).toBe(true);
    for (let n = 2; n <= WAVES.total; n++) {
      expect(WAVES.enemyCount(n)).toBeGreaterThan(WAVES.enemyCount(n - 1));
    }
  });

  it('интервал появления уменьшается', () => {
    for (let n = 2; n <= WAVES.total; n++) {
      expect(WAVES.spawnInterval(n)).toBeLessThan(WAVES.spawnInterval(n - 1));
    }
  });

  it('скорость растёт с волной', () => {
    expect(WAVES.speedMultiplier(1)).toBe(1);
    for (let n = 2; n <= WAVES.total; n++) {
      expect(WAVES.speedMultiplier(n)).toBeGreaterThan(WAVES.speedMultiplier(n - 1));
    }
  });

  it('состав комнат в сумме даёт 100 %', () => {
    for (const id of ROOM_IDS) {
      const m = WAVES.mix[id];
      expect(m.mouse + m.cockroach + m.poison).toBe(100);
    }
  });

  it('ядовитые появляются с третьей волны, баффы — со второй', () => {
    expect(WAVES.poisonFromWave).toBe(3);
    expect(WAVES.buffFromWave).toBe(2);
    expect(WAVES.buffShare).toBeGreaterThan(0);
    expect(WAVES.buffShare).toBeLessThan(1);
  });

  it('крыса выходит на 15-й волне', () => {
    expect(WAVES.boss.wave).toBe(15);
    expect(WAVES.boss.kind).toBe('rat');
    expect(WAVES.boss.afterShare).toBeGreaterThan(0);
    expect(WAVES.boss.afterShare).toBeLessThan(1);
  });

  it('номер волны за пределами 1…15 приводится к допустимому', () => {
    const first = {
      enemyCount: WAVES.enemyCount(1),
      spawnInterval: WAVES.spawnInterval(1),
      speedMultiplier: WAVES.speedMultiplier(1),
    };
    const last = {
      enemyCount: WAVES.enemyCount(WAVES.total),
      spawnInterval: WAVES.spawnInterval(WAVES.total),
      speedMultiplier: WAVES.speedMultiplier(WAVES.total),
    };
    // Ноль, отрицательные числа и число больше последней волны дают те же
    // числа, что и первая и последняя волны.
    for (const n of [0, -1, -100, WAVES.total + 1, 1000]) {
      expect(WAVES.enemyCount(n)).toBe(n <= 1 ? first.enemyCount : last.enemyCount);
      expect(WAVES.spawnInterval(n)).toBe(n <= 1 ? first.spawnInterval : last.spawnInterval);
      expect(WAVES.speedMultiplier(n)).toBe(
        n <= 1 ? first.speedMultiplier : last.speedMultiplier,
      );
    }
  });

  it('за пределами диапазона числа волны остаются конечными', () => {
    for (const n of [0, -1, WAVES.total + 1, NaN, Infinity, -Infinity]) {
      expect(Number.isFinite(WAVES.enemyCount(n))).toBe(true);
      expect(Number.isFinite(WAVES.spawnInterval(n))).toBe(true);
      expect(Number.isFinite(WAVES.speedMultiplier(n))).toBe(true);
    }
  });
});

describe('улучшения', () => {
  it('десять улучшений с уникальными id, от 1 до 5 уровней', () => {
    expect(UPGRADES).toHaveLength(10);
    expect(new Set(UPGRADES.map((u) => u.id)).size).toBe(10);
    for (const u of UPGRADES) {
      expect(u.maxLevel).toBeGreaterThanOrEqual(1);
      expect(u.maxLevel).toBeLessThanOrEqual(5);
      expect(STAGE_ORDER).toContain(u.minAge);
    }
  });

  it('способности открываются по возрасту', () => {
    const byId = new Map(UPGRADES.map((u) => [u.id, u]));
    expect(byId.get('accuracy')?.minAge).toBe('teen');
    expect(byId.get('voice')?.minAge).toBe('adult');
    expect(byId.get('laser')?.minAge).toBe('senior');
  });
});

describe('скрытые предметы', () => {
  it('девять видов, каждый лежит в существующей комнате', () => {
    expect(ITEMS).toHaveLength(9);
    expect(new Set(ITEMS.map((i) => i.kind)).size).toBe(9);
    for (const item of ITEMS) {
      expect(item.rooms.length).toBeGreaterThan(0);
      for (const room of item.rooms) expect(ROOM_IDS).toContain(room);
    }
  });

  it('в каждой комнате есть еда и есть лечение или бафф', () => {
    for (const room of ROOM_IDS) {
      const local = ITEMS.filter((i) => i.rooms.includes(room));
      expect(local.some((i) => i.hunger > 0)).toBe(true);
      expect(local.some((i) => i.health > 0 || i.buff !== null)).toBe(true);
    }
  });
});
