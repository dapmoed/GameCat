/**
 * Контактные листы: все выгруженные спрайты на одном листе, с подписями.
 *
 * Листы собираются из уже выгруженных PNG — не из исходных буферов. Поэтому
 * контактный лист показывает ровно те файлы, которые получает заказчик, и
 * служит проверкой выгрузки «глазами».
 *
 * Запуск: node scripts/art-export/contact.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng } from './png-read.mjs';
import { PixelCanvas, rgba } from '../../art/tools/canvas.mjs';
import { drawText, textWidth } from '../../art/tools/font-cyr.mjs';
import { encodePng } from '../../art/tools/png.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_DIR = path.join(ROOT, 'art/export/contact');

/** Размер ячейки в пикселях листа. */
const CELL = { width: 132, height: 116 };

/** Во сколько раз увеличивается спрайт в ячейке. */
const ZOOM = 3;

/** Поля листа. */
const PAD = 16;

/** Цвета листа. */
const C = {
  bg: rgba('#14181f'),
  cell: rgba('#1c222c'),
  line: rgba('#2a3240'),
  text: rgba('#eef2f8'),
  dim: rgba('#9aa3ad'),
  checker: rgba('#39424f'),
  checkerAlt: rgba('#333c48'),
};

/** Читает PNG в буфер. */
function readPng(file) {
  const decoded = decodePng(fs.readFileSync(file));
  return decoded;
}

/** Рисует буфер PNG в холст листа, увеличенный в `zoom` раз. */
function blit(canvas, decoded, x, y, zoom) {
  for (let j = 0; j < decoded.height; j++) {
    for (let i = 0; i < decoded.width; i++) {
      const index = (j * decoded.width + i) * 4;
      const alpha = decoded.rgba[index + 3];
      if (alpha === 0) continue;
      const color = rgba(
        `#${[decoded.rgba[index], decoded.rgba[index + 1], decoded.rgba[index + 2]]
          .map((value) => value.toString(16).padStart(2, '0'))
          .join('')}`,
        alpha / 255,
      );
      canvas.rect(x + i * zoom, y + j * zoom, zoom, zoom, color);
    }
  }
}

/** Клетчатый фон под спрайтом. */
function checker(canvas, x, y, w, h) {
  const cell = 8;
  for (let j = 0; j < h; j += cell) {
    for (let i = 0; i < w; i += cell) {
      const even = ((i / cell + j / cell) | 0) % 2 === 0;
      canvas.rect(x + i, y + j, cell, cell, even ? C.checker : C.checkerAlt);
    }
  }
}

/**
 * Собирает контактный лист.
 *
 * @param {string} title заголовок листа
 * @param {Array<{label: string, file: string}>} items спрайты на листе
 * @param {number} columns сколько колонок
 * @returns {Buffer} PNG листа
 */
function buildSheet(title, items, columns) {
  const rows = Math.ceil(items.length / columns);
  const width = PAD * 2 + columns * CELL.width;
  const height = PAD * 2 + 40 + rows * CELL.height;
  const canvas = new PixelCanvas(width, height);
  canvas.rect(0, 0, width, height, C.bg);

  drawText(canvas, title, PAD, PAD, C.text, 2);
  drawText(canvas, `${items.length} спрайтов`, PAD + textWidth(title, 2) + 16, PAD + 6, C.dim, 1);

  items.forEach((item, index) => {
    const column = index % columns;
    const row = (index / columns) | 0;
    const x = PAD + column * CELL.width;
    const y = PAD + 40 + row * CELL.height;

    canvas.rect(x, y, CELL.width - 4, CELL.height - 4, C.cell);
    canvas.rect(x, y, CELL.width - 4, 1, C.line);
    canvas.rect(x, y, 1, CELL.height - 4, C.line);

    const decoded = readPng(path.join(ROOT, item.file));
    const zoom = decoded.width * ZOOM > CELL.width - 24 || decoded.height * ZOOM > CELL.height - 40 ? 2 : ZOOM;

    checker(canvas, x + 4, y + 4, CELL.width - 12, CELL.height - 34);
    blit(
      canvas,
      decoded,
      x + 4 + ((CELL.width - 12 - decoded.width * zoom) >> 1),
      y + 4 + ((CELL.height - 34 - decoded.height * zoom) >> 1),
      zoom,
    );

    drawText(canvas, item.label.toUpperCase(), x + 6, y + CELL.height - 26, C.dim, 1);
  });

  return encodePng(canvas.width, canvas.height, canvas.data);
}

/** Заголовки листов по разделам ведомости. */
const SHEETS = [
  {
    file: 'cat.png',
    title: 'КОТ: 4 ВОЗРАСТА, 7 ПОЗ',
    categories: ['cat'],
    columns: 8,
  },
  {
    file: 'enemies.png',
    title: 'ВРАГИ: 8 ВИДОВ, 4 НАПРАВЛЕНИЯ, ШАГ И ОГЛУШЕНИЕ',
    categories: ['enemy'],
    columns: 8,
  },
  {
    file: 'items.png',
    title: 'ПРЕДМЕТЫ, БЛИК, КЛУБОК, ЗНАКИ',
    categories: ['item', 'misc'],
    columns: 6,
  },
  {
    file: 'decoys.png',
    title: 'ОБМАНКИ: 3 ВИДА В КАЖДОЙ КОМНАТЕ',
    categories: ['decoy'],
    columns: 5,
  },
  {
    file: 'effects.png',
    title: 'ЭФФЕКТЫ',
    categories: ['effect'],
    columns: 4,
  },
  {
    file: 'ui.png',
    title: 'ИНТЕРФЕЙС: ПАНЕЛИ, КНОПКИ, РАМКИ, ИКОНКИ',
    categories: ['ui'],
    columns: 6,
  },
  {
    file: 'rooms.png',
    title: 'КОМНАТЫ: ПОЛ, МЕБЕЛЬ, ДЕКОР',
    categories: ['room'],
    columns: 3,
  },
];

const manifest = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'art/docs/asset-manifest.json'), 'utf8'),
);

fs.mkdirSync(OUT_DIR, { recursive: true });

let total = 0;
for (const sheet of SHEETS) {
  const items = manifest.assets
    .filter((asset) => sheet.categories.includes(asset.category))
    .map((asset) => ({ label: asset.assetId, file: asset.file }));
  if (items.length === 0) continue;
  const png = buildSheet(sheet.title, items, sheet.columns);
  fs.writeFileSync(path.join(OUT_DIR, sheet.file), png);
  total += items.length;
  console.log(`${sheet.file}: ${items.length} спрайтов`);
}

console.log(`Контактные листы готовы: ${OUT_DIR} (${total} спрайтов)`);
