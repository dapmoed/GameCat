/**
 * Проверка игры в настоящем Chrome: меню настроек, пауза, мышь, касание и
 * размеры окна.
 *
 * Скрипт открывает игру в установленном Chrome, проверяет экран настроек
 * (пункты реагируют на нажатие мышью и касанием, значения видно и меняются),
 * начинает партию, жмёт на врага и проверяет, что кот отреагировал. Отдельно
 * проверяется, что кнопка паузы открывает меню настроек с пунктом «Вернуться»
 * и что смена сложности в паузе действует на идущую партию. В конце
 * проверяется, что поле целиком помещается в окно на четырёх размерах.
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

// Размеры кнопок шкал берём из того же конфига, который рисует игру: иначе
// проверка жала бы мимо кнопки паузы.
const screen = await server.ssrLoadModule('/src/config/screen.ts');

const url = new URL('/index.html', server.resolvedUrls.local[0]);
const browser = await chromium.launch({ channel: 'chrome' });

/**
 * Жмёт по пункту меню на экране.
 *
 * Экран рисуется на холсте, поэтому нажать нужно по холсту. Прямоугольник
 * пункта берётся у самой игры — из того же кода, который его рисует.
 *
 * @param page страница
 * @param id идентификатор пункта: `start`, `difficulty`, `sound`
 * @param useTouch жать касанием, а не мышью
 */
async function tapOption(page, id, useTouch) {
  const target = await page.evaluate((optionId) => {
    const rect = window.game.screenOptionRectById(optionId);
    if (!rect) return null;
    const box = document.getElementById('game').getBoundingClientRect();
    const scale = box.width / 540;
    return {
      x: box.left + (rect.x + rect.w / 2) * scale,
      y: box.top + (rect.y + rect.h / 2) * scale,
    };
  }, id);
  if (!target) return `на экране нет пункта «${id}»`;

  if (useTouch) await page.touchscreen.tap(target.x, target.y);
  else await page.mouse.click(target.x, target.y);
  await page.waitForTimeout(150);
  return null;
}

/** Показывает пункты экрана настроек: подпись и значение. */
async function readOptions(page) {
  return page.evaluate(() =>
    window.game.screen.options.map((option) => ({
      id: option.id,
      label: option.label,
      value: option.value,
    })),
  );
}

/** Текущие настройки игры. */
async function readSettings(page) {
  return page.evaluate(() => ({ ...window.game.settings }));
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

/**
 * Проверяет экран настроек на настоящем устройстве ввода.
 *
 * Пункты должны показывать значение и менять его по нажатию, а «Старт» —
 * начинать партию с выбранной сложностью.
 *
 * @param page страница
 * @param useTouch жать касанием, а не мышью
 * @param label как называть устройство ввода в отчёте
 */
async function checkSettingsMenu(page, useTouch, label) {
  const options = await readOptions(page);
  const ids = options.map((option) => option.id).join(', ');
  console.log(`${label}, пункты меню: ${ids}`);

  const before = await readSettings(page);
  const miss = await tapOption(page, 'difficulty', useTouch);
  if (miss) console.log(`${label}, сложность: ${miss}`);
  const afterDifficulty = await readSettings(page);
  console.log(
    `${label}, сложность: ${before.difficulty} → ${afterDifficulty.difficulty}` +
      (before.difficulty === afterDifficulty.difficulty ? ' — не изменилась' : ' — изменилась'),
  );

  const soundMiss = await tapOption(page, 'sound', useTouch);
  if (soundMiss) console.log(`${label}, звук: ${soundMiss}`);
  const afterSound = await readSettings(page);
  console.log(
    `${label}, звук: ${before.sound ? 'вкл' : 'выкл'} → ${afterSound.sound ? 'вкл' : 'выкл'}` +
      (before.sound === afterSound.sound ? ' — не изменился' : ' — изменился'),
  );

  // Значение сложности видно рядом с подписью — оно и есть «текущее значение».
  const shown = await readOptions(page);
  const difficultyOption = shown.find((option) => option.id === 'difficulty');
  const soundOption = shown.find((option) => option.id === 'sound');
  console.log(
    `${label}, на экране: сложность «${difficultyOption?.value ?? ''}», звук «${soundOption?.value ?? ''}»`,
  );

  const startMiss = await tapOption(page, 'start', useTouch);
  if (startMiss) console.log(`${label}, старт: ${startMiss}`);
  const started = await page.evaluate(() => ({
    phase: window.game.state.phase,
    difficulty: window.game.state.difficulty,
  }));
  console.log(
    `${label}, старт: фаза «${started.phase}», сложность партии «${started.difficulty}»` +
      (started.phase === 'menu' ? ' — партия не началась' : ''),
  );

  // Звук в меню выключили выше: за партию не должно прозвучать ни одного сигнала.
  await page.waitForTimeout(800);
  const played = await checkSound(page, `${label}, звук выключен`);
  console.log(
    played === 0 ? 'ни одного сигнала — звук заглушён' : 'сигналы прозвучали — звук не заглушён',
  );
}

/**
 * Проверяет финальный экран: «Ещё раз» начинает партию сразу, а «Настройки»
 * возвращают в меню настроек.
 *
 * @param page страница
 * @param useTouch жать касанием, а не мышью
 */
async function checkFinalScreen(page, useTouch) {
  // Готовим итоговое состояние, чтобы проверить элементы результата.
  await page.evaluate(() => {
    const app = window.game;
    app.state.phase = 'won';
    app.state.wave.number = 11;
    app.state.wave.room = 'attic';
    app.state.roomFound = 15;
    app.state.stats.kills = 23;
    app.state.stats.enemyScore = 270;
    app.state.stats.itemsUsed = 45;
    app.state.stats.wavesCleared = 3;
  });
  await page.waitForTimeout(150);

  // На экране итога — крупное число очков и разбивка по составляющим.
  const score = await page.evaluate(() => {
    const view = window.game.screen.score;
    if (!view) return null;
    return {
      total: view.total,
      lines: view.lines.map((line) => `${line.label}: ${line.value}`),
      record: view.record,
      isNewRecord: view.isNewRecord,
    };
  });
  console.log(
    'финальный экран, очки: ' +
      (score
        ? `итого ${score.total}, строки [${score.lines.join(', ')}], рекорд ${score.record}`
        : 'нет'),
  );

  const options = await readOptions(page);
  console.log(
    'финальный экран, пункты: ' +
      (options.map((option) => option.id).join(', ') || 'нет') +
      ', экран «' +
      (await page.evaluate(() => window.game.screen.id)) +
      '»',
  );

  // «Ещё раз» — главная кнопка экрана: новая партия идёт сразу.
  const button = await page.evaluate(() => {
    const rect = window.game.screenButtonRect();
    if (!rect) return null;
    const box = document.getElementById('game').getBoundingClientRect();
    const scale = box.width / 540;
    return {
      x: box.left + (rect.x + rect.w / 2) * scale,
      y: box.top + (rect.y + rect.h / 2) * scale,
    };
  });
  if (!button) {
    console.log('финальный экран: кнопки «Ещё раз» нет');
    return;
  }
  if (useTouch) await page.touchscreen.tap(button.x, button.y);
  else await page.mouse.click(button.x, button.y);
  await page.waitForTimeout(250);

  const again = await page.evaluate(() => ({
    phase: window.game.state.phase,
    difficulty: window.game.state.difficulty,
    screen: window.game.screen.id,
  }));
  console.log(
    `«Ещё раз»: фаза «${again.phase}», сложность «${again.difficulty}», экран «${again.screen}»` +
      (again.phase === 'menu' || again.screen === 'settings'
        ? ' — партия не началась сразу'
        : ' — партия пошла сразу'),
  );

  // В бою счёт виден на шкалах: он растёт, когда кот съедает врага, и не
  // уменьшается от урона. Итог на экране в бою не показывается.
  const scoreBefore = await page.evaluate(() => window.game.hudModel().score);
  await waitForEnemy(page);
  await tapFirstEnemy(page, useTouch);
  await page.waitForTimeout(1500);
  const inRun = await page.evaluate(() => ({
    hudScore: window.game.hudModel().score,
    final: window.game.screen.score,
    record: window.game.record,
    stored: window.localStorage.getItem('gamecat.record-hidden-items-v1'),
  }));
  console.log(
    `в бою: счёт на шкалах ${scoreBefore} → ${inRun.hudScore}, ` +
      `итог на экране ${inRun.final ? 'показан — нельзя' : 'не показан'}, ` +
      `рекорд ${inRun.record}, в хранилище ${inRun.stored ?? 'нет'}`,
  );

  // «Настройки» на финальном экране возвращают в меню настроек.
  await page.evaluate(() => {
    const app = window.game;
    app.state.phase = 'lost';
  });
  await page.waitForTimeout(150);
  const miss = await tapOption(page, 'settings', useTouch);
  if (miss) console.log('«Настройки»:', miss);
  const back = await page.evaluate(() => window.game.screen.id);
  console.log(`«Настройки»: экран «${back}»${back === 'settings' ? '' : ' — не открылся'}`);

  // Включаем звук обратно и начинаем партию: теперь сигналы должны звучать.
  await tapOption(page, 'sound', useTouch);
  const soundOn = await page.evaluate(() => window.game.settings.sound);
  console.log(`звук в меню настроек: ${soundOn ? 'включён' : 'выключен'}`);
  await tapOption(page, 'start', useTouch);

  // Ждём врага и жмём на него: так случается укус — и сигнал.
  await waitForEnemy(page);
  await tapFirstEnemy(page, useTouch);
  await page.waitForTimeout(1500);
  const played = await checkSound(page, 'звук включён');
  console.log(
    played > 0 ? 'сигналы играют' : 'сигналы не играют — звук включён, но молчит',
  );
}

/**
 * Проверяет обнуление рекорда: пункт «Сбросить рекорд» на экране итога стирает
 * рекорд, и счёт текущей партии его обратно не затирает.
 *
 * @param page страница
 * @param useTouch жать касанием, а не мышью
 */
async function checkRecordReset(page, useTouch) {
  // Если игра стоит в меню настроек, начинаем партию: рекорд обнуляют с
  // экрана итога, а он есть только у партии.
  const inMenu = await page.evaluate(() =>
    window.game.screen.options.some((option) => option.id === 'start'),
  );
  if (inMenu) await tapOption(page, 'start', useTouch);

  // Доводим партию до победы: на экране итога появляются счёт и рекорд.
  await page.evaluate(() => {
    const app = window.game;
    app.state.phase = 'won';
    app.state.wave.number = 11;
    app.state.wave.room = 'attic';
    app.state.roomFound = 15;
    app.state.stats.kills = 23;
    app.state.stats.enemyScore = 270;
    app.state.stats.itemsUsed = 45;
    app.state.stats.wavesCleared = 3;
  });
  await page.waitForTimeout(200);

  const miss = await tapOption(page, 'resetRecord', useTouch);
  if (miss) {
    console.log(`«Сбросить рекорд»: ${miss}`);
    return;
  }
  await page.waitForTimeout(300);

  const after = await page.evaluate(() => ({
    record: window.game.record,
    stored: window.localStorage.getItem('gamecat.record-hidden-items-v1'),
    options: window.game.screen.options.map((option) => option.id),
  }));
  console.log(
    `«Сбросить рекорд»: рекорд ${after.record}, в хранилище ${after.stored ?? 'нет'}, ` +
      `пункты «${after.options.join(', ')}»` +
      (after.record === 0 ? ' — обнулён' : ' — рекорд не обнулился'),
  );
}

/**
 * Проверяет, что выключенный звук действительно заглушает сигналы.
 *
 * Считаются только реально сыгранные сигналы, поэтому при выключенном звуке
 * счётчик обязан остаться нулевым, а при включённом — расти.
 *
 * @param page страница
 * @param label как называть устройство ввода в отчёте
 */
async function checkSound(page, label) {
  const played = await page.evaluate(() => window.game.soundsPlayed);
  console.log(`${label}, сигналов сыграно: ${played}`);
  return played;
}

/**
 * Жмёт на кнопку паузы в шкалах.
 *
 * @param page страница
 * @param useTouch жать касанием, а не мышью
 */
async function tapPause(page, useTouch) {
  const target = await page.evaluate((rect) => {
    const box = document.getElementById('game').getBoundingClientRect();
    const scale = box.width / 540;
    return {
      x: box.left + (rect.x + rect.w / 2) * scale,
      y: box.top + (rect.y + rect.h / 2) * scale,
    };
  }, screen.HUD.pause);

  if (useTouch) await page.touchscreen.tap(target.x, target.y);
  else await page.mouse.click(target.x, target.y);
  await page.waitForTimeout(150);
}

/**
 * Проверяет кнопку паузы: она открывает меню настроек, партия при этом стоит,
 * смена сложности действует на партию сразу, а «Вернуться» её продолжает.
 *
 * @param page страница
 * @param useTouch жать касанием, а не мышью
 * @param label как называть устройство ввода в отчёте
 */
async function checkPauseMenu(page, useTouch, label) {
  await tapPause(page, useTouch);

  const opened = await page.evaluate(() => ({
    screen: window.game.screen.id,
    options: window.game.screen.options.map((option) => ({
      id: option.id,
      label: option.label,
    })),
  }));
  const first = opened.options[0];
  console.log(
    `${label}, пауза: экран «${opened.screen}», первый пункт «${first?.label ?? ''}»` +
      (opened.screen === 'settings' && first?.id === 'resume'
        ? ' — открылось меню настроек'
        : ' — меню настроек не открылось'),
  );

  // Партия стоит: время не идёт, пока открыто меню.
  const timeBefore = await page.evaluate(() => window.game.state.time);
  await page.waitForTimeout(500);
  const timeAfter = await page.evaluate(() => window.game.state.time);
  console.log(
    `${label}, партия на паузе: время ${timeBefore.toFixed(2)} → ${timeAfter.toFixed(2)}` +
      (timeBefore === timeAfter ? ' — стоит' : ' — идёт'),
  );

  // Сложность, сменённая в паузе, действует на идущую партию сразу.
  const before = await page.evaluate(() => ({
    difficulty: window.game.state.difficulty,
    maxHealth: window.game.state.cat.maxHealth,
  }));
  const miss = await tapOption(page, 'difficulty', useTouch);
  if (miss) console.log(`${label}, сложность в паузе: ${miss}`);
  const after = await page.evaluate(() => ({
    difficulty: window.game.state.difficulty,
    maxHealth: window.game.state.cat.maxHealth,
    option: window.game.screen.options.find((option) => option.id === 'difficulty')?.value,
  }));
  console.log(
    `${label}, сложность в паузе: «${before.difficulty}» → «${after.difficulty}»,` +
      ` запас здоровья ${before.maxHealth} → ${after.maxHealth}` +
      (after.difficulty === before.difficulty ? ' — не изменилась' : ' — действует на партию'),
  );

  // «Вернуться» закрывает меню и снимает партию с паузы.
  const resumeMiss = await tapOption(page, 'resume', useTouch);
  if (resumeMiss) console.log(`${label}, «Вернуться»: ${resumeMiss}`);
  const resumed = await page.evaluate(() => ({
    screen: window.game.screen.id,
    time: window.game.state.time,
  }));
  await page.waitForTimeout(400);
  const later = await page.evaluate(() => window.game.state.time);
  console.log(
    `${label}, «Вернуться»: экран «${resumed.screen}», время ${resumed.time.toFixed(2)} → ${later.toFixed(2)}` +
      (resumed.screen === 'settings' ? ' — меню не закрылось' : ' — партия пошла'),
  );
}

try {
  // Мышь на экране компьютера.
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await desktop.newPage();
  await page.goto(url.href, { waitUntil: 'load' });
  await page.waitForTimeout(300);
  await checkSettingsMenu(page, false, 'мышь');
  await waitForEnemy(page);
  console.log('мышь, 1280×900:', await tapFirstEnemy(page, false));
  await checkPauseMenu(page, false, 'мышь');
  await checkFinalScreen(page, false);

  // Настройки переживают перезагрузку страницы.
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(300);
  const restored = await readSettings(page);
  const stored = await readOptions(page);
  console.log(
    'после перезагрузки: сложность «' +
      restored.difficulty +
      '», звук «' +
      (restored.sound ? 'вкл' : 'выкл') +
      '», на экране «' +
      (stored.find((option) => option.id === 'difficulty')?.value ?? '') +
      '»',
  );

  // Рекорд хранится в браузере: перезагрузка его не стирает.
  const record = await page.evaluate(() => ({
    record: window.game.record,
    stored: window.localStorage.getItem('gamecat.record-hidden-items-v1'),
  }));
  console.log(
    `после перезагрузки: рекорд ${record.record}, в хранилище ${record.stored ?? 'нет'}`,
  );

  await checkRecordReset(page, false);
  await desktop.close();

  // Касание на экране телефона.
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const phonePage = await phone.newPage();
  await phonePage.goto(url.href, { waitUntil: 'load' });
  await phonePage.waitForTimeout(300);
  await checkSettingsMenu(phonePage, true, 'касание');
  await waitForEnemy(phonePage);
  console.log('касание, 390×844:', await tapFirstEnemy(phonePage, true));
  await checkPauseMenu(phonePage, true, 'касание');
  await checkFinalScreen(phonePage, true);
  await checkRecordReset(phonePage, true);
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
