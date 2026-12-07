/**
 * Проверка игры в настоящем Chrome: мышь, касание и размеры окна.
 *
 * Скрипт открывает игру в установленном Chrome, жмёт на врага мышью и
 * касанием и проверяет, что кот отреагировал. Отдельно проверяет, что поле
 * целиком помещается в окно на четырёх размерах.
 */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const root = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));

const server = await createServer({
  root,
  configFile: path.join(root, 'vite.config.ts'),
  server: { port: 0 },
  logLevel: 'warn',
});
await server.listen();

const url = new URL('/index.html', server.resolvedUrls.local[0]);
const browser = await chromium.launch({ channel: 'chrome' });

/**
 * Жмёт по главной кнопке текущего экрана.
 *
 * Экран рисуется на холсте, поэтому нажать нужно по холсту. Прямоугольник
 * кнопки берётся у самой игры — из того же кода, который её рисует.
 */
async function tapScreenButton(page, useTouch) {
  const target = await page.evaluate(() => {
    const rect = window.game.screenButtonRect();
    if (!rect) return null;
    const box = document.getElementById('game').getBoundingClientRect();
    const scale = box.width / 540;
    return {
      x: box.left + (rect.x + rect.w / 2) * scale,
      y: box.top + (rect.y + rect.h / 2) * scale,
    };
  });
  if (!target) return 'на экране нет кнопки';

  if (useTouch) await page.touchscreen.tap(target.x, target.y);
  else await page.mouse.click(target.x, target.y);
  await page.waitForTimeout(150);

  const started = await page.evaluate(() => window.game.state.phase !== 'menu');
  return started ? 'партия началась' : 'партия не началась';
}

/** Жмёт на первого врага и проверяет реакцию кота. */
async function tapFirstEnemy(page, useTouch) {
  const target = await page.evaluate(() => {
    const app = window.game;
    const enemy = app.state.enemies[0];
    if (!enemy) return null;
    const rect = document.getElementById('game').getBoundingClientRect();
    const scale = rect.width / 540;
    return { x: rect.left + enemy.x * scale, y: rect.top + enemy.y * scale };
  });
  if (!target) return 'врагов нет';

  if (useTouch) await page.touchscreen.tap(target.x, target.y);
  else await page.mouse.click(target.x, target.y);

  await page.waitForTimeout(120);
  const reacted = await page.evaluate(() => {
    const app = window.game;
    return (
      app.state.cat.targetQueue.length > 0 ||
      app.state.cat.currentTarget !== null ||
      app.state.projectiles.length > 0
    );
  });
  return reacted ? 'кот отреагировал' : 'реакции нет';
}

/** Ждёт первого врага: в начале волны идёт справка о новых врагах. */
async function waitForEnemy(page) {
  await page.waitForFunction(() => window.game.state.enemies.length > 0, null, { timeout: 20000 });
}

try {
  // Мышь на экране компьютера.
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await desktop.newPage();
  await page.goto(url.href, { waitUntil: 'load' });
  console.log('мышь, кнопка меню:', await tapScreenButton(page, false));
  await waitForEnemy(page);
  console.log('мышь, 1280×900:', await tapFirstEnemy(page, false));
  await desktop.close();

  // Касание на экране телефона.
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const phonePage = await phone.newPage();
  await phonePage.goto(url.href, { waitUntil: 'load' });
  console.log('касание, кнопка меню:', await tapScreenButton(phonePage, true));
  await waitForEnemy(phonePage);
  console.log('касание, 390×844:', await tapFirstEnemy(phonePage, true));
  await phone.close();

  // Поле помещается в окно на разных размерах.
  for (const size of [
    { width: 1920, height: 1080 },
    { width: 1280, height: 900 },
    { width: 390, height: 844 },
    { width: 360, height: 640 },
  ]) {
    const context = await browser.newContext({ viewport: size });
    const check = await context.newPage();
    await check.goto(url.href, { waitUntil: 'load' });
    await check.waitForTimeout(200);
    const box = await check.evaluate(() => {
      const rect = document.getElementById('game').getBoundingClientRect();
      return {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        ratio: rect.width / rect.height,
      };
    });
    const fits =
      box.left >= -1 &&
      box.top >= -1 &&
      box.width <= size.width + 1 &&
      box.height <= size.height + 1;
    const ratioOk = Math.abs(box.ratio - 540 / 960) < 0.01;
    console.log(
      `окно ${size.width}×${size.height}: поле ${Math.round(box.width)}×${Math.round(box.height)}` +
        ` — ${fits ? 'помещается' : 'не помещается'}, пропорции ${ratioOk ? 'верны' : 'нарушены'}`,
    );
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
