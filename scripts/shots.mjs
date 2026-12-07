/**
 * Снимки листа образцов: страница на компьютере и на телефоне.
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

// Момент листа для снимка: сразу после кратного `SCREEN.itemGlintEvery`,
// чтобы блик на скрытых предметах был виден. Период берётся из конфигурации:
// если его подкрутят, снимок останется верным.
const screen = await server.ssrLoadModule('/src/config/screen.ts');
const SHOT_TIME = screen.SCREEN.itemGlintEvery + 0.1;

const url = new URL('/sheet.html', server.resolvedUrls.local[0]);
url.searchParams.set('t', String(SHOT_TIME));

const browser = await chromium.launch({ channel: 'chrome' });

try {
  const desktop = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1,
  });
  const desktopPage = await desktop.newPage();
  await desktopPage.goto(url.href, { waitUntil: 'load' });
  await desktopPage.waitForTimeout(400);
  await desktopPage.screenshot({
    path: path.join(shotsDir, 'sheet-desktop.png'),
    fullPage: true,
  });
  await desktop.close();

  const phone = await browser.newContext({
    viewport: { width: 360, height: 640 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const phonePage = await phone.newPage();
  await phonePage.goto(url.href, { waitUntil: 'load' });
  await phonePage.waitForTimeout(400);
  await phonePage.screenshot({
    path: path.join(shotsDir, 'sheet-phone.png'),
    fullPage: true,
  });
  await phone.close();

  console.log(`Снимки готовы: ${path.join(shotsDir, 'sheet-desktop.png')}`);
  console.log(`Снимки готовы: ${path.join(shotsDir, 'sheet-phone.png')}`);
} finally {
  await browser.close();
  await server.close();
}
