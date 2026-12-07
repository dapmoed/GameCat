/**
 * Отрисовка игрового кадра: комната, предметы, враги, кот, снаряды, эффекты.
 *
 * Модуль чистый: рисует переданное состояние и ничего не знает о DOM. Ядро при
 * этом не меняется — отрисовка только читает состояние партии.
 */
import type { DrawCtx } from '../render/draw';
import { drawRoom } from '../render/rooms';
import { drawEnemy } from '../render/enemies';
import { drawItem } from '../render/items';
import { drawCat } from '../render/cat';
import type { CatPose } from '../render/cat';
import type { GameState } from '../core/state';
import type { EnemyState } from '../core/state';
import { SCREEN } from '../config/screen';
import { ENEMIES } from '../config/enemies';
import { ABILITIES } from '../config/abilities';
import { hasAbility } from '../core/abilities';
import { effectiveBallRange } from '../core/upgrades';
import { PALETTE } from '../config/palette';
import { hasEffect } from './effects';
import type { EffectList } from './effects';

/** Радиус клубка, px. */
const YARN_RADIUS = 8;

/** Рисует весь кадр партии. */
export function drawFrame(
  ctx: DrawCtx,
  state: GameState,
  time: number,
  effects: EffectList = [],
): void {
  drawRoom(ctx, state.wave.room, SCREEN.width, SCREEN.height);

  for (const item of state.items) {
    if (item.taken || item.appearsAt > state.time) continue;
    ctx.save();
    ctx.translate(item.x, item.y);
    drawItem(ctx, item.kind, item.room, time);
    ctx.restore();
  }

  drawTargetHints(ctx, state, time);
  drawBallMarkers(ctx, state);

  // Враги, дошедшие до кота, рисуются поверх кота: иначе напавший враг
  // прячется за картинкой кота и его не видно.
  const attackers: EnemyState[] = [];
  for (const enemy of state.enemies) {
    if (Math.hypot(enemy.x - state.cat.x, enemy.y - state.cat.y) <= SCREEN.biteRadius) {
      attackers.push(enemy);
      continue;
    }
    drawEnemyAt(ctx, enemy, state, time);
  }

  for (const projectile of state.projectiles) {
    drawYarn(ctx, projectile.x, projectile.y, time);
  }

  drawCatAt(ctx, state, time, effects);

  for (const enemy of attackers) drawEnemyAt(ctx, enemy, state, time);

  drawEffects(ctx, state, time, effects);
}

/** Рисует врага в его точке, повёрнутого по направлению ползания. */
function drawEnemyAt(
  ctx: DrawCtx,
  enemy: EnemyState,
  state: GameState,
  time: number,
): void {
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  ctx.rotate(Math.atan2(enemy.dirY, enemy.dirX));
  drawEnemy(ctx, enemy.kind, time, { stunned: state.time < enemy.stunUntil });
  ctx.restore();
}

/**
 * Прицел на врагах, в которых можно попасть клубком.
 *
 * Показывает игроку, куда бросать: клубок летит во врага на расстоянии от
 * 220 до 420 px от центра комнаты. Пока клубок готов, такие враги обведены.
 */
function drawBallMarkers(ctx: DrawCtx, state: GameState): void {
  if (!hasAbility(state, 'ball') || state.cat.ballCooldown > 0) return;

  const max = effectiveBallRange(state);
  for (const enemy of state.enemies) {
    const distance = Math.hypot(enemy.x - SCREEN.catX, enemy.y - SCREEN.catY);
    if (distance < ABILITIES.ball.minRange || distance > max) continue;

    const radius = ENEMIES[enemy.kind].radius + 10;
    for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const from = radius + 3;
      const to = radius + 9;
      strokeMark(ctx, enemy.x + dx * from, enemy.y + dy * from, enemy.x + dx * to, enemy.y + dy * to);
    }
  }
}

/** Штрих прицела: тёмный под светлым, чтобы было видно на любом фоне. */
function strokeMark(
  ctx: DrawCtx,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): void {
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(36, 31, 28, 0.55)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.effects.buff;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** Поза кота по состоянию партии и эффектам. */
export function catPose(state: GameState, effects: EffectList, now: number): CatPose {
  if (state.phase === 'lost') return 'sad';
  if (hasEffect(effects, now, 'hurt')) return 'hurt';
  if (hasEffect(effects, now, 'yell')) return 'yell';
  if (hasEffect(effects, now, 'laser')) return 'laser';
  if (state.cat.lungePhase === 'bite') return 'bite';
  if (state.cat.lungePhase === 'toTarget') return 'pounce';
  return 'sit';
}

/** Рисует кота в его точке, повёрнутого туда, куда он смотрит. */
function drawCatAt(ctx: DrawCtx, state: GameState, time: number, effects: EffectList): void {
  const cat = state.cat;
  const angle = catAngle(state);

  ctx.save();
  ctx.translate(cat.x, cat.y);
  if (angle !== 0) ctx.rotate(angle);
  drawCat(ctx, cat.age, catPose(state, effects, state.time), time);
  ctx.restore();
}

/** Куда смотрит кот: на цель броска или вправо. */
function catAngle(state: GameState): number {
  if (state.cat.currentTarget === null) return 0;
  const target = state.enemies.find((enemy) => enemy.id === state.cat.currentTarget);
  if (!target) return 0;
  return Math.atan2(target.y - state.cat.y, target.x - state.cat.x);
}

/**
 * Подсказка первой волны: пульсирующее кольцо вокруг каждого врага.
 *
 * Игрок должен понять, что врагов можно нажимать. Кольцо показывает это явно
 * и исчезает после первой съеденной мыши — дальше подсказка не нужна.
 */
function drawTargetHints(ctx: DrawCtx, state: GameState, time: number): void {
  if (state.stats.kills > 0 || state.wave.number !== 1) return;

  const pulse = 0.5 + 0.5 * Math.sin(time * 4);
  for (const enemy of state.enemies) {
    const radius = ENEMIES[enemy.kind].radius + 9 + pulse * 4;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(36, 31, 28, 0.45)';
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, radius + 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Рисует летящий клубок. */
function drawYarn(ctx: DrawCtx, x: number, y: number, time: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 6);
  ctx.fillStyle = PALETTE.cat.belly;
  ctx.beginPath();
  ctx.arc(0, 0, YARN_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cat.fur;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = PALETTE.cat.stripe;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, YARN_RADIUS * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-YARN_RADIUS, 0);
  ctx.lineTo(YARN_RADIUS, 0);
  ctx.stroke();
  ctx.restore();
}

/** Рисует эффекты поверх картинки. */
function drawEffects(ctx: DrawCtx, state: GameState, time: number, effects: EffectList): void {
  for (const effect of effects) {
    if (effect.until <= time) continue;

    if (effect.kind === 'bite') {
      const alpha = (effect.until - time) / 0.25;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.fillStyle = PALETTE.effects.bite;
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (effect.kind === 'miss') {
      const left = effect.until - time;
      ctx.strokeStyle = PALETTE.effects.miss;
      ctx.lineWidth = 2;
      ctx.globalAlpha = Math.min(1, left / 0.4);
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, 8 + (0.4 - left) * 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (effect.kind === 'poison') {
      ctx.fillStyle = PALETTE.effects.poison;
      ctx.globalAlpha = 0.16;
      ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
      ctx.globalAlpha = 1;
    }

    if (effect.kind === 'age' || effect.kind === 'room') {
      const left = effect.until - time;
      ctx.globalAlpha = Math.min(1, left);
      ctx.fillStyle = PALETTE.hud.text;
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(effect.text ?? '', SCREEN.width / 2, 220);
      ctx.globalAlpha = 1;
    }

    if (effect.kind === 'laser') {
      ctx.strokeStyle = PALETTE.enemies.gold;
      ctx.lineWidth = 3;
      ctx.globalAlpha = Math.min(1, effect.until - time);
      ctx.beginPath();
      ctx.moveTo(state.cat.x, state.cat.y);
      ctx.lineTo(effect.x, effect.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Урон коту: красное кольцо вокруг кота. Раньше урон был виден только по
    // шкале здоровья — напавший враг прятался за котом, и непонятно было,
    // кто кусает.
    if (effect.kind === 'hurt') {
      const left = effect.until - time;
      ctx.strokeStyle = PALETTE.effects.bite;
      ctx.lineWidth = 3;
      ctx.globalAlpha = Math.min(1, left / 0.4);
      ctx.beginPath();
      ctx.arc(state.cat.x, state.cat.y, 34 + (0.4 - left) * 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}
