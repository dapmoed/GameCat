/**
 * Макет сцены: один и тот же игровой момент в двух стилях.
 *
 * Кадр строится на пиксельной сетке 180×320 и умножается на 3 — получается
 * ровно логическое поле 540×960. Подписи к вариантам вынесены за пределы
 * кадра: сам игровой кадр остаётся чистым, без текста и полей.
 *
 * Запуск: node art/scripts/render-mockups.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { encodePng } from '../tools/png.mjs';
import { scaleNearest, crop, grayscale, PixelCanvas } from '../tools/canvas.mjs';
import { drawText, textWidth } from '../tools/font-cyr.mjs';
import { buildScene, SCENE_POINTS, FIELD_W, FIELD_H } from '../src/scene.mjs';
import { STYLES, roomAndHud } from '../src/palettes.mjs';

const root = path.dirname(fileURLToPath(new URL('../../package.json', import.meta.url)));
const outDir = path.join(root, 'art', 'out');

/** Сетка игрового слоя: 180×320. */
const S = 3;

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
 * Добавляет подпись под кадром: вариант, имя стиля, описание.
 *
 * @param {PixelCanvas} frame кадр 540×960
 * @param {string[]} lines строки подписи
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
 * Собирает сравнительный лист: два варианта рядом, телефонный размер.
 *
 * @param {PixelCanvas} a кадр варианта А
 * @param {PixelCanvas} b кадр варианта Б
 * @param {number} gap зазор между кадрами
 * @returns {PixelCanvas} лист
 */
function compare(a, b, gap) {
  const out = new PixelCanvas(a.width + b.width + gap * 3, Math.max(a.height, b.height));
  out.rect(0, 0, out.width, out.height, [16, 15, 14, 255]);
  out.blit(a, gap, 0);
  out.blit(b, gap * 2 + a.width, 0);
  return out;
}

const report = { files: [] };

const frames = {};

for (const key of ['A', 'B']) {
  const style = STYLES[key];
  const scene = buildScene(style, S);
  const frame = scaleNearest(scene, 3);
  frames[key] = frame;

  const lines =
    key === 'A'
      ? ['ВАРИАНТ А - ТЁПЛЫЙ, УЮТНЫЙ', 'Крупные цветовые пятна, мягкий контур']
      : ['ВАРИАНТ Б - КОНТРАСТНЫЙ, АРКАДНЫЙ', 'Чёткие контуры, насыщенные цвета'];

  report.files.push(await save(withCaption(frame, lines), `mockup-${key}-full.png`));

  // Телефонный вид: 390 css-пикселей по ширине.
  const phone = phoneView(frame);
  report.files.push(await save(phone, `mockup-${key}-phone.png`));

  // Увеличение ближайшим соседом: зона с котами — кот крупным планом.
  const zoom = scaleNearest(crop(frame, 210, 400, 120, 120), 4);
  report.files.push(await save(zoom, `mockup-${key}-zoom.png`));

  // Оттенки серого: проверка, что враги различимы без цвета.
  report.files.push(await save(scaleNearest(grayscale(crop(frame, 150, 380, 240, 240)), 3), `mockup-${key}-zoom-gray.png`));

  // Срез с тремя видами врага: обычная мышь, ядовитая мышь, мышь-разгон.
  const foes = scaleNearest(crop(frame, 30, 250, 480, 120), 2);
  report.files.push(await save(foes, `mockup-${key}-foes.png`));
  report.files.push(await save(scaleNearest(grayscale(foes), 2), `mockup-${key}-foes-gray.png`));

  // Срез со скрытым предметом и обманками.
  const hidden = scaleNearest(crop(frame, 170, 720, 180, 100), 4);
  report.files.push(await save(hidden, `mockup-${key}-hidden-item.png`));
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

// Сравнительный лист: оба варианта в телефоне, рядом.
const sheet = compare(phoneView(frames.A), phoneView(frames.B), 12);
report.files.push(await save(sheet, 'mockup-compare-phone.png'));

console.log('Готово:', outDir);
for (const file of report.files) console.log(' -', path.relative(root, file));
