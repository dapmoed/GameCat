/** Сквозная проверка поиска в Chrome реальными событиями мыши и касания. */
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const root = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));
const shots = path.join(root, 'shots', 'search');
await mkdir(shots, { recursive: true });
const server = await createServer({ root, configFile: path.join(root, 'vite.config.ts'), server: { port: 0 }, logLevel: 'warn' });
await server.listen();
const url = new URL('/index.html', server.resolvedUrls.local[0]);
const browser = await chromium.launch({ channel: 'chrome' });

async function state(page) {
  return page.evaluate(() => {
    const a = window.game, s = a.state;
    return { phase: s.phase, room: s.wave.room, found: s.roomFound, total: s.stats.itemsUsed,
      items: s.items.map(({ id, x, y, kind }) => ({ id, x, y, kind })),
      enemies: s.enemies.map(({ id, x, y }) => ({ id, x, y })),
      paused: a.paused, screen: a.screen.id, hud: a.hudModel(), time: s.time, buffs: s.cat.buffs.map(({ kind }) => kind) };
  });
}
async function point(page, x, y, touch) {
  const box = await page.locator('#game').boundingBox();
  if (!box) throw new Error('холст отсутствует');
  const cx = box.x + x * box.width / 540, cy = box.y + y * box.height / 960;
  if (touch) await page.touchscreen.tap(cx, cy); else await page.mouse.click(cx, cy);
}
async function option(page, id, touch) {
  const r = await page.evaluate((id) => window.game.screenOptionRectById(id), id);
  if (!r) throw new Error(`нет пункта ${id}`);
  await point(page, r.x + r.w / 2, r.y + r.h / 2, touch);
}
async function firstCard(page, touch) {
  const r = await page.evaluate(() => window.game.screenCardRect(0));
  if (!r) throw new Error('нет карточки улучшения');
  await point(page, r.x + r.w / 2, r.y + r.h / 2, touch);
}
async function play(viewport, touch) {
  const label = touch ? 'phone' : 'desktop';
  const context = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => { Date.now = () => 123456789; });
  await page.goto(url.href, { waitUntil: 'load' });
  await page.waitForFunction(() => window.game?.screen.id === 'settings');
  await option(page, 'start', touch);
  let collected = 0;
  let pausedAt14 = false;
  let sawBuff = false;
  let checkedRepeat = false;
  for (const room of ['kitchen', 'pantry', 'attic']) {
    await page.waitForFunction((name) => window.game.state.phase === 'fight' && window.game.state.wave.room === name, room, { timeout: 10000 });
    let s = await state(page);
    if (s.found !== 0 || s.total !== collected || s.items.length !== 15) throw new Error(`${label}: неверное начало ${room}: ${JSON.stringify(s)}`);
    await page.screenshot({ path: path.join(shots, `${label}-${room}.png`) });
    let attempts = 0;
    while (s.phase === 'fight' && attempts++ < 100) {
      if (!pausedAt14 && room === 'kitchen' && s.found === 14) {
        await point(page, 497, 29, touch);
        const before = await state(page);
        await page.waitForTimeout(300);
        const after = await state(page);
        if (!after.paused || after.total !== before.total || after.time !== before.time) throw new Error(`${label}: пауза не останавливает поиск`);
        await option(page, 'resume', touch);
        pausedAt14 = true;
      }
      const target = s.items[0];
      if (!target) throw new Error(`${label}: нет следующей вещи`);
      await point(page, target.x, target.y, touch);
      const next = await state(page);
      if (next.total === s.total) {
        // Враг может заслонять цель. Нажатие по видимому врагу даёт коту команду.
        for (const enemy of next.enemies) await point(page, enemy.x, enemy.y, touch);
        await page.waitForTimeout(250);
      } else {
        collected++;
        // Баффовые находки различаются по виду: мята, молоко и компас.
        const buffByKind = {
          'kitchen-mint': 'haste', 'kitchen-milk': 'full', 'kitchen-compass': 'doubleXp',
          'pantry-cinnamon': 'haste', 'pantry-jam': 'full', 'pantry-hourglass': 'doubleXp',
          'attic-mouse': 'haste', 'attic-honey': 'full', 'attic-telescope': 'doubleXp',
        };
        const buffKind = buffByKind[target.kind];
        if (buffKind) {
          if (!next.buffs.includes(buffKind)) throw new Error(`${label}: бафф не применился`);
          sawBuff = true;
        }
        if (!checkedRepeat && next.phase === 'fight') {
          await point(page, target.x, target.y, touch);
          if ((await state(page)).total !== collected) throw new Error(`${label}: повторный клик засчитан`);
          checkedRepeat = true;
        }
        if (next.total !== collected || next.hud.foundInRun !== collected) throw new Error(`${label}: расхождение счётчиков`);
      }
      s = await state(page);
    }
    if (attempts >= 100) throw new Error(`${label}: обязательная цель заблокирована в ${room}`);
    if (room !== 'attic') {
      if (s.phase !== 'upgrade' || s.found !== 15) throw new Error(`${label}: нет перехода после ${room}`);
      await firstCard(page, touch);
    } else if (s.phase !== 'won' || s.total !== 45) throw new Error(`${label}: нет победы 45/45`);
  }
  await page.screenshot({ path: path.join(shots, `${label}-won.png`) });
  const end = await state(page);
  const restart = await page.evaluate(() => window.game.screenButtonRect());
  await point(page, restart.x + restart.w / 2, restart.y + restart.h / 2, touch);
  const restarted = await state(page);
  if (restarted.room !== 'kitchen' || restarted.total !== 0) throw new Error(`${label}: рестарт не обнулил прогресс`);
  if (!sawBuff || !checkedRepeat) throw new Error(`${label}: не проверены бафф или повторное нажатие`);
  try { await page.waitForFunction(() => window.game.state.phase === 'fight', null, { timeout: 10000 }); }
  catch (error) { throw new Error(`${label}: рестарт не дошёл до боя: ${JSON.stringify(await state(page))}`, { cause: error }); }
  for (let i = 0; i < 3; i++) {
    const before = await state(page);
    const item = before.items[0];
    await point(page, item.x, item.y, touch);
    const after = await state(page);
    if (after.total !== before.total + 1) throw new Error(`${label}: подбор перед поражением не сработал`);
  }
  await page.evaluate(() => { window.game.state.cat.health = 1; window.game.state.cat.hunger = 0; });
  await page.waitForFunction(() => window.game.state.phase === 'lost', null, { timeout: 5000 });
  const lost = await state(page);
  const subtitle = await page.evaluate(() => window.game.screen.subtitle);
  if (lost.total !== 3 || !subtitle.includes('3/45')) throw new Error(`${label}: неверный итог поражения`);
  await page.screenshot({ path: path.join(shots, `${label}-lost.png`) });
  // Проверка порядка слоёв на том же Canvas: нападающий поверх вещи и враг за мебелью.
  const retry = await page.evaluate(() => window.game.screenButtonRect());
  await point(page, retry.x + retry.w / 2, retry.y + retry.h / 2, touch);
  await page.waitForFunction(() => window.game.state.phase === 'fight', null, { timeout: 10000 });
  const overlap = await page.evaluate(async () => {
    const { spawnEnemy } = await import('/src/core/enemies.ts');
    const app = window.game, s = app.state, item = s.items[0];
    app.advance = () => {};
    app.helpCard = null;
    app.helpQueue = [];
    s.enemies = [];
    s.cat.x = item.x; s.cat.y = item.y;
    const enemy = spawnEnemy(s, 'mouse', item.x, item.y);
    return { x: item.x, y: item.y, enemyId: enemy.id };
  });
  await point(page, overlap.x, overlap.y, touch);
  const front = await page.evaluate(() => ({ found: window.game.state.stats.itemsUsed, target: window.game.state.cat.currentTarget, queue: window.game.state.cat.targetQueue }));
  if (front.found !== 0 || (front.target !== overlap.enemyId && !front.queue.includes(overlap.enemyId))) throw new Error(`${label}: видимый враг не перехватил нажатие`);
  await page.evaluate(async ({ x, y }) => {
    const { spawnEnemy } = await import('/src/core/enemies.ts');
    const s = window.game.state;
    s.enemies = []; s.cat.x = 270; s.cat.y = 480; s.cat.currentTarget = null; s.cat.targetQueue = []; s.cat.lungePhase = 'idle';
    spawnEnemy(s, 'mouse', x, y);
  }, overlap);
  await point(page, overlap.x, overlap.y, touch);
  if ((await state(page)).total !== 1) throw new Error(`${label}: враг за мебелью заблокировал вещь`);
  const scoreBeforeMiss = await page.evaluate(() => window.game.hudModel().score);
  await point(page, 270, 650, touch);
  if ((await page.evaluate(() => window.game.hudModel().score)) !== scoreBeforeMiss) throw new Error(`${label}: промах изменил очки`);
  if (errors.length) throw new Error(`${label}: ошибки страницы ${errors.join('; ')}`);
  console.log(`${label}: победа ${end.total}/45, оба улучшения, пауза 14/15, бафф, повторный клик, поражение 3/45, перекрытия врагами, рестарт; ошибок страницы нет`);
  await context.close();
}
try {
  await play({ width: 1280, height: 900 }, false);
  await play({ width: 390, height: 844 }, true);
} finally { await browser.close(); await server.close(); }
