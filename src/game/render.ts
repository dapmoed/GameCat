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
import { SCREEN } from '../config/screen';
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

  for (const enemy of state.enemies) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(Math.atan2(enemy.dirY, enemy.dirX));
    drawEnemy(ctx, enemy.kind, time, { stunned: state.time < enemy.stunUntil });
    ctx.restore();
  }

  for (const projectile of state.projectiles) {
    drawYarn(ctx, projectile.x, projectile.y, time);
  }

  drawCatAt(ctx, state, time, effects);
  drawEffects(ctx, state, time, effects);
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
  }
}
