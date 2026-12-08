/**
 * Приёмка арта в настоящем Chrome: ключевые сцены на трёх размерах окна.
 *
 * Сцены ставятся прямо в состояние партии, симуляция замирает, а снимок
 * берётся с самого холста. Так проверяется именно то, что видит игрок:
 * спрайты, шкалы, экраны и их порядок слоёв.
 *
 * Список сцен — из приёмки шага 4: враг у мебели, враг возле шкал, обычная и
 * ядовитая мыши рядом, скрытый предмет среди обманок, бросок кота, попадание по
 * боссу, выбор улучшения и финальные экраны.
 */
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const root = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));
const shotsDir = path.join(root, 'shots', 'scenes');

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
 * Сцены приёмки.
 *
 * `code` выполняется в окне игры, где доступны `s` (состояние партии),
 * `app` (игра) и `enemy` (фабрика врага). `expect` — строка для отчёта.
 */
const SCENES = [
  {
    id: 'enemy-emerge',
    title: 'враг выходит из-под мебели',
    code:
      's.enemies = [' +
      'enemy(1, "mouse", 214, 214, { edge: { axis: "x", line: 220, side: -1, from: 100, to: 430 } }),' +
      'enemy(2, "cockroach", 94, 700, { edge: { axis: "y", line: 100, side: -1, from: 220, to: 960 } }),' +
      '];',
    expect: 'мышь под шкафом, таракан из-за полки',
  },
  {
    id: 'enemy-furniture',
    title: 'враг у мебели',
    // Враги стоят на полу перед мебелью: за её прямоугольниками слой
    // перекрывает их, и на снимке их не было бы видно.
    code: 's.enemies = [enemy(1, "mouse", 372, 330), enemy(2, "cockroach", 132, 860)];',
    expect: 'врагов 2',
  },
  {
    id: 'enemy-hud',
    title: 'враг возле шкал',
    // Ниже тумбы: над её краем мебель закрывает врага целиком.
    code: 's.enemies = [enemy(1, "mouse", 120, 262), enemy(2, "cockroach", 270, 264)];',
    expect: 'врагов 2',
  },
  {
    id: 'mice-pair',
    title: 'обычная и ядовитая мыши рядом',
    code: 's.enemies = [enemy(1, "mouse", 190, 620), enemy(2, "poisonMouse", 238, 620)];',
    expect: 'рядом 2 врага',
  },
  {
    id: 'hidden-item',
    title: 'скрытый предмет среди обманок',
    code: `s.items = [
      { id: 1, kind: "fish", room: "kitchen", x: 200, y: 620, appearsAt: 0, taken: false },
      { id: 2, kind: "milk", room: "kitchen", x: 300, y: 700, appearsAt: 0, taken: false },
    ];`,
    expect: 'предметов 2',
  },
  {
    id: 'cat-pounce',
    title: 'бросок кота',
    code: `
      s.enemies = [enemy(1, "mouse", 330, 468)];
      s.cat.currentTarget = 1;
      s.cat.lungePhase = "toTarget";
      s.cat.lungeTimer = 0.12;
    `,
    expect: 'поза toTarget',
  },
  {
    id: 'boss-hit',
    title: 'попадание по боссу',
    code: `
      s.enemies = [enemy(1, "rat", 320, 430, { hp: 3 })];
      s.cat.currentTarget = 1;
      s.cat.lungePhase = "bite";
      s.cat.biteTimer = 0.2;
      app.effects.push({ kind: "bite", until: s.time + 0.25, x: 320, y: 430 });
    `,
    expect: 'здоровье босса 3',
  },
  {
    id: 'upgrade',
    title: 'выбор улучшения',
    code: 's.phase = "upgrade";',
    expect: 'карточки улучшений',
  },
  {
    id: 'won',
    title: 'финальный экран победы',
    // Рекорд перед партией: у игрока его ещё нет, поэтому итог — новый рекорд.
    record: 0,
    code:
      's.phase = "won"; s.wave.number = 15; s.wave.killed = 23; s.wave.total = 23;' +
      ' s.stats.kills = 23; s.stats.enemyScore = 385;' +
      ' s.stats.itemsUsed = 14; s.stats.wavesCleared = 15; s.cat.health = 72; s.cat.hunger = 55;',
    expect: 'экран победы с очками',
  },
  {
    id: 'lost',
    title: 'финальный экран поражения',
    // Рекорд не задан: он остаётся от предыдущей сцены, поэтому итог рекорд
    // не побивает и метки «новый рекорд» на экране нет.
    code:
      's.phase = "lost"; s.wave.number = 3; s.wave.killed = 8; s.wave.total = 8;' +
      ' s.stats.kills = 8; s.stats.enemyScore = 80;' +
      ' s.stats.itemsUsed = 2; s.stats.wavesCleared = 2; s.cat.health = 0; s.cat.hunger = 18;' +
      ' s.stats.deathCause = "яд";',
    expect: 'экран поражения с очками',
  },
];

/** Готовит страницу: партия начата, симуляция замерла. */
async function prepare(page) {
  await page.goto(url.href, { waitUntil: 'load' });
  await page.waitForTimeout(400);

  // Пункт «Старт» нарисован на холсте: жмём по его прямоугольнику.
  const button = await page.evaluate(() => {
    const rect = window.game.screenOptionRectById('start');
    if (!rect) return null;
    const box = document.getElementById('game').getBoundingClientRect();
    const scale = box.width / 540;
    return {
      x: box.left + (rect.x + rect.w / 2) * scale,
      y: box.top + (rect.y + rect.h / 2) * scale,
    };
  });
  if (!button) throw new Error('на экране настроек нет пункта «Старт»');
  await page.mouse.click(button.x, button.y);
  await page.waitForTimeout(300);

  // Симуляция замирает: сцена должна остаться ровно такой, как её поставили.
  await page.evaluate(() => {
    window.game.advance = () => {};
  });
}

/** Ставит сцену и ждёт кадра. */
async function applyScene(page, scene) {
  await page.evaluate(
    ({ code, record }) => {
      const app = window.game;

      // Каждая сцена — отдельная партия: начинаем её штатным способом, чтобы
      // приложение сбросило итог прошлой партии и её счётчики. Иначе счёт
      // предыдущей сцены попадает в новую, а отметка о рекорде остаётся
      // от другой партии.
      app.newGame();
      if (typeof record === 'number') app.record = record;

      const s = app.state;

      const enemy = (id, kind, x, y, extra = {}) => ({
        id,
        kind,
        x,
        y,
        hp: 1,
        biteTimer: 0,
        stealTimer: 0,
        dirX: 1,
        dirY: 0,
        zigzagPhase: 0,
        stunUntil: 0,
        ...extra,
      });

      // Общее состояние сцены: кухня, кот в центре, пустое поле.
      s.phase = 'fight';
      s.wave.room = 'kitchen';
      s.wave.number = 1;
      s.wave.total = 9;
      s.enemies = [];
      s.items = [];
      s.projectiles = [];
      s.cat.x = 270;
      s.cat.y = 480;
      s.cat.currentTarget = null;
      s.cat.lungePhase = 'idle';
      app.effects.length = 0;

      // Справка о новом враге не должна висеть поверх сцены, и время стоит на
      // моменте блика: скрытый предмет виден только в момент блика.
      app.helpCard = null;
      app.helpUntil = 0;
      app.helpQueue = [];
      s.time = 3.05;

      // eslint-disable-next-line no-new-func
      new Function('s', 'app', 'enemy', code)(s, app, enemy);
    },
    { code: scene.code, record: scene.record },
  );
  await page.waitForTimeout(120);
}

/** Состояние после сцены: что должно быть видно на снимке. */
async function readState(page) {
  return page.evaluate(() => {
    const app = window.game;
    return {
      phase: app.state.phase,
      screen: app.screen.id,
      enemies: app.state.enemies.length,
      items: app.state.items.length,
      lungePhase: app.state.cat.lungePhase,
      hp: app.state.enemies[0] ? app.state.enemies[0].hp : null,
    };
  });
}

/** Профили окна: 1×, телефон и десктоп. */
const PROFILES = [
  { id: '1x', width: 540, height: 960, dpr: 1, mobile: false },
  { id: 'phone', width: 390, height: 844, dpr: 2, mobile: true },
  { id: 'desktop', width: 1280, height: 900, dpr: 1, mobile: false },
];

let failed = 0;

try {
  for (const profile of PROFILES) {
    const context = await browser.newContext({
      viewport: { width: profile.width, height: profile.height },
      deviceScaleFactor: profile.dpr,
      isMobile: profile.mobile,
      hasTouch: profile.mobile,
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await prepare(page);

    for (const scene of SCENES) {
      await applyScene(page, scene);
      const state = await readState(page);
      const file = path.join(shotsDir, `${profile.id}-${scene.id}.png`);
      await page.locator('#game').screenshot({ path: file });

      if (errors.length) failed += 1;
      console.log(
        `${profile.id.padEnd(7)} · ${scene.title}: экран «${state.screen}», ` +
          `${scene.expect}${errors.length ? ` · ошибок в консоли: ${errors.length}` : ''}`,
      );
    }

    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}

console.log('\nСцены приёмки:', shotsDir);
console.log(
  `Снимков: ${PROFILES.length * SCENES.length}, с ошибками в консоли: ${failed}`,
);
