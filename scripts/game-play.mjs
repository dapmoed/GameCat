/**
 * Проверка партии в браузере: играем до победы и до поражения.
 *
 * Партия идёт быстро: страница сама жмёт на врагов и делает шаги ядра, поэтому
 * пятнадцать волн проходят за секунды. Скрипт смотрит, какие экраны игры
 * появляются, и снимает их.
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

/**
 * Играет партию в окне страницы: жмёт на врагов, выбирает улучшения и
 * сообщает, чем закончилось.
 */
async function play(page, { takeHit }) {
  return page.evaluate(
    async ({ takeHit }) => {
      const app = window.game;
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

      const seen = new Set();
      const start = performance.now();

      while (performance.now() - start < 120000) {
        const state = app.state;
        seen.add(state.phase);

        if (state.phase === 'won' || state.phase === 'lost') {
          return { outcome: state.phase, wave: state.wave.number, seen: [...seen] };
        }

        if (state.phase === 'upgrade') {
          await sleep(30);
          const offer = app.offer[0];
          if (offer) app.chooseUpgrade(offer.id);
          continue;
        }

        if (state.phase === 'menu') {
          app.newGame();
          continue;
        }

        const enemy = state.enemies[0];
        if (enemy) app.tap(enemy.x, enemy.y);
        else if (takeHit) {
          // Имитация промаха: кот должен пережить урон.
          app.tap(20, 900);
        }

        // Десять шагов ядра за один кадр страницы: партия идёт быстрее.
        for (let i = 0; i < 10; i++) app.advance(1 / 60);
        await sleep(0);
      }
      return { outcome: 'timeout', wave: app.state.wave.number, seen: [...seen] };
    },
    { takeHit },
  );
}

try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.goto(url.href, { waitUntil: 'load' });
  await page.waitForTimeout(300);

  const first = await play(page, { takeHit: false });
  console.log('Партия до конца:', JSON.stringify(first));
  const sounds = await page.evaluate(() => window.game.soundsPlayed);
  console.log('Сигналов сыграно:', sounds);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shotsDir, 'game-end.png') });

  // Победа: доводим партию до последней волны и зачищаем её.
  await page.evaluate(() => {
    const app = window.game;
    app.newGame();
    app.state.wave.number = 15;
    app.state.wave.room = 'attic';
    app.state.wave.bossSpawned = true;
    app.state.wave.spawned = app.state.wave.total;
    app.state.wave.eaten = app.state.wave.total;
    app.state.enemies = [];
    app.state.phase = 'fight';
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(shotsDir, 'game-won.png') });
  console.log('Исход после зачистки:', await page.evaluate(() => window.game.state.phase));

  // Вторая партия: кот получает урон и проигрывает.
  await page.evaluate(() => {
    window.game.newGame();
    window.game.state.cat.health = 1;
  });
  const second = await play(page, { takeHit: true });
  console.log('Партия с уроном:', JSON.stringify(second));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shotsDir, 'game-lost.png') });

  await context.close();
} finally {
  await browser.close();
  await server.close();
}
