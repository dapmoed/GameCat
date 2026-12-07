/**
 * Проверка выгруженных PNG.
 *
 * Каждый файл после записи перечитывается собственным распаковщиком и
 * сверяется с буфером, из которого он записан. Проверяются:
 *   - сигнатура PNG и IHDR: 8 бит на канал, color type 6 (RGBA), без чересстрочности;
 *   - целостность чанков (CRC-32);
 *   - точное совпадение пикселей с исходным буфером — потерь нет;
 *   - настоящий альфа-канал: полностью прозрачные пиксели имеют alpha = 0
 *     и не прячут цвета;
 *   - жёсткие края: нет промежуточной альфы, кроме намеренных случаев;
 *   - выравнивание по сетке: размеры целые, натуральный размер = пиксели сетки;
 *   - увеличение ×2 — только ближайшим соседом;
 *   - кадр на листе совпадает с исходным спрайтом пиксель в пиксель.
 */
import { decodePng } from './png-read.mjs';
import { scaleNearest } from '../../src/art/pixel.ts';

/**
 * Сравнивает два буфера RGBA.
 *
 * @param {Uint8Array} a первый буфер
 * @param {Uint8Array} b второй буфер
 * @returns {boolean}
 */
function samePixels(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/**
 * Собирает статистику по альфе.
 *
 * @param {Uint8Array} rgba пиксели
 * @returns {{values: number[], transparent: number, opaque: number, semi: number}}
 */
function alphaStats(rgba) {
  const values = new Set();
  let transparent = 0;
  let opaque = 0;
  let semi = 0;
  for (let i = 3; i < rgba.length; i += 4) {
    const alpha = rgba[i];
    values.add(alpha);
    if (alpha === 0) transparent++;
    else if (alpha === 255) opaque++;
    else semi++;
  }
  return { values: [...values].sort((a, b) => a - b), transparent, opaque, semi };
}

/**
 * Проверяет один записанный PNG.
 *
 * @param {string} file путь к файлу
 * @param {Uint8Array} expected исходные пиксели
 * @param {number} expectedWidth ожидаемая ширина
 * @param {number} expectedHeight ожидаемая высота
 * @param {object} extra дополнительные ожидания: `{ scale, source }`
 * @returns {object} результат проверки
 */
export function checkPngFile(file, expected, expectedWidth, expectedHeight, extra = {}) {
  const nodeBuffer = extra.buffer;
  const decoded = decodePng(nodeBuffer);
  const stats = alphaStats(decoded.rgba);

  // Прозрачные пиксели не должны прятать цвет.
  let hiddenRgb = 0;
  for (let i = 0; i < decoded.rgba.length; i += 4) {
    if (decoded.rgba[i + 3] !== 0) continue;
    if (decoded.rgba[i] || decoded.rgba[i + 1] || decoded.rgba[i + 2]) hiddenRgb++;
  }

  const ihdrOk =
    decoded.ihdr.bitDepth === 8 &&
    decoded.ihdr.colorType === 6 &&
    decoded.ihdr.compression === 0 &&
    decoded.ihdr.interlace === 0;

  const gridAligned =
    decoded.width === expectedWidth &&
    decoded.height === expectedHeight &&
    Number.isInteger(decoded.width) &&
    Number.isInteger(decoded.height);

  // Слои тени и пелена отравления намеренно полупрозрачные: для них жёсткие
  // края не требуются, но сам факт полупрозрачности фиксируется.
  const semiByDesign = extra.semiTransparentOk === true;

  const checks = {
    signature: decoded.signatureOk,
    ihdr: ihdrOk,
    chunkCrc: decoded.crcOk,
    lossless: samePixels(decoded.rgba, expected),
    alphaChannel: decoded.ihdr.colorType === 6 && hiddenRgb === 0,
    hardEdges: stats.semi === 0 || semiByDesign,
    semiTransparentByDesign: semiByDesign ? stats.semi > 0 : true,
    pixelGridAligned: gridAligned,
  };

  let nearestOk = null;
  if (extra.source) {
    const scaled = scaleNearest(extra.source, 2);
    nearestOk = samePixels(decoded.rgba, scaled.data);
    checks.nearestNeighbor = nearestOk;
  }

  return {
    file,
    width: decoded.width,
    height: decoded.height,
    checks,
    alphaValues: stats.values,
    transparentPixels: stats.transparent,
    opaquePixels: stats.opaque,
    semiTransparentPixels: stats.semi,
    hiddenRgbPixels: hiddenRgb,
    ok: Object.values(checks).every(Boolean),
  };
}

/**
 * Проверяет, что кадр на листе совпадает с исходным спрайтом.
 *
 * @param {object} sheet разобранный лист
 * @param {object} rect рамка кадра на листе
 * @param {object} offset смещение спрайта внутри ячейки
 * @param {object} source исходный холст спрайта
 * @returns {boolean}
 */
export function checkSheetFrame(sheet, rect, offset, source) {
  const x0 = rect.x + offset.x;
  const y0 = rect.y + offset.y;
  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < source.width; x++) {
      const sx = x0 + x;
      const sy = y0 + y;
      const index = (sy * sheet.width + sx) * 4;
      const alpha = sx < 0 || sy < 0 || sx >= sheet.width || sy >= sheet.height ? -1 : sheet.rgba[index + 3];
      // Прозрачный пиксель в холсте — это null, а в файле нули: сравниваем как одно и то же.
      const a = alpha === 0 ? 'null' : `${sheet.rgba[index]},${sheet.rgba[index + 1]},${sheet.rgba[index + 2]},${alpha}`;
      const fromSource = source.get(x, y);
      const b = fromSource ? fromSource.join(',') : 'null';
      if (a !== b) return false;
    }
  }
  return true;
}
