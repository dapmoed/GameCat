/**
 * Игровые эффекты: укус, промах, яд, смена возраста и комнаты.
 *
 * Эффекты живут в игровом слое, а не в ядре: ядро считает правила, а эффекты
 * только показывают, что произошло. Каждый эффект имеет свой срок — исчезает,
 * когда время вышло.
 */
import type { EffectKind } from '../config/effects';
import type { ItemDef, ItemReward } from '../config/items';
import { EFFECTS } from '../config/effects';

/** Один эффект. */
export interface Effect {
  /** Вид эффекта. */
  kind: EffectKind;
  /** Игровое время, когда эффект заканчивается. */
  until: number;
  /** Точка эффекта в логических пикселях. */
  x: number;
  y: number;
  /** Надпись, если эффект с текстом. */
  text?: string;
}

/** Список эффектов партии. */
export type EffectList = Effect[];

/** Добавляет эффект: повторный эффект того же вида продлевает старый. */
export function addEffect(
  effects: EffectList,
  kind: EffectKind,
  now: number,
  options: { x?: number; y?: number; text?: string } = {},
): void {
  const until = now + EFFECTS[kind];
  const separatePickup = kind === 'pickup' || kind === 'itemBuff';
  const existing = separatePickup ? undefined : effects.find((effect) => effect.kind === kind);
  if (existing) {
    existing.until = Math.max(existing.until, until);
    if (options.x !== undefined) existing.x = options.x;
    if (options.y !== undefined) existing.y = options.y;
    if (options.text !== undefined) existing.text = options.text;
    return;
  }
  effects.push({
    kind,
    until,
    x: options.x ?? 0,
    y: options.y ?? 0,
    text: options.text,
  });
}

/** Эффекты, которые ещё не истекли. */
export function activeEffects(effects: EffectList, now: number): Effect[] {
  return effects.filter((effect) => effect.until > now);
}

/** Есть ли сейчас эффект такого вида. */
export function hasEffect(effects: EffectList, now: number, kind: EffectKind): boolean {
  return effects.some((effect) => effect.kind === kind && effect.until > now);
}

/** Убирает истёкшие эффекты. */
export function pruneEffects(effects: EffectList, now: number): void {
  for (let i = effects.length - 1; i >= 0; i--) {
    if (effects[i].until <= now) effects.splice(i, 1);
  }
}

/** Сколько секунд осталось до конца эффекта. */
export function effectLeft(effect: Effect, now: number): number {
  return Math.max(0, effect.until - now);
}

/** Подпись раскрывает содержимое только после успешного подбора. */
export function pickupText(item: ItemDef<ItemReward>, hunger: number, health: number): string {
  if (item.buff) {
    const { kind, strength, duration } = item.buff;
    const label = {
      haste: `Разгон ×${strength}`,
      full: 'Сытость не падает',
      doubleXp: `Опыт ×${strength}`,
    }[kind];
    return `${item.name}: ${label} · ${duration} с`;
  }
  if (item.health > 0) {
    return health > 0 ? `${item.name}: +${health} к здоровью` : `${item.name}: здоровье полное`;
  }
  if (item.hunger > 0) return hunger > 0 ? `${item.name}: +${hunger} к сытости` : `${item.name}: кот сыт`;
  return item.name;
}
