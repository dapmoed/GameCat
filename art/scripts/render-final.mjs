/**
 * Итоговые макеты: рабочая сетка 270×480, предмет 24 px.
 *
 * Выгрузка кадров для просмотра в браузере и для включения в игру.
 *
 * Запуск: node art/scripts/render-final.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { encodePng } from '../tools/png.mjs';
import { scaleNearest, crop, grayscale, PixelCanvas } from '../tools/canvas.mjs';
import { drawText } from '../tools/font-cyr.mjs';
import { buildScene, SCENE_POINTS, FIELD_W, FIELD_H } from '../src/scene.mjs';
import { STYLES } from '../src/palettes.mjs';

const root = path.dirname(fileURLToPath(new URL('../../package.json', import.meta.url)));
const outDir = path.join(root, 'art', 'out');

/** Рабочая сетка игрового слоя: 270×480, ×2 к логическому полю. */
const S = 2;

await mkdir(outDir, { recursive: true });

async function save(canvas, name) {
  const file = path.join(outDir, name);
  await writeFile(file, encodePng(canvas.width, canvas.height, canvas.data));
  return file;
}

/** Цвета подписи: тёмная плашка и светлый текст. */
const CAPTION_BG = [26, 23, 20, 255];
const CAPTION_FG = [244, 238, 226, 255];

/**
 * Добавляет подпись под кадром: подписи вне игрового поля.
 *
 * @param {PixelCanvas} frame кадр
 * @param {string[]} lines строки
 * @returns {PixelCanvas} кадр с полосой подписи
 */
function withCaption(frame, lines) {
  const strip = 44;
  const out = new PixelCanvas(frame.width, frame.height + strip);
  out.blit(frame, 0, 0);
  out.rect(0, frame.height, out.width, strip, CAPTION_BG);
  let y = frame.height + 8;
  for (const line of lines) {
    drawText(out, line, 12, y, CAPTION_FG, 1);
    y += 10;
  }
  return out;
}

/**
 * Что игрок видит на телефоне: кадр 540×960, уменьшенный до 390 css-пикселей.
 *
 * @param {PixelCanvas} frame кадр
 * @returns {PixelCanvas} вид телефона
 */
function phoneView(frame) {
  const cssWidth = 390;
  const cssHeight = Math.round((cssWidth * FIELD_H) / FIELD_W);
  const out = new PixelCanvas(cssWidth, cssHeight);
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
const frames = {};

for (const key of ['A', 'B']) {
  const style = STYLES[key];
  const frame = scaleNearest(buildScene(style, S), 2);
  frames[key] = frame;

  const lines =
    key === 'A'
      ? ['ВАРИАНТ А - ТЁПЛЫЙ, УЮТНЫЙ', 'Крупные пятна, мягкий контур, тёплый фон']
      : ['ВАРИАНТ Б - КОНТРАСТНЫЙ, АРКАДНЫЙ', 'Чёткий контур, насыщенный фон'];

  report.files.push(await save(withCaption(frame, lines), `final-${key}-frame.png`));
  report.files.push(await save(phoneView(frame), `final-${key}-phone.png`));

  // Увеличение ближайшим соседом: кот в центре кадра.
  report.files.push(await save(scaleNearest(crop(frame, 210, 410, 120, 120), 4), `final-${key}-zoom-cat.png`));
  // Враги: обычная и ядовитая мыши в верхнем ряду, мышь-разгон и таракан ниже.
  report.files.push(await save(scaleNearest(crop(frame, 40, 250, 480, 120), 2), `final-${key}-zoom-foes.png`));
  report.files.push(await save(scaleNearest(grayscale(crop(frame, 40, 250, 480, 120)), 2), `final-${key}-zoom-foes-gray.png`));
  report.files.push(await save(scaleNearest(crop(frame, 60, 600, 420, 120), 2), `final-${key}-zoom-foes2.png`));
  report.files.push(await save(scaleNearest(grayscale(crop(frame, 60, 600, 420, 120)), 2), `final-${key}-zoom-foes2-gray.png`));
  // Спрятанный предмет и обманки.
  report.files.push(await save(scaleNearest(crop(frame, 180, 700, 180, 100), 4), `final-${key}-zoom-item.png`));

  report.checks.push({
    style: key,
    grid: '270x480',
    logical: `${frame.width}x${frame.height}`,
    matchesLogicalField: frame.width === FIELD_W && frame.height === FIELD_H,
  });
}

console.log('Готово:', outDir);
for (const file of report.files) console.log(' -', path.relative(root, file));
console.log(JSON.stringify(report.checks, null, 2));
