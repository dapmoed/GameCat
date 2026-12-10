/**
 * Отрисовка игрового кадра: комната, предметы, враги, кот, снаряды, эффекты.
 *
 * Модуль чистый: рисует переданное состояние и ничего не знает о DOM. Ядро при
 * этом не меняется — отрисовка только читает состояние партии.
 *
 * Вся картинка — пиксельные спрайты из `src/art/`. Спрайты лежат на сетке
 * 270×480 и выводятся в логическое поле 540×960 ровно в два раза больше, поэтому
 * на экране нет ни сглаживания, ни полупрозрачных краёв.
 */
import type { DrawCtx } from '../render/draw';
import { drawRoom, drawFurnitureBand } from '../render/rooms';
import { drawEnemy } from '../render/enemies';
import type { EnemyDir } from '../render/enemies';
import { drawFind } from '../render/items';
import { drawCat } from '../render/cat';
import type { CatPose } from '../render/cat';
import { drawSprite, drawSpriteAnchored } from '../render/pixels';
import type { GameState } from '../core/state';
import type { EnemyState } from '../core/state';
import { HUD, SCREEN } from '../config/screen';
import { EFFECTS } from '../config/effects';
import { ENEMIES } from '../config/enemies';
import { ABILITIES } from '../config/abilities';
import { hasAbility } from '../core/abilities';
import { behindEdge } from '../core/placement';
import { effectiveBallRange } from '../core/upgrades';
import { PALETTE } from '../config/palette';
import { hasEffect } from './effects';
import type { Effect, EffectList } from './effects';
import {
  ballMarkSprite,
  biteSprite,
  hurtRingSprite,
  laserBurstSprite,
  missSprite,
  poisonVeilSprite,
  targetMarkSprite,
  yellRingSprite,
} from '../art/effects';
import { EXTRAS } from '../redesign/manifest';
import { getTexture } from '../redesign/textures';
import { drawTexture } from '../redesign/draw';

/** Ширина луча лазера, логические пиксели. */
const BEAM = 2;

/** Рисует весь кадр партии. */
export function drawFrame(
  ctx: DrawCtx,
  state: GameState,
  time: number,
  effects: EffectList = [],
  highlightedItem: number | null = null,
): void {
  drawRoom(ctx, state.wave.room, SCREEN.width, SCREEN.height);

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
    drawYarn(ctx, projectile.x, projectile.y);
  }

  // Мебель по периметру лежит отдельным слоем поверх врагов: враг, который
  // выходит из-под шкафа, остаётся за ней. Кот и клубок рисуются поверх
  // мебели: их всегда видно.
  drawFurnitureBand(ctx, state.wave.room, SCREEN.width, SCREEN.height);
  state.items.forEach((item, index) => {
    drawFind(ctx, item.kind, item.room, index, item.x, item.y, item.id === highlightedItem);
  });

  drawCatAt(ctx, state, time, effects);

  for (const enemy of attackers) drawEnemyAt(ctx, enemy, state, time);

  drawEffects(ctx, state, time, effects);
}

/** Направление врага: четыре нарисованных направления, без поворота. */
function enemyDir(enemy: EnemyState): EnemyDir {
  if (Math.abs(enemy.dirX) >= Math.abs(enemy.dirY)) {
    return enemy.dirX >= 0 ? 'right' : 'left';
  }
  return enemy.dirY >= 0 ? 'down' : 'up';
}

/** Рисует врага в его точке, направленным по ползущему. */
function drawEnemyAt(
  ctx: DrawCtx,
  enemy: EnemyState,
  state: GameState,
  time: number,
): void {
  const stunned = state.time < enemy.stunUntil;
  // Враг, который вылезает из-под мебели, прячется за слоем мебели: слой
  // рисуется поверх врагов. Обрезать врага тут не нужно — от этого он только
  // выглядел бы разрезанным пополам.
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  drawEnemy(ctx, enemy.kind, time, { stunned, dir: enemyDir(enemy) });
  ctx.restore();

  if (stunned) {
    const stars = getTexture(EXTRAS.stunStars);
    if (stars) {
      drawTexture(
        ctx,
        stars,
        enemy.x,
        enemy.y - ENEMIES[enemy.kind].radius - 10,
      );
    }
  }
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
  const mark = ballMarkSprite();
  for (const enemy of state.enemies) {
    const distance = Math.hypot(enemy.x - SCREEN.catX, enemy.y - SCREEN.catY);
    if (distance < ABILITIES.ball.minRange || distance > max) continue;
    drawSpriteCentered(ctx, mark, enemy.x, enemy.y);
  }
}

/** Рисует спрайт по центру. */
function drawSpriteCentered(ctx: DrawCtx, sprite: ReturnType<typeof biteSprite>, cx: number, cy: number): void {
  drawSpriteAnchored(ctx, sprite, { x: sprite.width / 2, y: sprite.height / 2 }, cx, cy);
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

/** Рисует кота в его точке: зеркалится, если смотрит влево. */
function drawCatAt(ctx: DrawCtx, state: GameState, time: number, effects: EffectList): void {
  const cat = state.cat;
  const flip = catLooksLeft(state);

  ctx.save();
  ctx.translate(cat.x, cat.y);
  drawCat(ctx, cat.age, catPose(state, effects, state.time), time, { flip });
  ctx.restore();
}

/** Смотрит ли кот влево: на цель броска или на цель прыжка. */
function catLooksLeft(state: GameState): boolean {
  const target = state.cat.currentTarget;
  if (target === null) return false;
  const enemy = state.enemies.find((one) => one.id === target);
  if (!enemy) return false;
  return enemy.x < state.cat.x;
}

/**
 * Подсказка первой волны: метка вокруг каждого врага.
 *
 * Игрок должен понять, что врагов можно нажимать. Метка показывает это явно
 * и исчезает после первой съеденной мыши — дальше подсказка не нужна.
 */
function drawTargetHints(ctx: DrawCtx, state: GameState, time: number): void {
  if (state.stats.kills > 0 || state.wave.number !== 1) return;

  const pulse = 0.55 + 0.45 * Math.sin(time * 4);
  const mark = targetMarkSprite();
  const base = ctx.globalAlpha;
  for (const enemy of state.enemies) {
    // Враг, который ещё не выбрался из-под мебели, метки не получает: под
    // мебелью её всё равно не видно.
    if (enemy.edge && behindEdge(enemy.edge.axis === 'x' ? enemy.y : enemy.x, enemy.edge)) {
      continue;
    }
    ctx.globalAlpha = base * pulse;
    drawSpriteCentered(ctx, mark, enemy.x, enemy.y);
  }
  ctx.globalAlpha = base;
}

/** Рисует летящий клубок. */
function drawYarn(ctx: DrawCtx, x: number, y: number): void {
  const yarn = getTexture(EXTRAS.yarn);
  if (!yarn) return;
  drawTexture(ctx, yarn, x, y);
}

/** Рисует луч лазера: ступенчатая линия по пиксельной сетке. */
function drawBeam(ctx: DrawCtx, x1: number, y1: number, x2: number, y2: number): void {
  const base = ctx.globalAlpha;
  const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / BEAM));
  ctx.fillStyle = PALETTE.enemies.gold;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.round(x1 + (x2 - x1) * t);
    const y = Math.round(y1 + (y2 - y1) * t);
    ctx.fillRect(x, y, BEAM, BEAM);
  }
  ctx.globalAlpha = base;
}

/** Подпись остаётся внутри поля, даже если вещь стоит у боковой стены. */
function drawPickup(ctx: DrawCtx, effect: Effect, remaining: number): void {
  const text = effect.text ?? '';
  ctx.save();
  ctx.globalAlpha = Math.min(1, remaining / 0.3);
  if (effect.kind === 'itemBuff' && remaining > EFFECTS.itemBuff - 0.25) {
    const sparkle = getTexture(EXTRAS.glint);
    if (sparkle) drawTexture(ctx, sparkle, effect.x, effect.y);
  }
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const halfWidth = Math.ceil(ctx.measureText(text).width / 2) + 10;
  const x = Math.max(halfWidth + 6, Math.min(SCREEN.width - halfWidth - 6, effect.x));
  const y = effect.y - 36 > HUD.hint.y + HUD.hint.h + 16 ? effect.y - 36 : effect.y + 36;
  ctx.fillStyle = PALETTE.hud.text;
  ctx.fillRect(x - halfWidth, y - 16, halfWidth * 2, 32);
  ctx.fillStyle = effect.kind === 'itemBuff' ? PALETTE.effects.buff : PALETTE.hud.panel;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Рисует эффекты поверх картинки. */
function drawEffects(ctx: DrawCtx, state: GameState, time: number, effects: EffectList): void {
  for (const effect of effects) {
    if (effect.until <= time) continue;

    if (effect.kind === 'pickup' || effect.kind === 'itemBuff') {
      drawPickup(ctx, effect, effect.until - time);
    }

    if (effect.kind === 'bite') {
      const alpha = (effect.until - time) / 0.25;
      ctx.globalAlpha = Math.min(1, alpha);
      drawSpriteCentered(ctx, biteSprite(), effect.x, effect.y);
      ctx.globalAlpha = 1;
    }

    if (effect.kind === 'miss') {
      const left = effect.until - time;
      ctx.globalAlpha = Math.min(1, left / 0.4);
      drawSpriteCentered(ctx, missSprite(), effect.x, effect.y);
      ctx.globalAlpha = 1;
    }

    if (effect.kind === 'poison') {
      drawSprite(ctx, poisonVeilSprite(), 0, 0);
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

    if (effect.kind === 'yell') {
      ctx.globalAlpha = Math.min(1, (effect.until - time) / 0.6);
      drawSpriteCentered(ctx, yellRingSprite(), state.cat.x, state.cat.y);
      ctx.globalAlpha = 1;
    }

    if (effect.kind === 'laser') {
      ctx.globalAlpha = Math.min(1, effect.until - time);
      drawBeam(ctx, state.cat.x, state.cat.y, effect.x, effect.y);
      drawSpriteCentered(ctx, laserBurstSprite(), effect.x, effect.y);
      ctx.globalAlpha = 1;
    }

    // Урон коту: красное кольцо вокруг кота. Раньше урон был виден только по
    // шкале здоровья — напавший враг прятался за котом, и непонятно было,
    // кто кусает.
    if (effect.kind === 'hurt') {
      const left = effect.until - time;
      ctx.globalAlpha = Math.min(1, left / 0.4);
      drawSpriteCentered(ctx, hurtRingSprite(), state.cat.x, state.cat.y);
      ctx.globalAlpha = 1;
    }
  }
}
