/**
 * Та же стратегия бота, но в настоящем браузере: жмём на врагов через
 * приложение, как это делает игрок.
 *
 * Если доля побед совпадает с прогоном в ядре (`npm run balance`), значит путь
 * «нажатие → бросок → еда» в браузере работает так же, как в ядре.
 */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const root = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));

const games = Number(process.argv[2] ?? 5);
const strategy = process.argv[3] ?? 'careful';

const server = await createServer({
  root,
  configFile: path.join(root, 'vite.config.ts'),
  server: { port: 0 },
  logLevel: 'warn',
});
await server.listen();

const url = new URL('/index.html', server.resolvedUrls.local[0]);
const browser = await chromium.launch({ channel: 'chrome' });

try {
  const context = await browser.newContext({ viewport: { width: 900, height: 900 } });
  const page = await context.newPage();
  await page.goto(url.href, { waitUntil: 'load' });

  const results = await page.evaluate(
    async ({ games, strategy }) => {
      const { botInput } = await import('/src/core/bot.ts');
      const app = window.game;
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const out = [];

      for (let game = 0; game < games; game++) {
        app.newGame();
        const start = performance.now();

        while (performance.now() - start < 60000) {
          const state = app.state;
          if (state.phase === 'won' || state.phase === 'lost') break;

          if (state.phase === 'upgrade') {
            await sleep(20);
            const offer = app.offer[0];
            if (offer) app.chooseUpgrade(offer.id);
            continue;
          }

          const action = botInput(state, strategy);
          if (action) {
            if (action.type === 'target') {
              const enemy = state.enemies.find((entry) => entry.id === action.enemyId);
              if (enemy) app.tap(enemy.x, enemy.y);
            } else if (action.type === 'item') {
              const item = state.items.find((entry) => entry.id === action.itemId);
              if (item) app.tap(item.x, item.y);
            } else if (action.type === 'ability') {
              if (action.kind === 'yell') app.tap(state.cat.x, state.cat.y);
              else if (action.kind === 'ball' && action.enemyId !== undefined) {
                const enemy = state.enemies.find((entry) => entry.id === action.enemyId);
                if (enemy) app.tap(enemy.x, enemy.y);
              }
            }
          }

          // Десять шагов ядра за кадр страницы: партия идёт быстрее.
          for (let i = 0; i < 10; i++) app.advance(1 / 60);
          await sleep(0);
        }

        out.push({
          outcome: app.state.phase,
          wave: app.state.wave.number,
          kills: app.state.stats.kills,
        });
      }
      return out;
    },
    { games, strategy },
  );

  const wins = results.filter((result) => result.outcome === 'won').length;
  console.log(`Стратегия «${strategy}», партий в браузере: ${results.length}`);
  console.log(`Побед: ${wins} (${Math.round((wins / results.length) * 100)} %)`);
  for (const result of results) {
    console.log(`  ${result.outcome}, волна ${result.wave}, съедено ${result.kills}`);
  }
} finally {
  await browser.close();
  await server.close();
}
