/** Общее правило приоритета видимой цели для игрока и бота. */
import type { GameState } from './state';
import { tapItem } from './items';
import { ENEMIES } from '../config/enemies';
import { FURNITURE } from '../config/rooms';
import { SCREEN } from '../config/screen';

export type FieldTarget = { type: 'item'; itemId: number } | { type: 'enemy'; enemyId: number };
export function targetAt(state: GameState, x: number, y: number): FieldTarget | null {
  const item = tapItem(state, x, y);
  const behindFurniture = item && FURNITURE[state.wave.room].some((rect) =>
    x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h,
  );
  for (const enemy of state.enemies) {
    if (behindFurniture && Math.hypot(enemy.x - state.cat.x, enemy.y - state.cat.y) > SCREEN.biteRadius) continue;
    if (Math.hypot(enemy.x - x, enemy.y - y) <= ENEMIES[enemy.kind].radius + 12) {
      return { type: 'enemy', enemyId: enemy.id };
    }
  }
  return item ? { type: 'item', itemId: item.id } : null;
}
