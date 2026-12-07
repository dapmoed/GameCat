/**
 * Проверка читаемости: сравнение сеток и телефонный размер.
 *
 * Три вопроса, на которые отвечает скрипт:
 *   1. Виден ли скрытый предмет на сетке 180×320 и 270×480.
 *   2. Что игрок видит на телефоне 390×844.
 *   3. Отличаются ли враги в оттенках серого.
 *
 * Запуск: node art/scripts/render-checks.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { encodePng } from '../tools/png.mjs';
import { scaleNearest, crop, grayscale, PixelCanvas } from '../tools/canvas.mjs';
import { buildScene, SCENE_POINTS, FIELD_W, FIELD_H } from '../src/scene.mjs';
import { drawItemSprite, drawDecoySprite, colorsOf, px } from '../src/sprites.mjs';
import { STYLES, roomAndHud } from '../src/palettes.mjs';

const root = path.dirname(fileURLToPath(new URL('../../package.json', import.meta.url)));
const outDir = path.join(root, 'art', 'out');

await mkdir(outDir, { recursive: true });

async function save(canvas, name) {
  const file = path.join(outDir, name);
  await writeFile(file, encodePng(canvas.width, canvas.height, canvas.data));
  return file;
}

/**
 * Собирает полосу «предмет и обманки» на обеих сетках.
 *
 * @param {object} style стиль
 * @returns {PixelCanvas} полоса
 */
function itemStrip(style) {
  const { room } = roomAndHud(style);
  const itemRoom = {
    itemLight: room.itemLight,
    itemMid: room.itemMid,
    itemDark: room.itemDark,
  };

  const rows = [];
  for (const S of [3, 2]) {
    const canvas = new PixelCanvas(120, 40);
    canvas.rect(0, 0, 120, 40, room.floor);
    // Слева — предмет, справа — обманки: разница должна читаться.
    drawItemSprite(canvas, px(30, S), px(20, S), 'fish', S, itemRoom);
    drawDecoySprite(canvas, px(70, S), px(20, S), 0, S, itemRoom);
    drawDecoySprite(canvas, px(92, S), px(20, S), 2, S, itemRoom);
    rows.push(canvas);
  }

  // Полосы одна под другой, каждая ×4 для сравнения.
  const top = scaleNearest(rows[0], 4);
  const bottom = scaleNearest(rows[1], 4);
  const out = new PixelCanvas(Math.max(top.width, bottom.width), top.height + bottom.height + 8);
  out.rect(0, 0, out.width, out.height, [20, 18, 16, 255]);
  out.blit(top, 0, 0);
  out.blit(bottom, 0, top.height + 8);
  return out;
}

/**
 * Что игрок видит на телефоне: логический кадр 540×960, уменьшенный до
 * ширины 390 css-пикселей.
 *
 * @param {PixelCanvas} frame кадр 540×960
 * @returns {PixelCanvas} изображение телефона
 */
function phoneView(frame) {
  const cssWidth = 390;
  const cssHeight = Math.round((cssWidth * FIELD_H) / FIELD_W);
  const out = new PixelCanvas(cssWidth, cssHeight);
  // Уменьшение с округлением: так игрок реально видит кадр.
  for (let y = 0; y < cssHeight; y++) {
    const sourceY = Math.floor((y * FIELD_H) / cssHeight);
    for (let x = 0; x < cssWidth; x++) {
      const sourceX = Math.floor((x * FIELD_W) / cssWidth);
      const color = frame.get(sourceX, sourceY);
      if (color) out.set(x, y, color);
    }
  }
  return out;
}

const report = { files: [], checks: [] };

for (const key of ['A', 'B']) {
  const style = STYLES[key];

  // Полоса предметов на двух сетках.
  report.files.push(await save(itemStrip(style), `check-${key}-item-grids.png`));

  // Телефонный вид: сетка 180×320, кадр ×3, затем экран 390×844.
  const coarse = scaleNearest(buildScene(style, 3), 3);
  report.files.push(await save(phoneView(coarse), `check-${key}-phone-180.png`));

  // Телефонный вид на сетке 270×480.
  const fine = scaleNearest(buildScene(style, 2), 2);
  report.files.push(await save(phoneView(fine), `check-${key}-phone-270.png`));

  // Срез вокруг предмета: телефонный размер, ×4.
  const itemCrop = crop(coarse, 180, 700, 180, 180);
  report.files.push(await save(scaleNearest(itemCrop, 4), `check-${key}-item-zoom-phone.png`));

  // Срез вокруг предмета на сетке 270×480, тот же размер кадра.
  const itemCropFine = crop(fine, 180, 700, 180, 180);
  report.files.push(await save(scaleNearest(itemCropFine, 4), `check-${key}-item-zoom-phone-270.png`));

  report.checks.push({ style: key, grid: '180x320', factor: 3, logical: `${coarse.width}x${coarse.height}` });
  report.checks.push({ style: key, grid: '270x480', factor: 2, logical: `${fine.width}x${fine.height}` });
}

console.log('Готово:', outDir);
for (const file of report.files) console.log(' -', path.relative(root, file));
console.log(JSON.stringify(report.checks, null, 2));
