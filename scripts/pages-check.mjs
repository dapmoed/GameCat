/**
 * Проверка собранного сайта из подпути: как его отдаст GitHub Pages.
 *
 * Скрипт сам собирает проект с базой `/GameCat/`, поднимает обычный
 * статический сервер над `dist/` и отдаёт сайт по адресу `/GameCat/`, как это
 * делает Pages для проекта. Игра открывается в настоящем Chrome: проверяется,
 * что картинки загрузились, партия началась, кот отреагировал на врага, а лист
 * образцов тоже открывается.
 */
import { createReadStream, existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import path from 'node:path';
import { build } from 'vite';
import { chromium } from 'playwright-core';

const root = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));
const dist = path.join(root, 'dist');
const prefix = '/GameCat/';

// Сборка с базой подпути: ровно то, что делает workflow публикации.
await build({
  root,
  configFile: path.join(root, 'vite.config.ts'),
  base: prefix,
  logLevel: 'warn',
});

if (!existsSync(dist)) {
  console.error('Нет папки dist — сборка не удалась');
  process.exit(1);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
};

/** Статический сервер: отдаёт `dist/` под префиксом `/GameCat/`. */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (!url.pathname.startsWith(prefix)) {
    res.writeHead(404).end('not found');
    return;
  }

  let file = path.join(dist, decodeURIComponent(url.pathname.slice(prefix.length)));
  if (file.endsWith('/')) file = path.join(file, 'index.html');
  if (!existsSync(file)) {
    res.writeHead(404).end('not found');
    return;
  }

  const info = await stat(file);
  if (info.isDirectory()) {
    file = path.join(file, 'index.html');
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});

await new Promise((resolve) => server.listen(0, resolve));
const base = `http://localhost:${server.address().port}${prefix}`;
const browser = await chromium.launch({ channel: 'chrome' });

/** Собирает отчёт по загруженным ресурсам: сколько картинок и не было ли ошибок. */
function watchResources(page) {
  const state = { failed: [], images: 0 };
  page.on('response', (response) => {
    if (response.status() >= 400) state.failed.push(`${response.status()} ${response.url()}`);
  });
  page.on('requestfailed', (request) => {
    state.failed.push(`не загрузился ${request.url()}`);
  });
  page.on('response', async (response) => {
    if (response.request().resourceType() === 'image') state.images += 1;
  });
  return state;
}

try {
  // Игра на компьютере.
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await desktop.newPage();
  const resources = watchResources(page);
  await page.goto(`${base}index.html`, { waitUntil: 'load' });
  await page.waitForTimeout(600);

  const menu = await page.evaluate(() => ({
    hasGame: Boolean(window.game),
    phase: window.game?.state.phase,
    canvas: (() => {
      const rect = document.getElementById('game').getBoundingClientRect();
      return { width: Math.round(rect.width), height: Math.round(rect.height) };
    })(),
  }));
  console.log('меню:', JSON.stringify(menu));

  // Начать партию: пункт «Старт» нарисован на холсте, поэтому жмём туда.
  const button = await page.evaluate(() => window.game.screenOptionRectById('start'));
  if (!button) {
    console.log('на первом экране нет пункта «Старт» — сборка старше этой версии игры');
    await desktop.close();
    server.close();
    await browser.close();
    process.exit(1);
  }
  const box = await page.evaluate(() => {
    const rect = document.getElementById('game').getBoundingClientRect();
    return { left: rect.left, top: rect.top, width: rect.width };
  });
  const scale = box.width / 540;
  await page.mouse.click(
    box.left + (button.x + button.w / 2) * scale,
    box.top + (button.y + button.h / 2) * scale,
  );
  await page.waitForTimeout(500);
  const started = await page.evaluate(() => window.game.state.phase);
  console.log('после нажатия «Старт», фаза:', started);

  // Дождаться врага и проверить реакцию кота.
  await page.waitForFunction(() => window.game.state.enemies.length > 0, null, { timeout: 20000 });
  const enemy = await page.evaluate(() => {
    const app = window.game;
    const target = app.state.enemies[0];
    const rect = document.getElementById('game').getBoundingClientRect();
    return { x: rect.left + target.x * (rect.width / 540), y: rect.top + target.y * (rect.width / 540) };
  });
  await page.mouse.click(enemy.x, enemy.y);
  await page.waitForTimeout(200);
  const reacted = await page.evaluate(() => {
    const app = window.game;
    return (
      app.state.cat.targetQueue.length > 0 ||
      app.state.cat.currentTarget !== null ||
      app.state.projectiles.length > 0
    );
  });
  console.log('кот отреагировал на врага:', reacted);
  await page.screenshot({ path: path.join(root, 'shots', 'pages-game.png') });
  console.log('картинок загружено:', resources.images);
  console.log('ошибок загрузки:', resources.failed.length ? resources.failed : 'нет');
  await desktop.close();

  // Лист образцов.
  const sheetPage = await browser.newPage();
  const sheetResources = watchResources(sheetPage);
  await sheetPage.goto(`${base}sheet.html`, { waitUntil: 'load' });
  await sheetPage.waitForTimeout(700);
  const sheet = await sheetPage.evaluate(() => {
    const canvas = document.getElementById('sheet');
    const ctx = canvas.getContext('2d');
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let painted = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) painted += 1;
    return { width: canvas.width, height: canvas.height, painted };
  });
  console.log('лист образцов:', JSON.stringify(sheet));
  console.log('ошибок загрузки листа:', sheetResources.failed.length ? sheetResources.failed : 'нет');
  await sheetPage.close();
} finally {
  await browser.close();
  server.close();
}
