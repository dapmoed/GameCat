/**
 * Сцена макета: кухня сверху в двух стилях.
 *
 * Одна и та же композиция, одни и те же позиции, один игровой момент — так
 * варианты можно сравнивать честно. Различаются только палитра и правила
 * контура.
 *
 * Позиции взяты из игровых координат, поэтому кадр совпадает с тем, что
 * игрок увидит в бою.
 */
import { PixelCanvas } from '../tools/canvas.mjs';
import { drawFloor, drawFurniture, drawDecor } from './room.mjs';
import { drawCatSprite, drawEnemySprite, drawItemSprite, drawGlint, drawDecoySprite, colorsOf, px } from './sprites.mjs';
import { fillRect, fillEllipse } from './draw-pixel.mjs';
import { roomAndHud } from './palettes.mjs';

/** Логический размер поля: 540×960. */
export const FIELD_W = 540;
export const FIELD_H = 960;

/** Точки сцены: кот, враги, предмет с обманкой. */
export const SCENE_POINTS = {
  cat: { x: 270, y: 470 },
  mouse: { x: 96, y: 300 },
  poisonMouse: { x: 452, y: 318 },
  boostMouse: { x: 112, y: 664 },
  cockroach: { x: 424, y: 646 },
  item: { x: 250, y: 772 },
  decoyA: { x: 222, y: 786 },
  decoyB: { x: 282, y: 758 },
};

/**
 * Собирает кадр сцены.
 *
 * @param {object} style стиль из STYLES
 * @param {number} S логических пикселей на пиксель сетки
 * @returns {PixelCanvas} холст сцены
 */
export function buildScene(style, S) {
  const canvas = new PixelCanvas(Math.ceil(FIELD_W / S), Math.ceil(FIELD_H / S));
  const pal = colorsOf(style);
  const { room: roomPal, hud } = roomAndHud(style);

  drawFloor(canvas, 'kitchen', FIELD_W, FIELD_H, S, roomPal);
  drawDecor(canvas, 'kitchen', S, roomPal);
  drawFurniture(canvas, 'kitchen', S, roomPal);

  const itemRoom = {
    itemLight: roomPal.itemLight,
    itemMid: roomPal.itemMid,
    itemDark: roomPal.itemDark,
  };

  // Спрятанный предмет и обманки рядом: предмет без контура, обманки — пятна.
  drawDecoySprite(canvas, px(SCENE_POINTS.decoyA.x, S), px(SCENE_POINTS.decoyA.y, S), 0, S, itemRoom);
  drawDecoySprite(canvas, px(SCENE_POINTS.decoyB.x, S), px(SCENE_POINTS.decoyB.y, S), 2, S, itemRoom);
  drawItemSprite(canvas, px(SCENE_POINTS.item.x, S), px(SCENE_POINTS.item.y, S), 'fish', S, itemRoom);
  drawGlint(canvas, px(SCENE_POINTS.item.x, S), px(SCENE_POINTS.item.y, S), S, pal.x);

  // Враги.
  drawEnemySprite(canvas, px(SCENE_POINTS.mouse.x, S), px(SCENE_POINTS.mouse.y, S), 'mouse', S, pal);
  drawEnemySprite(canvas, px(SCENE_POINTS.poisonMouse.x, S), px(SCENE_POINTS.poisonMouse.y, S), 'poisonMouse', S, pal);
  drawEnemySprite(canvas, px(SCENE_POINTS.boostMouse.x, S), px(SCENE_POINTS.boostMouse.y, S), 'boostMouse', S, pal);
  drawEnemySprite(canvas, px(SCENE_POINTS.cockroach.x, S), px(SCENE_POINTS.cockroach.y, S), 'cockroach', S, pal);

  // Кот.
  drawCatSprite(canvas, px(SCENE_POINTS.cat.x, S), px(SCENE_POINTS.cat.y, S), 'kitten', 'sit', S, pal);

  drawHud(canvas, hud, S);

  return canvas;
}

/**
 * Рисует шкалы и кнопки HUD: полосы здоровья, сытости, опыта.
 *
 * Числа и подписи в игре рисуются кодом, здесь — только сами полосы и рамки.
 *
 * @param {import('../tools/canvas.mjs').PixelCanvas} canvas холст
 * @param {Record<string, number[]>} hud цвета интерфейса
 * @param {number} S логических пикселей на пиксель сетки
 */
export function drawHud(canvas, hud, S) {
  // Полосы: рамка тёмная, заливка — цвет состояния.
  const bars = [
    { x: 16, y: 18, w: 238, h: 18, color: hud.health, ratio: 1 },
    { x: 16, y: 42, w: 238, h: 18, color: hud.hunger, ratio: 0.72 },
    { x: 16, y: 66, w: 238, h: 10, color: hud.xp, ratio: 0.35 },
  ];

  for (const bar of bars) {
    const x = px(bar.x, S);
    const y = px(bar.y, S);
    const w = px(bar.w, S);
    const h = px(bar.h, S);
    fillRect(canvas, x, y, w, h, hud.panelShade);
    fillRect(canvas, x + 1, y + 1, Math.round((w - 2) * bar.ratio), h - 2, bar.color);
  }

  // Кнопка паузы.
  fillRect(canvas, px(470, S), px(12, S), px(54, S), px(34, S), hud.panel);
  fillRect(canvas, px(470, S), px(12, S), px(54, S), 1, hud.panelShade);
  fillRect(canvas, px(470, S), px(45, S), px(54, S), 1, hud.panelShade);
  fillRect(canvas, px(470, S), px(12, S), 1, px(34, S), hud.panelShade);
  fillRect(canvas, px(523, S), px(12, S), 1, px(34, S), hud.panelShade);
}
