/**
 * Контактные листы: враги, предметы, обманки — для проверки читаемости.
 *
 * Каждый лист — чистый кадр без подписей; подписи вынесены в отдельную
 * полосу, как в макетах сцены.
 *
 * Запуск: node art/scripts/render-sheets.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { encodePng } from '../tools/png.mjs';
import { scaleNearest, crop, grayscale, PixelCanvas } from '../tools/canvas.mjs';
import { drawEnemySprite, drawItemSprite, drawDecoySprite, drawCatSprite, colorsOf, px, ENEMY_SHAPE, ITEM_SHAPE } from '../src/sprites.mjs';
import { STYLES, roomAndHud } from '../src/palettes.mjs';

const root = path.dirname(fileURLToPath(new URL('../../package.json', import.meta.url)));
const outDir = path.join(root, 'art', 'out');

/** Сетка игрового слоя: 180×320, ×3 к логическому полю. */
const S = 2;

await mkdir(outDir, { recursive: true });

async function save(canvas, name) {
  const file = path.join(outDir, name);
  await writeFile(file, encodePng(canvas.width, canvas.height, canvas.data));
  return file;
}

/**
 * Раскладывает спрайты в ряд с равными промежутками.
 *
 * @param {object[]} entries список {kind, draw}
 * @param {number} cell размер ячейки в пикселях сетки
 * @param {number} columns сколько ячеек в ряду
 * @returns {PixelCanvas} лист
 */
function layOut(entries, cell, columns) {
  const rows = Math.ceil(entries.length / columns);
  const canvas = new PixelCanvas(columns * cell, rows * cell);
  entries.forEach((entry, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const x = column * cell + Math.round(cell / 2);
    const y = row * cell + Math.round(cell / 2);
    entry.draw(canvas, x, y);
  });
  return canvas;
}

/** Фон листа: тёмный, чтобы спрайты читались. */
const BACKDROP = [26, 24, 22, 255];

const report = { files: [] };

for (const key of ['A', 'B']) {
  const style = STYLES[key];
  const pal = colorsOf(style);
  const { room } = roomAndHud(style);

  // Лист врагов: восемь типов в порядке конфигурации.
  const kinds = Object.keys(ENEMY_SHAPE);
  const enemySheet = layOut(
    kinds.map((kind) => ({
      kind,
      draw: (canvas, x, y) => {
        canvas.rect(x - 20, y - 16, 40, 32, BACKDROP);
        drawEnemySprite(canvas, x, y, kind, S, pal);
      },
    })),
    64,
    4,
  );
  report.files.push(await save(scaleNearest(enemySheet, 4), `sheet-${key}-enemies.png`));
  report.files.push(await save(scaleNearest(grayscale(enemySheet), 4), `sheet-${key}-enemies-gray.png`));

  // Лист предметов: девять видов и три обманки в цветах кухни.
  const itemRoom = {
    itemLight: room.itemLight,
    itemMid: room.itemMid,
    itemDark: room.itemDark,
  };  const itemKinds = Object.keys(ITEM_SHAPE);
  const itemSheet = layOut(
    itemKinds.map((kind) => ({
      kind,
      draw: (canvas, x, y) => {
        canvas.rect(x - 16, y - 14, 32, 28, room.floor);
        drawItemSprite(canvas, x, y, kind, S, itemRoom);
      },
    })),
    44,
    5,
  );
  report.files.push(await save(scaleNearest(itemSheet, 4), `sheet-${key}-items.png`));

  // Лист обманок: три вида на полу кухни.
  const decoySheet = layOut(
    [0, 1, 2].map((variant) => ({
      kind: variant,
      draw: (canvas, x, y) => {
        canvas.rect(x - 16, y - 14, 32, 28, room.floor);
        drawDecoySprite(canvas, x, y, variant, S, itemRoom);
      },
    })),
    44,
    3,
  );
  report.files.push(await save(scaleNearest(decoySheet, 4), `sheet-${key}-decoys.png`));

  // Лист кота: четыре возраста в позе сидя.
  const ages = ['kitten', 'teen', 'adult', 'senior'];
  const catSheet = layOut(
    ages.map((age) => ({
      kind: age,
      draw: (canvas, x, y) => {
        canvas.rect(x - 28, y - 28, 56, 56, BACKDROP);
        drawCatSprite(canvas, x, y, age, 'sit', S, pal);
      },
    })),
    72,
    4,
  );
  report.files.push(await save(scaleNearest(catSheet, 3), `sheet-${key}-cats.png`));
}

console.log('Готово:', outDir);
for (const file of report.files) console.log(' -', path.relative(root, file));
