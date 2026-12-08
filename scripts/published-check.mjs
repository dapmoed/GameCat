/**
 * Приёмка опубликованной версии: игра открывается по публичной ссылке.
 *
 * Скрипт грузит сайт с GitHub Pages в настоящем Chrome, жмёт кнопку меню,
 * дожидается врага и проверяет, что кот отреагировал. Отдельно открывается
 * лист образцов. Так проверяется настоящий путь использования, а не только
 * ответ сервера.
 */
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'https://dapmoed.github.io/GameCat/';
const browser = await chromium.launch({ channel: 'chrome' });

/** Отчёт по загрузке: сколько картинок пришло и были ли ошибки. */
function watch(page) {
  const state = { images: 0, failed: [] };
  page.on('response', (response) => {
    if (response.request().resourceType() === 'image') state.images += 1;
    if (response.status() >= 400) state.failed.push(`${response.status()} ${response.url()}`);
  });
  page.on('requestfailed', (request) => state.failed.push(`не загрузился ${request.url()}`));
  return state;
}

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const resources = watch(page);

  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(900);

  const menu = await page.evaluate(() => ({
    hasGame: Boolean(window.game),
    phase: window.game?.state.phase,
  }));
  console.log('меню:', JSON.stringify(menu));

  // Нажать пункт «Старт» на холсте.
  const button = await page.evaluate(() => window.game.screenOptionRectById('start'));
  // На опубликованной версии до бэклога B3 такого пункта нет: об этом лучше
  // сказать прямо, чем упасть с «не может прочитать свойство null».
  if (!button) {
    console.log('на первом экране нет пункта «Старт» — опубликованная версия старше этой сборки');
    await context.close();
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
  await page.waitForTimeout(600);
  console.log('после нажатия, фаза:', await page.evaluate(() => window.game.state.phase));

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
  await page.screenshot({ path: 'shots/published-game.png' });
  console.log('картинок загружено:', resources.images);
  console.log('ошибок загрузки:', resources.failed.length ? resources.failed : 'нет');
  await context.close();

  // Лист образцов.
  const sheetPage = await browser.newPage();
  const sheetResources = watch(sheetPage);
  await sheetPage.goto(`${url.replace(/\/$/, '')}/sheet.html`, { waitUntil: 'load' });
  await sheetPage.waitForTimeout(1200);
  const sheet = await sheetPage.evaluate(() => {
    const canvas = document.getElementById('sheet');
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let painted = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) painted += 1;
    return { width: canvas.width, height: canvas.height, painted };
  });
  console.log('лист образцов:', JSON.stringify(sheet));
  console.log('ошибок загрузки листа:', sheetResources.failed.length ? sheetResources.failed : 'нет');
  await sheetPage.close();
} finally {
  await browser.close();
}
