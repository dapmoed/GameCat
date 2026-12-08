/**
 * Шкалы и игровое поле: здоровье, сытость, опыт, номер волны, кнопка крика.
 *
 * Модуль состоит из чистой модели (`hudModel`) и отрисовки (`drawHud`). Модель
 * считает, что показать, отрисовка рисует — так состояние шкал можно проверять
 * тестами без браузера.
 *
 * Вся рамка интерфейса — пиксельные спрайты из `src/art/ui.ts`: панели, кнопки,
 * рамки шкал и иконки способностей. Текст и числа остаются системным шрифтом:
 * в картинках их нет.
 *
 * Геометрия шкал и кнопок не менялась ни на пиксель: всё лежит в тех же
 * прямоугольниках из `src/config/screen.ts`, меняется только начинка.
 */
import type { DrawCtx } from '../render/draw';
import { drawSprite } from '../render/pixels';
import {
  panelSprite,
  buttonSprite,
  barFrameSprite,
  abilityIconSprite,
  BAR_FRAME_INSET,
} from '../art/ui';
import type { AbilityKind } from '../art/ui';
import type { GameState } from '../core/state';
import type { CatAge } from '../config/cat';
import { CAT, STAGE_ORDER } from '../config/cat';
import { HUD } from '../config/screen';
import { PALETTE } from '../config/palette';
import { ROOM_NAMES } from '../config/rooms';
import { waveRoomName } from '../core/waves';
import { canUseAbility, hasAbility } from '../core/abilities';
import { effectiveYellCooldown } from '../core/upgrades';
import { liveScore } from '../core/score';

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
  /** Лазер открыт по возрасту. */
  laserUnlocked: boolean;
  /** Сколько врагов убито в волне. */
  waveKilled: number;
  /** Сколько врагов запланировано в волне. */
  waveTotal: number;
  /** Счёт партии, набранный к текущему моменту. */
  score: number;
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
    laserUnlocked: hasAbility(state, 'laser'),
    waveKilled: state.wave.killed,
    waveTotal: state.wave.total,
    score: liveScore(state),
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

/**
 * Рисует шкалы и кнопки.
 *
 * Порядок не важен: панели лежат в своих прямоугольниках и не перекрываются.
 */
export function drawHud(ctx: DrawCtx, model: HudModel): void {
  drawBar(ctx, HUD.health, model.health, PALETTE.hud.health, model.healthText);
  drawBar(ctx, HUD.hunger, model.hunger, PALETTE.hud.hunger, model.hungerText);
  drawBar(ctx, HUD.xp, model.xp, PALETTE.hud.xp, '');

  drawWavePanel(ctx, model);
  drawRoomLine(ctx, model);
  drawScoreLine(ctx, model);

  if (model.hint) drawHintPanel(ctx, model);

  drawButton(ctx, HUD.pause, 'Пауза', false, undefined, 13);
  // Кнопка крика появляется, когда кот уже может кричать.
  if (!model.yellLocked) drawButton(ctx, HUD.yell, 'Мяу!', !model.yellReady, 'yell');
  // Панель клубка — только когда бросок открыт.
  if (!model.ballLocked) drawBallPanel(ctx, model);
  drawWaveCounter(ctx, model);
}

/**
 * Панель с номером волны.
 *
 * Панель появилась вместе с пиксельным интерфейсом: раньше номер волны стоял
 * прямо на полу комнаты, и тёмный текст на тёмном полу было не прочесть.
 */
function drawWavePanel(ctx: DrawCtx, model: HudModel): void {
  const rect = HUD.wave;
  drawSprite(ctx, panelSprite(rect.w, rect.h), rect.x / 2, rect.y / 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hud.text;
  ctx.fillText(`Волна ${model.wave}`, rect.x + rect.w / 2, rect.y + rect.h / 2);
}

/**
 * Строка «комната · возраст» под шкалами.
 *
 * Под строкой тёмная подложка: пол в новых комнатах светлый и пёстрый, и
 * светлый текст на нём не читался бы. Справа от подписи — иконка лазера,
 * когда кот уже умеет им смотреть.
 */
function drawRoomLine(ctx: DrawCtx, model: HudModel): void {
  const line = `${model.room} · ${model.xpText}`;
  const y = HUD.xp.y + HUD.xp.h + 13;

  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(line).width;

  // Подложка: тёмная плашка, на которой светлый текст виден на любом фоне.
  const base = ctx.globalAlpha;
  ctx.globalAlpha = base * 0.5;
  ctx.fillStyle = '#2a1f18';
  ctx.fillRect(HUD.health.x - 4, y - 11, width + 8, 22);
  ctx.globalAlpha = base;

  ctx.fillStyle = PALETTE.hud.panel;
  ctx.fillText(line, HUD.health.x, y);

  if (!model.laserUnlocked) return;

  // Иконка встаёт в промежуток между шкалой опыта и панелью счёта волны.
  const x = Math.round((HUD.health.x + width + 10) / 2) * 2;
  drawSprite(ctx, abilityIconSprite('laser'), x / 2, (HUD.xp.y + HUD.xp.h) / 2);
}

/**
 * Счёт партии в бою.
 *
 * Число стоит справа в том же ряду, где комната и возраст: слева подпись,
 * справа счёт. Отдельной панели для него нет, а ряд читается одним взглядом.
 *
 * Счёт показывается всё время боя: игрок видит, насколько хорошо идёт партия.
 * Бонусы за здоровье и сытость в него не входят — их начисляют в конце
 * партии, поэтому число только растёт и не уменьшается от урона.
 */
function drawScoreLine(ctx: DrawCtx, model: HudModel): void {
  const rect = HUD.score;
  const text = `Очки: ${model.score}`;

  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  const width = ctx.measureText(text).width;

  // Подложка: тёмная плашка, на которой светлый текст виден на любом фоне.
  // Плотнее, чем у подписи комнаты: счёт — главное число на экране.
  const base = ctx.globalAlpha;
  ctx.globalAlpha = base * 0.75;
  ctx.fillStyle = '#2a1f18';
  ctx.fillRect(rect.x + rect.w - width - 8, rect.y, width + 16, rect.h);
  ctx.globalAlpha = base;

  ctx.fillStyle = PALETTE.hud.panel;
  ctx.fillText(text, rect.x + rect.w, rect.y + rect.h / 2 + 1);
}

/** Панель с подсказкой игроку. */
function drawHintPanel(ctx: DrawCtx, model: HudModel): void {
  const rect = HUD.hint;
  drawSprite(ctx, panelSprite(rect.w, rect.h), rect.x / 2, rect.y / 2);

  ctx.fillStyle = PALETTE.hud.text;
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(model.hint, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
}

/**
 * Счёт волны: сколько врагов запланировано и сколько уже убито.
 */
function drawWaveCounter(ctx: DrawCtx, model: HudModel): void {
  const rect = HUD.counter;
  drawSprite(ctx, panelSprite(rect.w, rect.h), rect.x / 2, rect.y / 2);

  ctx.fillStyle = PALETTE.hud.text;
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Убито ${model.waveKilled} из ${model.waveTotal}`, rect.x + 10, rect.y + rect.h / 2 + 1);

  // Полоска доли волны, пройденной.
  const ratio = model.waveTotal > 0 ? Math.min(1, model.waveKilled / model.waveTotal) : 0;
  drawBar(ctx, { x: rect.x + 140, y: rect.y + 8, w: rect.w - 150, h: 8 }, ratio, PALETTE.hud.health, '');
}

/**
 * Панель клубка: видно, открыт ли бросок, готов ли он и когда снова можно кинуть.
 *
 * Иконка клубка стоит в левом верхнем углу панели, подписи — по центру.
 */
function drawBallPanel(ctx: DrawCtx, model: HudModel): void {
  const rect = HUD.ball;
  const ready = model.canBall;

  drawSprite(ctx, panelSprite(rect.w, rect.h), rect.x / 2, rect.y / 2);
  drawSprite(ctx, abilityIconSprite('ball'), (rect.x + 2) / 2, rect.y / 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.hud.text;

  let title: string;
  let caption: string;
  if (ready) {
    title = 'Клубок готов';
    caption = 'нажми на далёкого врага';
  } else {
    title = `Клубок: ${Math.ceil(model.ballCooldown)} с`;
    caption = 'перезарядка';
  }

  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(title, rect.x + rect.w / 2, rect.y + 13);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(caption, rect.x + rect.w / 2, rect.y + 34);
}

/**
 * Рисует полоску состояния: рамка спрайтом, цвет и доля — кодом внутри рамки.
 *
 * Доля считается в пикселях сетки и округляется: полоска не должна кончаться
 * половиной пикселя.
 */
function drawBar(
  ctx: DrawCtx,
  rect: { x: number; y: number; w: number; h: number },
  ratio: number,
  color: string,
  label: string,
): void {
  const frame = barFrameSprite(rect.w, rect.h);
  drawSprite(ctx, frame, rect.x / 2, rect.y / 2);

  const innerX = rect.x / 2 + BAR_FRAME_INSET;
  const innerY = rect.y / 2 + BAR_FRAME_INSET;
  const innerW = frame.width - BAR_FRAME_INSET * 2;
  const innerH = frame.height - BAR_FRAME_INSET * 2;

  // Дорожка полоски: тёмная, чтобы доля была видна на любом фоне.
  ctx.fillStyle = PALETTE.hud.text;
  ctx.fillRect(innerX * 2, innerY * 2, innerW * 2, innerH * 2);

  const filled = Math.round(innerW * Math.min(1, Math.max(0, ratio)));
  if (filled > 0) {
    ctx.fillStyle = color;
    ctx.fillRect(innerX * 2, innerY * 2, filled * 2, innerH * 2);
  }

  if (label) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rect.x + 6, rect.y + rect.h / 2 + 1);
  }
}

/**
 * Рисует кнопку: спрайт и подпись поверх него.
 *
 * Недоступная кнопка выглядит нажатой и бледнее: прозрачность вызывающего кода
 * сохраняется, а после подписи она возвращается.
 *
 * Размер шрифта подбирается под ширину кнопки: у кнопки паузы ширина всего
 * 54 px, и подпись обычным кеглем в неё не влезала — буква уезжала за край
 * экрана.
 *
 * @param icon способность, иконка которой стоит в углу кнопки
 * @param fontSize кегль подписи, px
 */
function drawButton(
  ctx: DrawCtx,
  rect: { x: number; y: number; w: number; h: number },
  label: string,
  disabled: boolean,
  icon?: AbilityKind,
  fontSize = 17,
): void {
  const base = ctx.globalAlpha;
  if (disabled) ctx.globalAlpha = base * 0.55;

  drawSprite(ctx, buttonSprite(label, disabled, rect.w, rect.h), rect.x / 2, rect.y / 2);
  if (icon) drawSprite(ctx, abilityIconSprite(icon), (rect.x + 6) / 2, (rect.y + 4) / 2);

  ctx.fillStyle = PALETTE.hud.text;
  ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.globalAlpha = base;
}

/** Доля в пределах 0..1. */
function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}
