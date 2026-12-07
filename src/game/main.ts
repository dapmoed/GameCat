/**
 * Точка входа игры: создаёт приложение и запускает цикл.
 *
 * Сначала грузится пакет редизайна `art/redesign/`: без картинок комнат, кота
 * и врагов игру запускать нельзя. Пока файлы грузятся, на экране висит
 * табличка «Загрузка графики».
 */
import { App } from './app';
import { loadRedesignAssets } from '../redesign/loader';

/**
 * Показывает сообщение поверх поля.
 *
 * @param overlay слой экранов
 * @param text текст сообщения
 */
function showNotice(overlay: HTMLElement, text: string): void {
  const notice = document.createElement('div');
  notice.className = 'screen';
  notice.textContent = text;
  overlay.appendChild(notice);
}

async function boot(): Promise<void> {
  const canvas = document.getElementById('game') as HTMLCanvasElement | null;
  const overlay = document.getElementById('overlay');
  if (!canvas || !overlay) throw new Error('GameCat: не найдены холст или слой экранов');

  showNotice(overlay, 'Загрузка графики…');
  try {
    await loadRedesignAssets();
  } catch (error) {
    overlay.replaceChildren();
    showNotice(overlay, `Не удалось загрузить графику: ${(error as Error).message}`);
    throw error;
  }
  overlay.replaceChildren();

  const app = new App({ canvas, overlay });
  // Служебный крючок: скрипты проверки в браузере видят состояние партии.
  (window as unknown as { game: App }).game = app;
  app.start();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    void boot();
  });
} else {
  void boot();
}
