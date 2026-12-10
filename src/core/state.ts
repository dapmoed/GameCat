/**
 * Состояние партии. Раздел дизайна 6.8: игра — это состояние, которое
 * меняется по шагам. Здесь только данные; правила живут в `src/core/`.
 */
import type { CatAge } from '../config/cat';
import type { EnemyKind } from '../config/enemies';
import type { BuffKind } from '../config/enemies';
import type { ItemReward, ItemSprite } from '../config/items';
import type { FurnitureEdge, RoomId } from '../config/rooms';
import type { DifficultyId } from '../config/difficulty';
import { DEFAULT_DIFFICULTY } from '../config/difficulty';
import type { DeathCause } from '../config/score';
import { CAT, STAGE_ORDER } from '../config/cat';
import { SCREEN } from '../config/screen';
import { difficultyCatHealth, difficultyCatHunger } from './difficulty';
import type { Rng, RngState } from './rng';
import { createBoundRng } from './rng';

/** Точка на экране. */
export interface Vec {
  x: number;
  y: number;
}

/** Фаза партии. */
export type Phase = 'menu' | 'intro' | 'fight' | 'upgrade' | 'won' | 'lost';

/** Активный бафф: вид, множитель и время окончания. */
export interface BuffState {
  /** Вид баффа. */
  kind: BuffKind;
  /** Множитель эффекта. */
  strength: number;
  /** Игровое время, когда бафф заканчивается. */
  until: number;
}

/** Состояние кота. */
export interface CatState {
  /** Позиция кота. */
  x: number;
  y: number;
  /** Возраст кота. */
  age: CatAge;
  /** Здоровье. */
  health: number;
  /** Запас здоровья. */
  maxHealth: number;
  /** Сытость. */
  hunger: number;
  /** Запас сытости. */
  maxHunger: number;
  /** Накопленный опыт. */
  xp: number;
  /** До какого времени действует отравление. */
  poisonUntil: number;
  /** Активные баффы. */
  buffs: BuffState[];
  /** Очередь целей броска. */
  targetQueue: number[];
  /** Текущая цель броска. */
  currentTarget: number | null;
  /** Фаза броска. */
  lungePhase: 'idle' | 'toTarget' | 'bite' | 'return';
  /** Сколько длится текущий бросок. */
  lungeTimer: number;
  /** Сколько длится укус. */
  biteTimer: number;
  /** Через сколько секунд крик снова доступен. */
  yellCooldown: number;
  /** Через сколько секунд лазер снова сработает. */
  laserCooldown: number;
  /** Через сколько секунд можно снова бросить клубок. */
  ballCooldown: number;
  /** Куда лазер ударил в последний раз: нужно для рисунка луча. */
  laserTarget: Vec | null;
}

/** Состояние врага. */
export interface EnemyState {
  /** Номер врага в партии. */
  id: number;
  /** Вид врага. */
  kind: EnemyKind;
  /** Позиция. */
  x: number;
  y: number;
  /** Сколько попаданий осталось. */
  hp: number;
  /** Таймер до следующего укуса. */
  biteTimer: number;
  /** Таймер до следующего воровства. */
  stealTimer: number;
  /** Направление движения. */
  dirX: number;
  dirY: number;
  /** Фаза зигзага. */
  zigzagPhase: number;
  /** До какого времени враг оглушён и лежит на спине. */
  stunUntil: number;
  /**
   * Когда враг появился на поле.
   *
   * От этого времени считается, как быстро его убрали: чем меньше прошло
   * времени, тем больше очков он принёс.
   */
  appearedAt: number;
  /**
   * Кромка мебели, из-под которой враг выходит.
   *
   * Пока враг за кромкой, его закрывает слой мебели: выглядит так, будто он
   * выползает из-под шкафа. `null` — враг появился не из мебели.
   */
  edge: FurnitureEdge | null;
  /**
   * Точка вдоль мебели, до которой враг ползёт после выхода из-под неё.
   *
   * `null` — враг идёт к коту сразу.
   */
  rail: Vec | null;
}

/** Летящий снаряд кота: бросок клубка. */
export interface ProjectileState {
  /** Номер снаряда в партии. */
  id: number;
  /** Позиция. */
  x: number;
  y: number;
  /** Направление полёта. */
  dirX: number;
  dirY: number;
  /** Номер цели, если она ещё жива. */
  targetId: number | null;
}

/** Вещь на мебели. Её вид не определяет содержимое. */
export interface ItemState extends Vec {
  id: number;
  sprite: ItemSprite;
  room: RoomId;
  reward: ItemReward;
}

/** Состояние волны. */
export interface WaveState {
  /** Номер волны, с единицы. */
  number: number;
  /** Комната волны. */
  room: RoomId;
  /** Сколько врагов появилось. */
  spawned: number;
  /** Сколько врагов съедено. */
  eaten: number;
  /** Сколько врагов убито за волну: без ушедших за экран. */
  killed: number;
  /** Сколько врагов в волне, без босса. */
  total: number;
  /** Крыса уже появилась. */
  bossSpawned: boolean;
  /** Время до следующего врага. */
  nextSpawnIn: number;
  /** Время до начала волны. */
  introTimer: number;
  /** Состав волны: виды врагов в порядке появления. */
  composition: EnemyKind[];
}

/** Статистика партии. */
export interface GameStats {
  /** Сколько врагов съедено. */
  kills: number;
  /** Сколько предметов взято. */
  itemsUsed: number;
  /** Сколько здоровья потеряно. */
  damageTaken: number;
  /** Сколько ядовитых врагов съедено. */
  poisonEaten: number;
  /** Сколько ядовитых врагов съедено в текущей волне. */
  poisonEatenInWave: number;
  /** Съедено обычных врагов. */
  eatenNormal: number;
  /** Съедено золотых мышей. */
  eatenGold: number;
  /** Съедено ядовитых врагов. */
  eatenPoison: number;
  /** Съедена крыса-босс. */
  eatenBoss: number;
  /**
   * Очки за убранных врагов с учётом скорости.
   *
   * Вес врага умножается на долю, зависящую от того, как быстро его убрали
   * после появления.
   */
  enemyScore: number;
  /** Сколько волн пройдено. */
  wavesCleared: number;
  /** От чего кот погиб; `null`, пока кот жив. */
  deathCause: DeathCause | null;
}

/** Состояние партии целиком. */
export interface GameState {
  /** Зерно генератора. */
  seed: number;
  /** Сложность партии: выбрана до старта и действует всю партию. */
  difficulty: DifficultyId;
  /** Состояние генератора: сохраняется, чтобы партию можно было повторить. */
  rng: RngState;
  /** Игровое время, с. */
  time: number;
  /** Фаза партии. */
  phase: Phase;
  /** Кот. */
  cat: CatState;
  /** Враги. */
  enemies: EnemyState[];
  /** Снаряды кота. */
  projectiles: ProjectileState[];
  /** Предметы. */
  items: ItemState[];
  /** Содержимое подбираемых вещей по ID. */
  itemRewards: Partial<Record<number, ItemReward>>;
  /** Сколько вещей найдено в текущей комнате. */
  roomFound: number;
  roomOffer: string[];
  roomUpgradeSelected: boolean;
  itemsByRoom: Record<RoomId, number>;
  roomEnemyScore: number;
  hintItemId: number | null;
  hintStartedAt: number;
  lastFindOrHintAt: number;
  /** Волна. */
  wave: WaveState;
  /** Уровни улучшений по идентификатору. */
  upgrades: Record<string, number>;
  /** Следующий номер врага. */
  nextEnemyId: number;
  /** Следующий номер предмета. */
  nextItemId: number;
  /** Следующий номер снаряда. */
  nextProjectileId: number;
  /** Статистика. */
  stats: GameStats;
}

/** Генератор партии: его состояние хранится в самой партии. */
export function gameRng(state: GameState): Rng {
  return createBoundRng(
    () => state.rng,
    (next) => {
      state.rng = next;
    },
  );
}

/**
 * Создаёт начальное состояние партии.
 *
 * Сложность входит в состояние и умножает числа кота: запас здоровья и сытости
 * считаются сразу по выбранной сложности.
 *
 * @param seed зерно партии
 * @param difficulty сложность партии
 */
export function createGameState(seed: number, difficulty: DifficultyId = DEFAULT_DIFFICULTY): GameState {
  const maxHealth = difficultyCatHealth(difficulty, CAT.maxHealth);
  const maxHunger = difficultyCatHunger(difficulty, CAT.maxHunger);

  return {
    seed,
    difficulty,
    rng: seed >>> 0,
    time: 0,
    phase: 'menu',
    cat: {
      x: SCREEN.catX,
      y: SCREEN.catY,
      age: STAGE_ORDER[0],
      health: maxHealth,
      maxHealth,
      hunger: maxHunger,
      maxHunger,
      xp: 0,
      poisonUntil: 0,
      buffs: [],
      targetQueue: [],
      currentTarget: null,
      lungePhase: 'idle',
      lungeTimer: 0,
      biteTimer: 0,
      yellCooldown: 0,
      laserCooldown: 0,
      ballCooldown: 0,
      laserTarget: null,
    },
    enemies: [],
    projectiles: [],
    items: [],
    itemRewards: {},
    roomFound: 0,
    roomOffer: [],
    roomUpgradeSelected: false,
    itemsByRoom: { kitchen: 0, pantry: 0, attic: 0 },
    roomEnemyScore: 0,
    hintItemId: null,
    hintStartedAt: 0,
    lastFindOrHintAt: 0,
    wave: {
      number: 1,
      room: 'kitchen',
      spawned: 0,
      eaten: 0,
      killed: 0,
      total: 0,
      bossSpawned: false,
      nextSpawnIn: 0,
      introTimer: 0,
      composition: [],
    },
    upgrades: {},
    nextEnemyId: 1,
    nextItemId: 1,
    nextProjectileId: 1,
    stats: {
      kills: 0,
      itemsUsed: 0,
      damageTaken: 0,
      poisonEaten: 0,
      poisonEatenInWave: 0,
      eatenNormal: 0,
      eatenGold: 0,
      eatenPoison: 0,
      eatenBoss: 0,
      enemyScore: 0,
      wavesCleared: 0,
      deathCause: null,
    },
  };
}
