#!/usr/bin/env node
/**
 * Конвейер выгрузки графических ресурсов GameCat.
 *
 * Запуск из корня репозитория:
 *
 *     node scripts/art-export/export.mjs
 *
 * Что делает:
 *   1. поднимает хук загрузки TypeScript и берёт арт-слой прямо из `src/art/`
 *      — выгружается ровно тот буфер, который рисует игра;
 *   2. пишет PNG спрайтов в `art/export/sprites/`, их версии ×2 — в
 *      `art/export/sprites-2x/`, листы кадров — в `art/export/sheets/`;
 *   3. перечитывает каждый записанный файл и проверяет его;
 *   4. собирает ведомость `art/docs/asset-manifest.json` и отчёты
 *      `art/export/verification.json` и `art/docs/asset-verification.md`.
 *
 * PNG кодируется существующим кодировщиком `art/tools/png.mjs`:
 * RGBA8, color type 6, без потерь, без сглаживания.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { installTsLoader } from './loader.mjs';
import { loadArt, buildAssets, buildSheet, DIRS } from './generate.mjs';
import { checkPngFile, checkSheetFrame } from './verify.mjs';
import { encodePng } from '../../art/tools/png.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Относительный путь от корня репозитория. */
function rel(absolute) {
  return path.relative(ROOT, absolute).split(path.sep).join('/');
}

/** Записывает файл, создавая каталоги. */
function writeFile(absolute, data) {
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  fs.writeFileSync(absolute, data);
}

/** Кодирует холст в PNG. */
function encodeCanvas(canvas) {
  return encodePng(canvas.width, canvas.height, new Uint8Array(canvas.data));
}

/**
 * Правило опорной точки для ведомости.
 *
 * Панели, кнопки, рамки шкал и слои комнаты ставятся по левому верхнему углу,
 * остальные спрайты — по центру.
 *
 * @param asset ресурс выгрузки
 */
function anchorRuleFor(asset) {
  if (asset.category === 'room') return 'top-left';
  if (asset.category === 'ui') {
    return asset.anchor.x === 0 && asset.anchor.y === 0 ? 'top-left' : 'center';
  }
  return 'center';
}

async function main() {
  installTsLoader();
  const art = await loadArt();
  const { assets, sheets } = buildAssets(art);

  const spritesDir = path.join(ROOT, DIRS.sprites);
  const sprites2xDir = path.join(ROOT, DIRS.sprites2x);
  const sheetsDir = path.join(ROOT, DIRS.sheets);

  // Чистим свои каталоги: в них не должно остаться файлов от прошлых прогонов.
  for (const dir of [spritesDir, sprites2xDir, sheetsDir]) {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
  }

  /* ───────────────────────── ВЫГРУЗКА СПРАЙТОВ ───────────────────────── */

  const verification = {
    generatedAt: new Date().toISOString(),
    files: {},
    sheets: {},
    findings: [],
  };

  for (const asset of assets) {
    const filePath = path.join(spritesDir, asset.file);
    writeFile(filePath, encodeCanvas(asset.canvas));

    // Версия ×2: увеличение ближайшим соседом.
    const doubled = art.pixel.scaleNearest(asset.canvas, 2);
    const file2xPath = path.join(sprites2xDir, asset.file);
    writeFile(file2xPath, encodeCanvas(doubled));

    asset.filePath = filePath;
    asset.file2xPath = file2xPath;
  }

  /* ────────────────────────── ЛИСТЫ КАДРОВ ────────────────────────── */

  for (const sheet of sheets) {
    const { canvas, frames } = buildSheet(sheet.cells);
    const filePath = path.join(sheetsDir, `${sheet.key}.png`);
    writeFile(filePath, encodeCanvas(canvas));
    sheet.canvas = canvas;
    sheet.frames = frames;
    sheet.filePath = filePath;
  }

  /* ──────────────────────────── ПРОВЕРКА ──────────────────────────── */

  /**
   * Файл намеренно полупрозрачный: слой тени комнаты и пелена отравления.
   *
   * @param {object} asset описание ресурса
   * @returns {boolean}
   */
  function isSemiTransparentByDesign(asset) {
    if (asset.assetId.endsWith('-decor')) return true;
    if (asset.assetId === 'fx-poison-veil') return true;
    return false;
  }

  for (const asset of assets) {
    // Слой тени комнаты и пелена отравления намеренно полупрозрачные.
    const semiTransparentOk = isSemiTransparentByDesign(asset);

    const buffer = fs.readFileSync(asset.filePath);
    const result = checkPngFile(
      rel(asset.filePath),
      new Uint8Array(asset.canvas.data),
      asset.canvas.width,
      asset.canvas.height,
      { buffer, semiTransparentOk },
    );
    verification.files[rel(asset.filePath)] = result;

    const buffer2x = fs.readFileSync(asset.file2xPath);
    const result2x = checkPngFile(
      rel(asset.file2xPath),
      new Uint8Array(art.pixel.scaleNearest(asset.canvas, 2).data),
      asset.canvas.width * 2,
      asset.canvas.height * 2,
      { buffer: buffer2x, source: asset.canvas, semiTransparentOk },
    );
    verification.files[rel(asset.file2xPath)] = result2x;
  }

  // Кадр на листе должен совпадать с исходным спрайтом пиксель в пиксель.
  for (const sheet of sheets) {
    const buffer = fs.readFileSync(sheet.filePath);
    const { decodePng } = await import('./png-read.mjs');
    const decoded = decodePng(buffer);
    let framesOk = true;
    for (const frame of sheet.frames) {
      if (!checkSheetFrame(decoded, frame.rect, frame.offset, frame.asset.canvas)) {
        framesOk = false;
        verification.findings.push({
          type: 'sheetFrameMismatch',
          sheet: rel(sheet.filePath),
          asset: frame.asset.assetId,
        });
      }
    }
    // Лист полупрозрачен, если в нём есть намеренно полупрозрачный кадр.
    const sheetSemi = sheet.frames.some((frame) => isSemiTransparentByDesign(frame.asset));
    const result = checkPngFile(
      rel(sheet.filePath),
      new Uint8Array(sheet.canvas.data),
      sheet.canvas.width,
      sheet.canvas.height,
      { buffer, semiTransparentOk: sheetSemi },
    );
    result.checks.framesMatchSprites = framesOk;
    result.ok = Object.values(result.checks).every(Boolean);
    verification.sheets[rel(sheet.filePath)] = result;
  }

  // Намеренно полупрозрачные файлы: перечисляются отдельно.
  const intentional = [
    ...Object.entries(verification.files),
    ...Object.entries(verification.sheets),
  ]
    .filter(([, result]) => result.semiTransparentPixels > 0)
    .map(([file, result]) => ({
      file,
      alphaValues: result.alphaValues.filter((alpha) => alpha !== 0 && alpha !== 255),
      pixels: result.semiTransparentPixels,
    }));

  // Пустые (полностью прозрачные) файлы — находка, а не ошибка.
  for (const [file, result] of Object.entries(verification.files)) {
    if (result.opaquePixels === 0 && result.semiTransparentPixels === 0 && result.transparentPixels > 0) {
      verification.findings.push({
        type: 'fullyTransparent',
        file,
        size: `${result.width}x${result.height}`,
      });
    }
  }

  /* ─────────────────────────── ВЕДОМОСТЬ ─────────────────────────── */

  const manifestAssets = [];

  for (const asset of assets) {
    const sheet = sheets.find((candidate) => candidate.key === asset.sheetKey);
    const frame = sheet ? sheet.frames.find((candidate) => candidate.asset === asset) : null;
    const fileCheck = verification.files[rel(asset.filePath)];
    const file2xCheck = verification.files[rel(asset.file2xPath)];

    let notes = asset.notes;
    if (fileCheck.semiTransparentPixels > 0) {
      notes +=
        ' Файл намеренно полупрозрачный: промежуточная альфа ' +
        `${fileCheck.alphaValues.filter((alpha) => alpha !== 0 && alpha !== 255).join(', ')} — ` +
        'проверка `hardEdges` = false, это ожидаемо.';
    }
    if (fileCheck.opaquePixels === 0) {
      notes += ' Файл полностью прозрачный: непрозрачных пикселей нет.';
    }

    manifestAssets.push({
      id: asset.id,
      assetId: asset.assetId,
      category: asset.category,
      states: asset.states,
      file: rel(asset.filePath),
      variants: [rel(asset.file2xPath)],
      sheet: sheet ? rel(sheet.filePath) : null,
      frameIndex: frame ? frame.index : null,
      frameRect: frame ? frame.rect : null,
      size: { w: asset.canvas.width, h: asset.canvas.height },
      gridSize: { w: asset.canvas.width, h: asset.canvas.height },
      logicalSize: { w: asset.canvas.width * 2, h: asset.canvas.height * 2 },
      anchor: asset.anchor,
      anchorRule: anchorRuleFor(asset),
      direction: asset.direction,
      frameDurationMs: asset.frameDurationMs,
      loop: asset.loop,
      purpose: 'game',
      origin: 'original',
      license: 'ISC',
      checks: {
        lossless: fileCheck.checks.lossless,
        alphaChannel: fileCheck.checks.alphaChannel,
        hardEdges: fileCheck.checks.hardEdges,
        pixelGridAligned: fileCheck.checks.pixelGridAligned,
        nearestNeighbor2x: file2xCheck.checks.nearestNeighbor,
        pngIhdr: fileCheck.checks.ihdr && fileCheck.checks.signature && fileCheck.checks.chunkCrc,
        sheetFrameExact: sheet ? verification.sheets[rel(sheet.filePath)].checks.framesMatchSprites : null,
      },
      notes,
    });
  }

  for (const sheet of sheets) {
    const result = verification.sheets[rel(sheet.filePath)];
    const cellWidth = sheet.frames[0] ? sheet.frames[0].rect.w : 0;
    const cellHeight = sheet.frames[0] ? sheet.frames[0].rect.h : 0;
    let notes = `Лист кадров: ${sheet.cells.length} ячеек${cellWidth ? `, размер ячейки ${cellWidth}×${cellHeight}` : ''}. Ячейки равные, промежутков нет; спрайт в ячейке стоит по центру.`;
    if (result.semiTransparentPixels > 0) {
      notes +=
        ' Лист намеренно полупрозрачный (в нём пелена отравления): проверка `hardEdges` = false, это ожидаемо.';
    }
    manifestAssets.push({
      id: sheet.key,
      assetId: `sheet-${sheet.key}`,
      category: 'sheet',
      states: sheet.cells.map((cell) => cell.assetId),
      file: rel(sheet.filePath),
      variants: [],
      sheet: rel(sheet.filePath),
      frameIndex: 0,
      frameRect: { x: 0, y: 0, w: sheet.canvas.width, h: sheet.canvas.height },
      size: { w: sheet.canvas.width, h: sheet.canvas.height },
      gridSize: { w: sheet.canvas.width, h: sheet.canvas.height },
      logicalSize: { w: sheet.canvas.width * 2, h: sheet.canvas.height * 2 },
      anchor: { x: 0, y: 0 },
      anchorRule: 'top-left',
      direction: 'none',
      frameDurationMs: null,
      loop: false,
      purpose: 'editing',
      origin: 'original',
      license: 'ISC',
      checks: {
        lossless: result.checks.lossless,
        alphaChannel: result.checks.alphaChannel,
        hardEdges: result.checks.hardEdges,
        pixelGridAligned: result.checks.pixelGridAligned,
        framesMatchSprites: result.checks.framesMatchSprites,
        pngIhdr: result.checks.ihdr && result.checks.signature && result.checks.chunkCrc,
      },
      notes,
    });
  }

  // Покрытие игровых id: что выгружено, а что нет.
  const exportedIds = new Set(manifestAssets.map((entry) => entry.id));
  const exportedStates = new Set(manifestAssets.flatMap((entry) => entry.states ?? []));
  const config = art.config;
  const idGroups = {
    catAges: [...config.cat.STAGE_ORDER],
    enemyKinds: [...config.enemies.ENEMY_KINDS],
    itemKinds: config.items.ITEMS.map((item) => item.kind),
    rooms: [...config.rooms.ROOM_IDS],
    upgrades: config.upgrades.UPGRADES.map((upgrade) => upgrade.id),
    abilities: [...config.abilities.ABILITY_KINDS],
    effects: Object.keys(config.effects.EFFECTS),
    buffKinds: ['haste', 'full', 'doubleXp'],
  };
  const stateGroups = {
    catPoses: [...art.sprites.CAT_POSES],
    enemyDirs: ['up', 'right', 'down', 'left'],
  };

  const missing = [];
  for (const [group, ids] of Object.entries(idGroups)) {
    for (const id of ids) {
      if (!exportedIds.has(id)) missing.push({ group, id, reason: 'не найден среди выгруженных ассетов' });
    }
  }
  for (const [group, ids] of Object.entries(stateGroups)) {
    for (const id of ids) {
      if (!exportedStates.has(id)) missing.push({ group, id, reason: 'не найден среди состояний выгруженных ассетов' });
    }
  }
  const expected = { ...idGroups, ...stateGroups };

  const byCategory = {};
  for (const entry of manifestAssets) {
    byCategory[entry.category] = (byCategory[entry.category] ?? 0) + 1;
  }

  const manifest = {
    meta: {
      project: 'GameCat',
      style: 'Б — контрастный аркадный',
      grid: { width: art.palette.GRID.width, height: art.palette.GRID.height, scaleFactor: art.palette.GRID.factor },
      fieldLogical: { width: config.screen.SCREEN.width, height: config.screen.SCREEN.height },
      generatedAt: new Date().toISOString(),
      counts: {
        sprites: assets.length,
        spriteFiles2x: assets.length,
        sheets: sheets.length,
        files: assets.length * 2 + sheets.length,
        byCategory,
      },
      license: 'ISC (репозиторий GameCat)',
      provenance:
        'Оригинальная графика, сгенерирована кодом в src/art/*. Все файлы — производные от кода в репозитории.',
      gameIds: {
        ...expected,
        decoyVariants: [0, 1, 2],
        roomLayers: ['floor', 'furniture', 'decor'],
        badges: ['skull', 'bolt', 'glow'],
        extraEffects: ['pickup', 'stunStars', 'targetMark', 'ballMark', 'buffBadge'],
        hudBoxes: config.screen.HUD,
      },
      anchorRules: {
        cat: 'центр тела по X и по Y — как в игре (catSpriteAnchored)',
        enemy: 'центр по X и по Y (начало координат врага — центр тела)',
        item: 'центр по X и по Y',
        decoy: 'центр по X и по Y',
        effect: 'центр по X и по Y',
        ui: 'иконка — центр; панель, кнопка и рамка шкалы — левый верхний угол',
        room: 'левый верхний угол поля',
        units: 'пиксели сетки; в PNG натурального размера 1 пиксель сетки = 1 пиксель PNG',
      },
      fileNaming:
        'kebab-case, через дефис; игровые ID внутри имени сохраняют исходное написание (poisonMouse, driedFish, sourCream), кадр — суффиксом -f0/-f1, оглушение — -stunned.',
      variants:
        'art/export/sprites-2x — те же спрайты, увеличенные в 2 раза ближайшим соседом (scaleNearest из src/art/pixel.ts).',
      intentionalSemiTransparent: intentional,
      missing,
    },
    assets: manifestAssets,
  };

  writeFile(
    path.join(ROOT, 'art/docs/asset-manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );

  /* ──────────────────────────── ОТЧЁТЫ ──────────────────────────── */

  const allResults = [...Object.values(verification.files), ...Object.values(verification.sheets)];
  const failed = allResults.filter((result) => !result.ok);
  const summary = {
    files: allResults.length,
    passed: allResults.length - failed.length,
    failed: failed.length,
    failedFiles: failed.map((result) => result.file),
    intentionalSemiTransparent: intentional,
    findings: verification.findings,
  };
  verification.summary = summary;

  writeFile(
    path.join(ROOT, 'art/export/verification.json'),
    `${JSON.stringify(verification, null, 2)}\n`,
  );

  const md = buildMarkdownReport(manifest, verification, summary);
  writeFile(path.join(ROOT, 'art/docs/asset-verification.md'), md);

  console.log(
    `Выгружено: ${assets.length} спрайтов (+${assets.length} версий ×2), ${sheets.length} листов кадров.`,
  );
  console.log(
    `Проверка: ${summary.passed}/${summary.files} файлов прошли, намеренно полупрозрачных: ${intentional.length}.`,
  );
  if (failed.length) console.log(`Не прошли: ${failed.map((result) => result.file).join(', ')}`);
  if (missing.length) console.log(`Не выгружено: ${missing.map((entry) => entry.id).join(', ')}`);
}

/**
 * Собирает человекочитаемый отчёт о проверке.
 *
 * @param {object} manifest ведомость
 * @param {object} verification результаты проверки
 * @param {object} summary сводка
 * @returns {string} текст отчёта
 */
function buildMarkdownReport(manifest, verification, summary) {
  const lines = [];
  lines.push('# Проверка выгруженных ресурсов GameCat');
  lines.push('');
  lines.push(`Сгенерировано: ${manifest.meta.generatedAt}`);
  lines.push('');
  lines.push('## Итог');
  lines.push('');
  lines.push(`- Файлов проверено: **${summary.files}** (спрайты, версии ×2, листы кадров).`);
  lines.push(`- Прошли проверку: **${summary.passed}**.`);
  lines.push(`- Не прошли: **${summary.failed}**.`);
  lines.push(`- Намеренно полупрозрачных файлов: **${summary.intentionalSemiTransparent.length}**.`);
  lines.push('');

  lines.push('## Что проверялось');
  lines.push('');
  lines.push('| Проверка | Что означает |');
  lines.push('| --- | --- |');
  lines.push('| `signature` | сигнатура PNG 137 80 78 71 13 10 26 10 |');
  lines.push('| `ihdr` | 8 бит на канал, color type 6 (RGBA), сжатие deflate, без чересстрочности |');
  lines.push('| `chunkCrc` | CRC-32 каждого чанка сходится |');
  lines.push('| `lossless` | пиксели файла побайтово совпадают с исходным буфером `PixelCanvas` |');
  lines.push('| `alphaChannel` | настоящий альфа-канал: полностью прозрачные пиксели имеют alpha = 0 и не прячут цвет |');
  lines.push('| `hardEdges` | нет пикселей с промежуточной альфой (кроме намеренных случаев) |');
  lines.push('| `pixelGridAligned` | размеры целые, натуральный размер = пиксели сетки 270×480 |');
  lines.push('| `nearestNeighbor` | версия ×2 совпадает с `scaleNearest` из `src/art/pixel.ts` |');
  lines.push('| `framesMatchSprites` | кадр на листе совпадает с исходным спрайтом пиксель в пиксель |');
  lines.push('');

  lines.push('## Намеренно полупрозрачные файлы');
  lines.push('');
  if (summary.intentionalSemiTransparent.length === 0) {
    lines.push('Нет: все файлы имеют только альфу 0 и 255.');
  } else {
    lines.push('| Файл | Промежуточная альфа | Пикселей |');
    lines.push('| --- | --- | --- |');
    for (const entry of summary.intentionalSemiTransparent) {
      lines.push(`| \`${entry.file}\` | ${entry.alphaValues.join(', ')} | ${entry.pixels} |`);
    }
  }
  lines.push('');

  lines.push('## Находки');
  lines.push('');
  if (summary.findings.length === 0) {
    lines.push('Особых находок нет.');
  } else {
    for (const finding of summary.findings) {
      if (finding.type === 'fullyTransparent') {
        lines.push(
          `- \`${finding.file}\` (${finding.size}) — файл полностью прозрачный: в нём нет ни одного непрозрачного пикселя.`,
        );
      } else if (finding.type === 'sheetFrameMismatch') {
        lines.push(`- Кадр \`${finding.asset}\` на листе \`${finding.sheet}\` не совпал с исходным спрайтом.`);
      }
    }
  }
  lines.push('');

  lines.push('## Не прошли проверку');
  lines.push('');
  if (summary.failedFiles.length === 0) {
    lines.push('Ни один файл не нарушил правил: все PNG — RGBA8 без потерь, с настоящим альфа-каналом и жёсткими краями.');
  } else {
    for (const file of summary.failedFiles) {
      const result = verification.files[file] ?? verification.sheets[file];
      const broken = Object.entries(result.checks)
        .filter(([, value]) => value === false)
        .map(([key]) => key);
      lines.push(`- \`${file}\`: не прошли проверки ${broken.join(', ')}.`);
    }
  }
  lines.push('');

  lines.push('## Состав выгрузки');
  lines.push('');
  const counts = manifest.meta.counts;
  lines.push(`- Спрайтов: ${counts.sprites}, версий ×2: ${counts.spriteFiles2x}, листов кадров: ${counts.sheets}.`);
  lines.push(
    `- По категориям: ${Object.entries(counts.byCategory)
      .map(([key, value]) => `${key} — ${value}`)
      .join(', ')}.`,
  );
  lines.push('');
  lines.push('Файлы:');
  lines.push('');
  lines.push('- `art/export/sprites/` — спрайты в натуральном размере сетки;');
  lines.push('- `art/export/sprites-2x/` — те же спрайты, увеличенные ближайшим соседом;');
  lines.push('- `art/export/sheets/` — горизонтальные полосы кадров;');
  lines.push('- `art/export/verification.json` — результаты проверки по каждому файлу;');
  lines.push('- `art/docs/asset-manifest.json` — ведомость ресурсов.');
  lines.push('');

  lines.push('## Особенности, о которых стоит знать');
  lines.push('');
  lines.push(
    '- **Пелена отравления** (`fx-poison-veil.png`) намеренно полупрозрачна: альфа 40 из 255 задана в `src/art/effects.ts`. Поэтому для этого файла `hardEdges = false`.',
  );
  lines.push(
    '- **Слой декора комнаты** (`room-*-decor.png`) намеренно полупрозрачен: тени под мебелью рисуются мягкой альфой 20, 41 и 61, поэтому для слоя и листов с ним `hardEdges` = false. В игре слой кладётся поверх пола и поэтому полупрозрачность нужна.',
  );
  lines.push(
    '- **Оглушённый враг** не зависит от направления: `enemySprite(..., stunned)` рисует один и тот же спрайт, поэтому файлы `enemy-<вид>-<направление>-stunned-f0.png` содержат одинаковую картинку.',
  );
  lines.push(
    '- **Направление «left»** — зеркало «right»: в `src/art/sprites.ts` враг рисуется только вправо, зеркальная копия делается конвейером.',
  );
  lines.push(
    '- **Правило опорной точки**: кот, враг, предмет, обманка, эффект и иконка — центр по X и по Y; панель, кнопка, рамка шкалы и слои комнаты — левый верхний угол; листы кадров — левый верхний угол. Опорная точка указана в пикселях сетки.',
  );
  lines.push('');
  return `${lines.join('\n')}\n`;
}

await main();
