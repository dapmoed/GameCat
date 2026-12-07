/**
 * Хук загрузки TypeScript-модулей для Node.
 *
 * Арт-слой лежит в `src/art/*.ts` — это обычные ESM-модули с типами, которые
 * Node умеет снимать сам (`--experimental-strip-types` включён по умолчанию
 * с Node 23.6). Единственное, чего не хватает, — разрешение импортов без
 * расширения: в TypeScript принято писать `from './pixel'`, а Node требует
 * явный путь.
 *
 * Хук ничего не меняет в коде: он только дописывает `.ts` к относительным
 * импортам, которых не нашлось как есть. Поэтому выгрузка всегда берёт свежий
 * код из репозитория, без отдельного шага сборки.
 */
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

/** Расширения, которые пробуем подставить к относительному импорту. */
const CANDIDATES = ['.ts', '.mjs', '.js'];

/**
 * Ставит хук разрешения импортов.
 *
 * @returns {void}
 */
export function installTsLoader() {
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.startsWith('.') || specifier.startsWith('/')) {
        const parentDir = context.parentURL
          ? path.dirname(fileURLToPath(context.parentURL))
          : process.cwd();
        const base = path.resolve(parentDir, specifier);
        for (const extension of CANDIDATES) {
          const candidate = base + extension;
          if (existsSync(candidate)) {
            return { url: pathToFileURL(candidate).href, shortCircuit: true };
          }
        }
        const indexFile = path.join(base, `index${CANDIDATES[0]}`);
        if (existsSync(indexFile)) {
          return { url: pathToFileURL(indexFile).href, shortCircuit: true };
        }
      }
      return nextResolve(specifier, context);
    },
  });
}
