/**
 * Бот: три стратегии для прогонов. Раздел дизайна 9.
 *
 * «Пассивная» ест ближайшего и не разбирает ядовитых. «Осторожная» ядовитых
 * не ест, берёт предметы и пользуется криком. «Человекоподобная» реагирует
 * не сразу, промахивается и проверяет декор наугад.
 */
import type { GameState } from './state';
import type { EnemyState, ItemState } from './state';
import { ABILITIES } from '../config/abilities';
import { ENEMIES } from '../config/enemies';
import { SCREEN } from '../config/screen';
import { gameRng } from './state';
import { canUseAbility } from './abilities';
import { effectiveBallRange, upgradeDef } from './upgrades';

/** Стратегия бота. */
export type BotStrategy = 'passive' | 'careful' | 'human';

/** Действие бота за один шаг. */
export type BotAction =
  | { type: 'target'; enemyId: number }
  | { type: 'item'; itemId: number }
  | { type: 'ability'; kind: 'yell' | 'laser' | 'ball'; enemyId?: number }
  | { type: 'upgrade'; id: string };

/** Сколько целей бот ставит в очередь за один раз. */
const TARGET_LIMIT = 3;

/** Какой сытости не хватает, чтобы бот взял предмет. */
const HUNGRY_AT = 60;

/** Сколько врагов на поле считается толпой: тогда бот бьёт клубком. */
const CROWD = 5;

/** Сколько врагов на поле заставляют человека схватиться за клубок. */
const HUMAN_CROWD = 2;

/** Ниже этого здоровья человек не станет есть ядовитое. */
const POISON_HEALTH = 50;

/**
 * Решение бота для текущего состояния.
 * Возвращает null, когда делать нечего.
 */
export function botInput(state: GameState, strategy: BotStrategy = 'careful'): BotAction | null {
  const actions = botActions(state, strategy, 1);
  return actions.length > 0 ? actions[0] : null;
}

/**
 * Все решения бота за один раз: очередь целей, предмет и способности.
 * Очередь целей заполняется целиком — иначе кот простаивает.
 */
export function botActions(
  state: GameState,
  strategy: BotStrategy = 'careful',
  limit: number = TARGET_LIMIT,
  checkedDecor?: ReadonlySet<number>,
): BotAction[] {
  if (state.phase === 'upgrade') {
    const offer = state.roomOffer.map(upgradeDef).filter((entry) => entry !== undefined);
    if (offer.length === 0) return [];
    const choice = chooseUpgrade(offer);
    return [{ type: 'upgrade', id: choice.id }];
  }
  if (state.phase !== 'fight' && state.phase !== 'intro') return [];

  const actions: BotAction[] = [];

  // Клубок: ядовитого — первым, потом обычного, если врагов слишком много.
  const mayBall =
    strategy === 'careful' || (strategy === 'human' && state.enemies.length > HUMAN_CROWD);
  if (mayBall && state.projectiles.length === 0 && state.cat.ballCooldown <= 0 && canUseAbility(state, 'ball')) {
    const inRange = state.enemies.filter((enemy) => inBallRange(state, enemy));
    // Ядовитого бьём первым: он ближе всего к центру и скоро доедет до кота.
    const poison = inRange
      .filter((enemy) => ENEMIES[enemy.kind].poison)
      .sort((a, b) => centerDistance(a) - centerDistance(b))[0];
    const ordinary = inRange
      .filter((enemy) => !ENEMIES[enemy.kind].poison)
      .sort((a, b) => centerDistance(a) - centerDistance(b))[0];
    const target = poison ?? (state.enemies.length > CROWD ? ordinary : undefined);
    if (target) actions.push({ type: 'ability', kind: 'ball', enemyId: target.id });
  }

  // Цели: ближайшие враги, которых ещё нет в очереди.
  for (const enemy of pickEnemies(state, strategy, limit)) {
    actions.push({ type: 'target', enemyId: enemy.id });
  }

  // Осторожный пользуется контуром под мышью, человекоподобный пробует вслепую.
  if (state.phase === 'fight' && strategy !== 'passive') {
    const item = nearestItem(state, strategy, checkedDecor);
    const urgentThreat = state.enemies.some((enemy) => centerDistance(enemy) < 160);
    if (item && !urgentThreat && wantsItem(state, strategy)) {
      actions.push({ type: 'item', itemId: item.id });
    }
  }

  // Крик: оглушает врагов рядом, чтобы спокойно съесть остальных.
  if (strategy !== 'passive' && canUseAbility(state, 'yell')) {
    const near = state.enemies.some(
      (enemy) => distance(enemy.x, enemy.y, state.cat.x, state.cat.y) <= ABILITIES.yell.radius,
    );
    if (near) actions.push({ type: 'ability', kind: 'yell' });
  }

  return actions;
}

/**
 * Враги, которых бот берёт в очередь.
 *
 * Клубком достают тех, кто дальше 220 px от центра. Тех, кто уже подошёл
 * близко, клубком не достать — их приходится съедать. Когда толпа, бот ест
 * только близких, а остальных бьёт клубком; когда врагов мало, ест всех.
 */
function pickEnemies(state: GameState, strategy: BotStrategy, limit: number): EnemyState[] {
  const busy = new Set<number>(state.cat.targetQueue);
  if (state.cat.currentTarget !== null) busy.add(state.cat.currentTarget);

  const free = state.enemies.filter((enemy) => !busy.has(enemy.id));
  if (free.length === 0) return [];

  const safe = free.filter((enemy) => !ENEMIES[enemy.kind].poison);
  let pool = free;
  if (strategy === 'passive') {
    pool = free;
  } else if (strategy === 'human') {
    // Человекоподобный бот съедает треть ядовитых: готов взять ядовитого,
    // если тот рядом и осталось их немного.
    const poisonTotal = state.wave.composition.filter((kind) => ENEMIES[kind].poison).length;
    const mayEatPoison =
      state.stats.poisonEatenInWave < Math.floor(poisonTotal / 3) && state.cat.health > POISON_HEALTH;
    pool = mayEatPoison ? free : safe;
  } else {
    pool = safe;
  }
  // Если кроме ядовитых никого не осталось, волна не кончится, пока их не
  // съесть или не убить. Тогда бот берёт ближайшего любого вида.
  if (pool.length === 0) pool = free;

  const close = pool.filter((enemy) => centerDistance(enemy) <= ABILITIES.ball.minRange);
  const far = pool.filter((enemy) => centerDistance(enemy) > ABILITIES.ball.minRange);
  const chosen = state.cat.hunger < HUNGRY_AT ? [...close, ...far] : close;

  chosen.sort(
    (a, b) =>
      distance(a.x, a.y, state.cat.x, state.cat.y) - distance(b.x, b.y, state.cat.x, state.cat.y),
  );
  return chosen.slice(0, limit);
}

/** На ощупь бот пропускает вещи, которые уже проверил. */
function nearestItem(
  state: GameState,
  _strategy: BotStrategy,
  checkedDecor?: ReadonlySet<number>,
): ItemState | null {
  const visible = state.items.filter(({ id }) =>
    !checkedDecor?.has(id),
  );
  if (visible.length === 0) return null;
  return visible.reduce((best, item) =>
    distance(item.x, item.y, state.cat.x, state.cat.y) <
    distance(best.x, best.y, state.cat.x, state.cat.y)
      ? item
      : best,
  );
}

/** Заметит ли бот предмет: человекоподобный замечает половину. */
function wantsItem(state: GameState, strategy: BotStrategy): boolean {
  if (strategy === 'careful') return true;
  return gameRng(state).chance(0.5);
}

/** Входит ли враг в дальность броска клубка. */
function inBallRange(state: GameState, enemy: EnemyState): boolean {
  const fromCenter = distance(enemy.x, enemy.y, SCREEN.catX, SCREEN.catY);
  return fromCenter > ABILITIES.ball.minRange && fromCenter <= effectiveBallRange(state);
}

/** Расстояние между точками. */
function distance(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x1 - x2, y1 - y2);
}

/** Расстояние врага от центра комнаты. */
function centerDistance(enemy: EnemyState): number {
  return distance(enemy.x, enemy.y, SCREEN.catX, SCREEN.catY);
}

/**
 * Порядок, в каком бот берёт улучшения: сначала то, что спасает от урона,
 * потом то, что помогает быстрее есть.
 */
const UPGRADE_PRIORITY = [
  'health',
  'gut',
  'stomach',
  'hide',
  'paws',
  'sense',
  'accuracy',
  'voice',
  'laser',
  'luck',
];

/** Выбор улучшения из предложенных. */
function chooseUpgrade(offer: { id: string }[]): { id: string } {
  for (const id of UPGRADE_PRIORITY) {
    const found = offer.find((upgrade) => upgrade.id === id);
    if (found) return found;
  }
  return offer[0];
}
