/**
 * Прозрачность вызывающего кода: все входы спрайтов ведут себя одинаково.
 *
 * Правило одно для всех: на входе запоминается `globalAlpha` вызывающего кода,
 * любая альфа модуля — это она, умноженная на множитель модуля, на выходе
 * `globalAlpha` снова равен значению вызывающего кода.
 */
import { describe, it, expect } from 'vitest';
import { drawCat } from '../../src/render/cat';
import { drawEnemy } from '../../src/render/enemies';
import { drawItem } from '../../src/render/items';
import { drawRoom, drawDecoy, DECOY_VARIANTS } from '../../src/render/rooms';
import { CAT_POSES } from '../../src/render/cat';
import { ENEMY_KINDS } from '../../src/config/enemies';
import { ITEMS } from '../../src/config/items';
import { ROOM_IDS } from '../../src/config/rooms';
import { SCREEN } from '../../src/config/screen';
import { createRecorder } from '../helpers/recorder';

/** Прозрачность вызывающего кода в проверках. */
const CALLER_ALPHA = 0.5;

/**
 * Проверяет договор: при альфе вызывающего кода модуль не рисует ярче и
 * возвращает альфу вызывающего кода назад.
 */
function expectContract(r: ReturnType<typeof createRecorder>, name: string): void {
  expect(r.maxAlpha(), `${name}: альфа выше альфы вызывающего кода`).toBeLessThanOrEqual(
    CALLER_ALPHA,
  );
  expect(r.ctx.globalAlpha, `${name}: альфа вызывающего кода не восстановлена`).toBe(
    CALLER_ALPHA,
  );
}

describe('прозрачность вызывающего кода', () => {
  it('кот: полупрозрачный кот остаётся полупрозрачным', () => {
    for (const age of ['kitten', 'teen', 'adult', 'senior'] as const) {
      for (const pose of CAT_POSES) {
        const r = createRecorder();
        r.ctx.globalAlpha = CALLER_ALPHA;
        drawCat(r.ctx, age, pose, 3.1);
        expectContract(r, `кот ${age}/${pose}`);
      }
    }
  });

  it('враг: полупрозрачный враг остаётся полупрозрачным', () => {
    for (const kind of ENEMY_KINDS) {
      for (const stunned of [false, true]) {
        const r = createRecorder();
        r.ctx.globalAlpha = CALLER_ALPHA;
        drawEnemy(r.ctx, kind, 3.1, { stunned });
        expectContract(r, `враг ${kind}${stunned ? ' оглушён' : ''}`);
      }
    }
  });

  it('предмет: полупрозрачный предмет остаётся полупрозрачным', () => {
    for (const item of ITEMS) {
      for (const room of item.rooms) {
        for (const t of [0, SCREEN.itemGlintEvery + 0.1]) {
          const r = createRecorder();
          r.ctx.globalAlpha = CALLER_ALPHA;
          drawItem(r.ctx, item.kind, room, t);
          expectContract(r, `предмет ${item.kind}/${room}`);
        }
      }
    }
  });

  it('комната: полупрозрачная комната остаётся полупрозрачной', () => {
    for (const room of ROOM_IDS) {
      const r = createRecorder();
      r.ctx.globalAlpha = CALLER_ALPHA;
      drawRoom(r.ctx, room, SCREEN.width, SCREEN.height);
      expectContract(r, `комната ${room}`);
    }
  });

  it('обманка: полупрозрачная обманка остаётся полупрозрачной', () => {
    for (const room of ROOM_IDS) {
      for (let variant = 0; variant < DECOY_VARIANTS[room]; variant++) {
        const r = createRecorder();
        r.ctx.globalAlpha = CALLER_ALPHA;
        drawDecoy(r.ctx, room, variant);
        expectContract(r, `обманка ${room}/${variant}`);
      }
    }
  });

  it('при обычной альфе спрайты рисуются как обычно', () => {
    for (const room of ROOM_IDS) {
      const r = createRecorder();
      drawRoom(r.ctx, room, SCREEN.width, SCREEN.height);
      expect(r.maxAlpha()).toBeLessThanOrEqual(1);
      expect(r.ctx.globalAlpha).toBe(1);
    }
    const item = createRecorder();
    drawItem(item.ctx, 'fish', 'kitchen', 0);
    expect(item.maxAlpha()).toBeLessThanOrEqual(1);
    expect(item.ctx.globalAlpha).toBe(1);
  });
});
