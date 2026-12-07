import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: {
    rollupOptions: {
      input: { sheet: 'sheet.html', game: 'index.html' },
    },
  },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
