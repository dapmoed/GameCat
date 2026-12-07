/**
 * Шкалы и игровое поле: здоровье, сытость, опыт, номер волны, кнопка крика.
 *
 * Модуль состоит из чистой модели (`hudModel`) и отрисовки (`drawHud`). Модель
 * считает, что показать, отрисовка рисует — так состояние шкал можно проверять
 * тестами без браузера.
 */
import type { DrawCtx } from '../render/draw';
import type { GameState } from '../core/state';
import type { CatAge } from '../config/cat';
import { CAT, STAGE_ORDER } from '../config/cat';
import { HUD } from '../config/screen';
import { PALETTE } from '../config/palette';
import { ROOM_NAMES } from '../config/rooms';
import { waveRoomName } from '../core/waves';
import { canUseAbility, hasAbility } from '../core/abilities';
import { effectiveYellCooldown } from '../core/upgrades';

/** Что показывают шкалы. */
export interface HudModel {
  /** Доля здоровья, 0..1. */
  health: number;
  /** Здоровье числами. */
  healthText: string;
  /** Доля сытости, 0..1. */
  hunger: number;
  /** Сытость числами. */
  hungerText: string;
  /** Доля опыта до следующего возраста, 0..1. */
  xp: number;
  /** Подпись возраста. */
  xpText: string;
  /** Номер волны. */
  wave: number;
  /** Название комнаты. */
  room: string;
  /** Возраст кота. */
  age: CatAge;
  /** Готов ли крик. */
  yellReady: boolean;
  /** Крик ещё не открыт по возрасту. */
  yellLocked: boolean;
  /** Остаток перезарядки крика, 0..1. */
  yellCooldown: number;
  /** Доступен ли клубок. */
  canBall: boolean;
  /** Клубок ещё не открыт по возрасту. */
  ballLocked: boolean;
  /** Через сколько секунд клубок снова можно кинуть. */
  ballCooldown: number;
  /** Доступен ли лазер. */
  canLaser: boolean;
  /** Сколько врагов убито в волне. */
  waveKilled: number;
  /** Сколько врагов запланировано в волне. */
  waveTotal: number;
  /** Подсказка игроку, если она нужна. */
  hint: string;
}

/** Названия возрастов по-русски. */
const AGE_NAMES: Record<CatAge, string> = {
  kitten: 'Котёнок',
  teen: 'Подросток',
  adult: 'Взрослый',
  senior: 'Пожилой',
};

/** Считает модель шкал по состоянию партии. */
export function hudModel(state: GameState): HudModel {
  const cat = state.cat;
  const health = cat.maxHealth > 0 ? cat.health / cat.maxHealth : 0;
  const hunger = cat.maxHunger > 0 ? cat.hunger / cat.maxHunger : 0;

  return {
    health: clamp01(health),
    healthText: `${Math.max(0, Math.round(cat.health))}`,
    hunger: clamp01(hunger),
    hungerText: `${Math.max(0, Math.round(cat.hunger))}`,
    xp: xpProgress(state),
    xpText: AGE_NAMES[cat.age],
    wave: state.wave.number,
    room: waveRoomName(state.wave.number) || ROOM_NAMES[state.wave.room],
    age: cat.age,
    yellReady: canUseAbility(state, 'yell'),
    yellLocked: !hasAbility(state, 'yell'),
    yellCooldown: yellCooldownRatio(state),
    canBall: canUseAbility(state, 'ball'),
    ballLocked: !hasAbility(state, 'ball'),
    ballCooldown: Math.max(0, state.cat.ballCooldown),
    canLaser: canUseAbility(state, 'laser'),
    waveKilled: state.wave.killed,
    waveTotal: state.wave.total,
    hint: state.stats.kills === 0 && state.wave.number === 1 ? 'Нажимай на врагов' : '',
  };
}

/** Доля опыта до следующего возраста, 0..1. */
function xpProgress(state: GameState): number {
  const ageIndex = STAGE_ORDER.indexOf(state.cat.age);
  const next = STAGE_ORDER[ageIndex + 1];
  if (!next) return 1;

  const from = thresholdFor(state.cat.age);
  const to = thresholdFor(next);
  if (to <= from) return 1;
  return clamp01((state.cat.xp - from) / (to - from));
}

/** Порог опыта для возраста; у котёнка его нет. */
function thresholdFor(age: CatAge): number {
  if (age === 'teen') return CAT.xpThresholds.teen;
  if (age === 'adult') return CAT.xpThresholds.adult;
  if (age === 'senior') return CAT.xpThresholds.senior;
  return 0;
}

/** Остаток перезарядки крика, 0..1. */
function yellCooldownRatio(state: GameState): number {
  const total = effectiveYellCooldown(state);
  if (total <= 0) return 0;
  return clamp01(state.cat.yellCooldown / total);
}

/** Рисует шкалы и кнопки. */
export function drawHud(ctx: DrawCtx, model: HudModel): void {
  drawBar(ctx, HUD.health, model.health, PALETTE.hud.health, model.healthText);
  drawBar(ctx, HUD.hunger, model.hunger, PALETTE.hud.hunger, model.hungerText);
  drawBar(ctx, HUD.xp, model.xp, PALETTE.hud.xp, '');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hud.text;
  ctx.fillText(`Волна ${model.wave}`, HUD.wave.x + HUD.wave.w / 2, HUD.wave.y + HUD.wave.h / 2);

  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hud.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${model.room} · ${model.xpText}`, HUD.health.x, HUD.xp.y + HUD.xp.h + 13);

  if (model.hint) {
    ctx.fillStyle = PALETTE.hud.panel;
    ctx.beginPath();
    ctx.roundRect(HUD.health.x, HUD.hint.y, HUD.health.w, HUD.hint.h, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.hud.text;
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(model.hint, HUD.health.x + HUD.health.w / 2, HUD.hint.y + HUD.hint.h / 2 + 1);
  }

  drawButton(ctx, HUD.pause, 'Пауза', false);
  // Кнопка крика появляется, когда кот уже может кричать.
  if (!model.yellLocked) drawButton(ctx, HUD.yell, 'Мяу!', !model.yellReady);
  // Панель клубка — только когда бросок открыт.
  if (!model.ballLocked) drawBallPanel(ctx, model);
  drawWaveCounter(ctx, model);
}

/**
 * Счёт волны: сколько врагов запланировано и сколько уже убито.
 */
function drawWaveCounter(ctx: DrawCtx, model: HudModel): void {
  const rect = HUD.counter;
  ctx.fillStyle = PALETTE.hud.panel;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = PALETTE.hud.text;
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Убито ${model.waveKilled} из ${model.waveTotal}`, rect.x + 10, rect.y + rect.h / 2 + 1);

  // Полоска доли волны, пройденной.
  const barX = rect.x + 140;
  const barW = rect.w - 150;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(barX, rect.y + 8, barW, 8);
  const ratio = model.waveTotal > 0 ? Math.min(1, model.waveKilled / model.waveTotal) : 0;
  ctx.fillStyle = PALETTE.hud.health;
  ctx.fillRect(barX, rect.y + 8, barW * ratio, 8);
}

/**
 * Панель клубка: видно, открыт ли бросок, готов ли он и когда снова можно кинуть.
 */
function drawBallPanel(ctx: DrawCtx, model: HudModel): void {
  const rect = HUD.ball;
  const ready = model.canBall;

  ctx.fillStyle = PALETTE.hud.panel;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 8);
  ctx.fill();
  ctx.strokeStyle = ready ? PALETTE.effects.buff : 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = ready ? 2 : 1;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.hud.text;
  ctx.font = 'bold 16px system-ui, sans-serif';

  let title: string;
  let caption: string;
  if (ready) {
    title = 'Клубок готов';
    caption = 'нажми на далёкого врага';
  } else {
    title = `Клубок: ${Math.ceil(model.ballCooldown)} с`;
    caption = 'перезарядка';
  }

  ctx.fillText(title, rect.x + rect.w / 2, rect.y + 13);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hud.text;
  ctx.fillText(caption, rect.x + rect.w / 2, rect.y + 30);
}

/** Рисует полоску с числом. */
function drawBar(
  ctx: DrawCtx,
  rect: { x: number; y: number; w: number; h: number },
  ratio: number,
  color: string,
  label: string,
): void {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.fillStyle = color;
  ctx.fillRect(rect.x, rect.y, rect.w * ratio, rect.h);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);

  if (label) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rect.x + 6, rect.y + rect.h / 2 + 1);
  }
}

/** Рисует кнопку. */
function drawButton(
  ctx: DrawCtx,
  rect: { x: number; y: number; w: number; h: number },
  label: string,
  disabled: boolean,
): void {
  ctx.globalAlpha = disabled ? 0.45 : 1;
  ctx.fillStyle = PALETTE.hud.panel;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = PALETTE.hud.text;
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.globalAlpha = 1;
}

/** Доля в пределах 0..1. */
function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}
