/**
 * Снимки игры: меню, бой и экран улучшения на компьютере и телефоне.
 *
 * Сервер Vite поднимается через его собственный API прямо здесь, поэтому
 * скрипт не оставляет процессов позади: сервер закрывается перед выходом.
 * Chrome берётся установленный в системе, а не скачанный.
 */
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const root = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));
const shotsDir = path.join(root, 'shots');

await mkdir(shotsDir, { recursive: true });

const server = await createServer({
  root,
  configFile: path.join(root, 'vite.config.ts'),
  server: { port: 0 },
  logLevel: 'warn',
});
await server.listen();

const url = new URL('/index.html', server.resolvedUrls.local[0]);
const browser = await chromium.launch({ channel: 'chrome' });

// Размеры кнопок шкал берём из того же конфига, который рисует игру.
const screen = await server.ssrLoadModule('/src/config/screen.ts');

/** Положение холста на странице и масштаб логических пикселей. */
async function canvasBox(page) {
  return page.evaluate(() => {
    const canvas = document.getElementById('game');
    const rect = canvas.getBoundingClientRect();
    return { left: rect.left, top: rect.top, width: rect.width, scale: rect.width / 540 };
  });
}

/**
 * Жмёт по холсту в логических координатах.
 *
 * Экраны рисуются на холсте, поэтому нажимать нужно по холсту, а не по
 * скрытой DOM-кнопке.
 */
async function tapLogical(page, x, y) {
  const box = await canvasBox(page);
  await page.mouse.click(box.left + x * box.scale, box.top + y * box.scale);
}

/**
 * Жмёт по пункту меню на экране.
 *
 * Прямоугольник берётся у самой игры: там же, где пункт рисуется, — так
 * нажатие гарантированно попадает в пункт, а не в его видимую часть.
 *
 * @param page страница
 * @param id идентификатор пункта: `start`, `difficulty`, `sound`
 * @param useTouch жать касанием, а не мышью
 */
async function tapOption(page, id, useTouch = false) {
  const target = await page.evaluate((optionId) => {
    const rect = window.game.screenOptionRectById(optionId);
    if (!rect) return null;
    return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
  }, id);
  if (!target) throw new Error(`на экране нет пункта «${id}»`);

  const box = await canvasBox(page);
  const x = box.left + target.x * box.scale;
  const y = box.top + target.y * box.scale;
  if (useTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

/** Жмёт по кнопке паузы в шкалах: она открывает меню настроек. */
async function tapPause(page) {
  const box = await canvasBox(page);
  const rect = screen.HUD.pause;
  await page.mouse.click(
    box.left + (rect.x + rect.w / 2) * box.scale,
    box.top + (rect.y + rect.h / 2) * box.scale,
  );
}

/** Жмёт по карточке улучшения на экране выбора. */
async function tapScreenCard(page, index) {
  const target = await page.evaluate((cardIndex) => {
    const rect = window.game.screenCardRect(cardIndex);
    if (!rect) return null;
    return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
  }, index);
  if (!target) throw new Error(`на экране нет карточки ${index}`);
  await tapLogical(page, target.x, target.y);
}

/** Состояние партии из окна игры. */
async function readState(page) {
  return page.evaluate(() => {
    const app = window.game;
    return {
      phase: app.state.phase,
      wave: app.state.wave.number,
      enemies: app.state.enemies.map((enemy) => ({ id: enemy.id, x: enemy.x, y: enemy.y })),
      items: app.state.items.map((item) => ({ id: item.id, x: item.x, y: item.y })),
    };
  });
}

/** Нажимает на врага в логических координатах. */
async function tapEnemy(page, box, enemy) {
  await page.mouse.click(box.left + enemy.x * box.scale, box.top + enemy.y * box.scale);
}

try {
  const desktop = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await desktop.newPage();
  await page.goto(url.href, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  // Первый экран игры — меню настроек.
  await page.screenshot({ path: path.join(shotsDir, 'game-menu.png') });

  // Переключить сложность, чтобы было видно значение пункта.
  await tapOption(page, 'difficulty');
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(shotsDir, 'game-settings.png') });

  // Начать партию и повоесить: экран волны, справка о врагах, затем бой.
  await tapOption(page, 'start');
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(shotsDir, 'game-wave.png') });

  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(shotsDir, 'game-help.png') });

  await page.waitForFunction(() => window.game.state.enemies.length > 0, null, { timeout: 20000 });
  const box = await canvasBox(page);
  for (let i = 0; i < 6; i++) {
    const state = await readState(page);
    const enemy = state.enemies[0];
    if (enemy) await tapEnemy(page, box, enemy);
    await page.waitForTimeout(700);
  }
  await page.screenshot({ path: path.join(shotsDir, 'game-fight.png') });

  // Пауза открывает меню настроек: там вместо «Старт» пункт «Вернуться».
  await tapPause(page);
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(shotsDir, 'game-pause.png') });
  await tapOption(page, 'resume');
  await page.waitForTimeout(250);

  // Собираем все находки через реальные нажатия на холст.
  for (let i = 0; i < 15; i++) {
    const state = await readState(page);
    if (state.phase !== 'fight') break;
    const item = state.items[0];
    if (!item) throw new Error('находки закончились до перехода');
    await tapLogical(page, item.x, item.y);
    await page.waitForTimeout(100);
  }
  if ((await readState(page)).phase !== 'upgrade') throw new Error('нет экрана улучшения');
  await page.screenshot({ path: path.join(shotsDir, 'game-upgrade.png') });

  // Выбрать улучшение: карточка на холсте должна принимать нажатие.
  await tapScreenCard(page, 0);
  await page.waitForTimeout(600);
  const afterUpgrade = await readState(page);
  console.log('после выбора улучшения: фаза', afterUpgrade.phase, 'комната кладовая');
  await page.screenshot({ path: path.join(shotsDir, 'game-wave2.png') });
  await desktop.close();

  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const phonePage = await phone.newPage();
  await phonePage.goto(url.href, { waitUntil: 'load' });
  await phonePage.waitForTimeout(400);
  await phonePage.screenshot({ path: path.join(shotsDir, 'game-phone-menu.png') });
  await tapOption(phonePage, 'start', true);
  await phonePage.waitForTimeout(2200);
  await phonePage.screenshot({ path: path.join(shotsDir, 'game-phone-fight.png') });
  await phone.close();
} finally {
  await browser.close();
  await server.close();
}

console.log('Снимки игры готовы:', shotsDir);
