/**
 * Справка о новом враге: карточка перед его первым появлением.
 *
 * Игрок должен знать, чего ждать от врага: чем он грозит и какой бафф даёт.
 * Карточка появляется в начале волны и остаётся видимой в первые секунды боя.
 *
 * Подложка карточки — пиксельная панель из `src/art/ui.ts`: светлая, с тёмной
 * рамкой в один пиксель сетки. Текст на панели тёмный, портрет врага —
 * прежний, из `src/render/enemies.ts`.
 */
import type { DrawCtx } from '../render/draw';
import { drawSprite } from '../render/pixels';
import { panelSprite } from '../art/ui';
import { drawEnemy } from '../render/enemies';
import type { EnemyKind } from '../config/enemies';
import { ENEMIES } from '../config/enemies';
import { PALETTE } from '../config/palette';

/** Сколько показывается карточка, с. */
export const HELP_TIME = 3.2;

/** Что показать в карточке. */
export interface HelpCard {
  /** Вид врага. */
  kind: EnemyKind;
  /** Название врага. */
  name: string;
  /** Чем грозит и что даёт. */
  threat: string;
}

/** Карточка для вида врага. */
export function helpCard(kind: EnemyKind): HelpCard {
  const def = ENEMIES[kind];
  return { kind, name: def.name, threat: def.threat };
}

/** Прямоугольник карточки на поле. */
export const CARD = { x: 20, y: 176, w: 500, h: 132 };

/** Точка закрыта карточкой справки. */
export function helpCardCovers(x: number, y: number): boolean {
  return x >= CARD.x && x <= CARD.x + CARD.w && y >= CARD.y && y <= CARD.y + CARD.h;
}

/**
 * Рисует карточку: рамка, портрет врага, название и справку.
 *
 * `alpha` — прозрачность карточки: она плавно гаснет в конце показа.
 */
export function drawHelpCard(ctx: DrawCtx, card: HelpCard, alpha: number, time: number): void {
  ctx.save();
  ctx.globalAlpha = alpha;

  // Подложка: карточка читается поверх любого пола комнаты.
  drawSprite(ctx, panelSprite(CARD.w, CARD.h), CARD.x / 2, CARD.y / 2);

  // Портрет врага слева.
  ctx.save();
  ctx.translate(CARD.x + 74, CARD.y + CARD.h / 2);
  ctx.scale(1.5, 1.5);
  drawEnemy(ctx, card.kind, time, { stunned: false });
  ctx.restore();

  // Название и справка справа.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.hud.text;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(card.name, CARD.x + 140, CARD.y + 34);

  ctx.font = '16px system-ui, sans-serif';
  const lines = wrapText(ctx, card.threat, CARD.w - 160);
  lines.slice(0, 3).forEach((line, index) => {
    ctx.fillText(line, CARD.x + 140, CARD.y + 68 + index * 24);
  });

  ctx.restore();
}

/** Разбивает текст на строки по ширине. */
function wrapText(ctx: DrawCtx, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}
