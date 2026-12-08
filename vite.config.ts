import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';

/**
 * Базовый путь собранного сайта.
 *
 * По умолчанию путь пустой: сборка кладётся в корень домена. Для GitHub Pages
 * проект лежит в подпути `/GameCat/`, поэтому при публикации база задаётся
 * переменной окружения `GAME_CAT_BASE=/GameCat/`.
 */
const base = loadEnv('production', '.', '').GAME_CAT_BASE ?? '/';

export default defineConfig({
  base,
  build: {
    rollupOptions: {
      input: { sheet: 'sheet.html', game: 'index.html' },
    },
  },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
