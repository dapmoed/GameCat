/**
 * Скрипт баланса: собирает ядро игры и запускает прогон стратегий.
 *
 * Запуск: `npm run balance -- --seeds 50`.
 */
import { build } from 'vite';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'node_modules', '.cache', 'gamecat-balance');

await build({
  root,
  configFile: false,
  logLevel: 'warn',
  build: {
    outDir,
    emptyOutDir: true,
    minify: false,
    target: 'node24',
    lib: {
      entry: path.join(root, 'src/core/balance-cli.ts'),
      formats: ['es'],
      fileName: 'balance',
    },
  },
});

const bundle = path.join(outDir, 'balance.js');
const module = await import(pathToFileURL(bundle).href);
await module.main(process.argv.slice(2));
