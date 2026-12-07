/**
 * Экспорт макетов: два варианта стиля, телефонный размер, увеличение и
 * проверка в оттенках серого.
 *
 * Пиксельная сетка 180×320 умножается на 3 — получается ровно логическое
 * поле 540×960. PNG сохраняются без потерь, альфа-канал настоящий.
 *
 * Запуск: node art/scripts/render-scenes.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { encodePng } from '../tools/png.mjs';
import { scaleNearest, crop, grayscale, PixelCanvas } from '../tools/canvas.mjs';
import { buildScene, FIELD_W, FIELD_H } from '../src/scene.mjs';
import { STYLES } from '../src/palettes.mjs';

const root = path.dirname(fileURLToPath(new URL('../../package.json', import.meta.url)));
const outDir = path.join(root, 'art', 'out');

/** Логические пиксели на пиксель сетки: 3 → сетка 180×320. */
const S = 3;

await mkdir(outDir, { recursive: true });

/** Сохраняет холст в PNG. */
async function save(canvas, name) {
  const file = path.join(outDir, name);
  await writeFile(file, encodePng(canvas.width, canvas.height, canvas.data));
  return file;
}

/**
 * Рисует подпись под кадром: текст вне игрового поля.
 *
 * @param {PixelCanvas} canvas кадр
 * @param {string} text подпись
 * @returns {PixelCanvas} кадр с полосой подписи снизу
 */
function withCaption(canvas, text) {
  const strip = 26;
  const out = new PixelCanvas(canvas.width, canvas.height + strip);
  out.blit(canvas, 0, 0);
  // Полоса подписи: тёмная, чтобы белый текст читался.
  out.rect(0, canvas.height, out.width, strip, [24, 22, 20, 255]);
  drawTinyText(out, text, 8, canvas.height + 8, [245, 240, 230, 255]);
  return out;
}

/**
 * Мини-шрифт 3×5: латиница и цифры. Подписи к вариантам — вне кадра.
 */
const TINY = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['111', '100', '111', '100', '111'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '111', '100', '111'],
  F: ['111', '100', '111', '100', '100'],
  G: ['111', '100', '101', '101', '111'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '111'],
  K: ['101', '110', '100', '110', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['101', '111', '111', '111', '101'],
  O: ['111', '101', '101', '101', '111'],
  P: ['111', '101', '111', '100', '100'],
  Q: ['111', '101', '101', '111', '001'],
  R: ['111', '101', '111', '110', '101'],
  S: ['111', '100', '111', '001', '111'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  ' ': ['000', '000', '000', '000', '000'],
  '-': ['000', '000', '111', '000', '000'],
  '.': ['000', '000', '000', '000', '010'],
  ':': ['000', '010', '000', '010', '000'],
  '(': ['010', '100', '100', '100', '010'],
  ')': ['010', '001', '001', '001', '010'],
  '/': ['001', '001', '010', '100', '100'],
  '+': ['000', '010', '111', '010', '000'],
  '=': ['000', '111', '000', '111', '000'],
  ',': ['000', '000', '000', '010', '100'],
  '!': ['010', '010', '010', '000', '010'],
  '?': ['111', '001', '011', '000', '010'],
  '*': ['101', '010', '111', '010', '101'],
  "'": ['010', '010', '000', '000', '000'],
  '"': ['101', '101', '000', '000', '000'],
};

/** Рисует строку мини-шрифтом. */
function drawTinyText(canvas, text, x, y, color) {
  let cursor = x;
  for (const character of text.toUpperCase()) {
    const glyph = TINY[character];
    if (glyph) {
      for (let j = 0; j < glyph.length; j++) {
        for (let i = 0; i < glyph[j].length; i++) {
          if (glyph[j][i] === '1') canvas.set(cursor + i, y + j, color);
        }
      }
    }
    cursor += 4;
  }
}

const report = { files: [], checks: [] };

for (const key of ['A', 'B']) {
  const style = STYLES[key];
  const scene = buildScene(style, S);

  // Игровой кадр: сетка ×3 = логическое поле.
  const frame = scaleNearest(scene, 3);
  report.files.push(await save(frame, `scene-${key}-frame.png`));

  // Кадр с подписью вне игрового поля.
  report.files.push(await save(withCaption(frame, `STYLE ${key} - ${style.name.toUpperCase()}`), `scene-${key}-captioned.png`));

  // Увеличение ближайшим соседом: центральная часть кадра ×3.
  const zoom = scaleNearest(crop(frame, 240, 240, 240, 240), 3);
  report.files.push(await save(zoom, `scene-${key}-zoom.png`));

  // Проверка читаемости в оттенках серого.
  const gray = grayscale(frame);
  report.files.push(await save(gray, `scene-${key}-grayscale.png`));
  const grayZoom = scaleNearest(crop(gray, 240, 240, 240, 240), 3);
  report.files.push(await save(grayZoom, `scene-${key}-grayscale-zoom.png`));

  // Вариант сетки 270×480 для сравнения мелких деталей.
  const fine = scaleNearest(buildScene(style, 2), 2);
  report.files.push(await save(fine, `scene-${key}-grid270.png`));
  const fineZoom = scaleNearest(crop(fine, 200, 200, 240, 240), 3);
  report.files.push(await save(fineZoom, `scene-${key}-grid270-zoom.png`));

  report.checks.push({
    style: key,
    grid: '180x320',
    logical: `${frame.width}x${frame.height}`,
    expectedLogical: `${FIELD_W}x${FIELD_H}`,
    matches: frame.width === FIELD_W && frame.height === FIELD_H,
  });
}

console.log('Готово:', outDir);
for (const file of report.files) console.log(' -', path.relative(root, file));
console.log('Проверки:', JSON.stringify(report.checks, null, 2));
