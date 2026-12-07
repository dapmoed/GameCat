/**
 * Точка входа игры: создаёт приложение и запускает цикл.
 */
import { App } from './app';

function boot(): void {
  const canvas = document.getElementById('game') as HTMLCanvasElement | null;
  const overlay = document.getElementById('overlay');
  if (!canvas || !overlay) throw new Error('GameCat: не найдены холст или слой экранов');

  const app = new App({ canvas, overlay });
  // Служебный крючок: скрипты проверки в браузере видят состояние партии.
  (window as unknown as { game: App }).game = app;
  app.start();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
