# GameCat, этап 0: подготовка ресурсов — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Собрать всё, что нужно до написания игровой логики: каркас проекта, таблицы данных, спрайты кота, врагов, комнат и предметов, звуки — и страницу «лист образцов», на которой пользователь смотрит внешность и слушает звуки.

**Architecture:** Проект на TypeScript и Vite. Данные игры лежат в `src/config/` и не зависят от браузера. Спрайты — функции рисования в `src/render/`, которые принимают минимальный тип контекста `DrawCtx` и рисуют в локальных координатах с центром в (0, 0); расположение и поворот делает вызывающий код. Звуки — функции, возвращающие массив сэмплов. Тесты проверяют данные и размеры спрайтов без браузера; внешний вид проверяется на странице `sheet.html` и по снимкам из Chrome.

**Tech Stack:** TypeScript, Vite, Vitest, Canvas 2D, WebAudio; `playwright-core` для снимков через установленный Google Chrome.

**Spec:** `docs/superpowers/specs/2026-12-06-gamecat-design.md`

## Global Constraints

- Язык интерфейса, текстов и коммитов — русский.
- В браузере нет сторонних библиотек. Зависимости только для разработки: `typescript`, `vite`, `vitest`, `playwright-core`.
- Внешних файлов с графикой и звуком нет.
- Логический экран 540×960, кот в точке (270, 480).
- Все числа игры лежат в `src/config/`; в отрисовке чисел из дизайна нет.
- Спрайты используют только заливки, обводки и пути: без градиентов и картинок.
- Node ≥ 24 (установлен 26.10.0).
- Один коммит на задачу.

## Review Focus

- Экран с высокой плотностью пикселей: спрайты размыты → задача 0.8, тест `fitCanvas` и снимок с DPR 2.
- Узкое окно телефона 360×640: лист образцов не помещается → задача 0.8, снимок 360×640.
- Дальтонизм: ядовитый враг не отличим от съедобного по цвету → задача 0.4, тест «у ядовитых есть значок черепа».
- Спрайт вылезает за свою область и закрывает соседей → задачи 0.3–0.6, тесты границ.
- Звук с щелчком, слишком громкий или пустой → задача 0.7, тест звуков.

---

### Task 0.1: Каркас проекта и таблицы данных

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`
- Create: `src/config/screen.ts`, `src/config/rooms.ts`, `src/config/cat.ts`, `src/config/enemies.ts`, `src/config/waves.ts`, `src/config/upgrades.ts`, `src/config/items.ts`
- Test: `tests/config/tables.test.ts`

**Interfaces:**
- Consumes: ничего.
- Produces:
  - `screen.ts`: `SCREEN` с полями `width`, `height`, `catX`, `catY`, `biteRadius`, `itemRadius`, `itemHitRadius`, `itemGlintEvery`.
  - `rooms.ts`: `type RoomId = 'kitchen' | 'pantry' | 'attic'`; `ROOM_IDS: readonly RoomId[]`; `ROOM_NAMES: Record<RoomId, string>`.
  - `cat.ts`: `type CatAge = 'kitten' | 'teen' | 'adult' | 'senior'`; `STAGE_ORDER: readonly CatAge[]`; `CAT` с полями `maxHealth`, `maxHunger`, `hungerDrain`, `starveDamage`, `lungeSpeed`, `returnSpeed`, `biteTime`, `lungeMaxTime`, `queueSize`, `minActionDelay`, `stageHeal`, `poisonHungerMultiplier`, `xpThresholds: { teen; adult; senior }`.
  - `enemies.ts`: `type EnemyKind` из восьми значений: `'mouse' | 'cockroach' | 'poisonMouse' | 'poisonCockroach' | 'boostMouse' | 'fullCockroach' | 'goldMouse' | 'rat'`; `type BuffKind = 'haste' | 'full' | 'doubleXp'`; `ENEMY_KINDS: readonly EnemyKind[]`; `interface EnemyDef { name; speed; radius; hits; bite: { damage; every } | null; steal: { hunger; every } | null; eat: { hunger; xp }; poison: { damage; duration } | null; buff: { kind: BuffKind; duration; strength } | null }`; `ENEMIES: Record<EnemyKind, EnemyDef>`. `strength` — множитель эффекта: у мыши-разгона 1,5 (скорость броска ×1,5), у остальных 1.
  - `waves.ts`: `WAVES` с полями `total`, `rooms: readonly { id: RoomId; from; to }[]`, `enemyCount(n)`, `spawnInterval(n)`, `speedMultiplier(n)`, `mix: Record<RoomId, { mouse; cockroach; poison }>`, `poisonFromWave`, `buffFromWave`, `buffShare`, `boss: { wave; afterShare; kind: EnemyKind }`.
  - `upgrades.ts`: `interface UpgradeDef { id; name; description; maxLevel; minAge: CatAge }`; `UPGRADES: readonly UpgradeDef[]`. Идентификаторы: `health`, `stomach`, `paws`, `hide`, `gut`, `sense`, `luck`, `accuracy`, `voice`, `laser`.
  - `items.ts`: `type ItemKind` из девяти значений: `'fish' | 'milk' | 'catnip' | 'vitamin' | 'cheese' | 'driedFish' | 'valerian' | 'sausage' | 'sourCream'`; `interface ItemDef { kind: ItemKind; name; rooms: readonly RoomId[]; hunger; health; buff: { kind: BuffKind; duration; strength } | null }`; `ITEMS: readonly ItemDef[]`. У кошачьей мяты `strength` равен 2 (скорость броска ×2), у валерьянки — 1.

- [ ] **Шаг 1: Создать каркас проекта**

```bash
npm init -y
npm install -D typescript vite vitest playwright-core
```

В `package.json` поставить `"type": "module"`, `"private": true` и скрипты:

```json
"scripts": {
  "dev": "vite",
  "build": "tsc --noEmit && vite build",
  "preview": "vite preview",
  "test": "vitest run",
  "typecheck": "tsc --noEmit"
}
```

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true
  },
  "include": ["src", "tests", "vite.config.ts"]
}
```

`vite.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
```

`.gitignore`:

```
node_modules/
dist/
coverage/
shots/
.DS_Store
*.log
```

Проверка: `npx tsc --version && npx vite --version && npx vitest --version` печатают версии.

- [ ] **Шаг 2: Написать падающий тест таблиц**

`tests/config/tables.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { SCREEN } from '../../src/config/screen';
import { ROOM_IDS } from '../../src/config/rooms';
import { CAT, STAGE_ORDER } from '../../src/config/cat';
import { ENEMIES, ENEMY_KINDS } from '../../src/config/enemies';
import { WAVES } from '../../src/config/waves';
import { UPGRADES } from '../../src/config/upgrades';
import { ITEMS } from '../../src/config/items';

describe('экран', () => {
  it('портретный 540×960, кот в центре', () => {
    expect([SCREEN.width, SCREEN.height]).toEqual([540, 960]);
    expect([SCREEN.catX, SCREEN.catY]).toEqual([270, 480]);
  });
});

describe('возраст кота', () => {
  it('четыре этапа по порядку', () => {
    expect(STAGE_ORDER).toEqual(['kitten', 'teen', 'adult', 'senior']);
  });

  it('пороги опыта растут', () => {
    const t = CAT.xpThresholds;
    expect(t.teen).toBeGreaterThan(0);
    expect(t.adult).toBeGreaterThan(t.teen);
    expect(t.senior).toBeGreaterThan(t.adult);
  });
});

describe('враги', () => {
  it('восемь типов', () => {
    expect(ENEMY_KINDS).toHaveLength(8);
    expect(new Set(ENEMY_KINDS).size).toBe(8);
  });

  it('мышь и таракан съедобны и кусают', () => {
    for (const kind of ['mouse', 'cockroach'] as const) {
      expect(ENEMIES[kind].eat.hunger).toBeGreaterThan(0);
      expect(ENEMIES[kind].eat.xp).toBeGreaterThan(0);
      expect(ENEMIES[kind].bite?.damage).toBeGreaterThan(0);
      expect(ENEMIES[kind].poison).toBeNull();
      expect(ENEMIES[kind].steal).toBeNull();
    }
  });

  it('ядовитые не кусают, а воруют сытость и отравляют при съедании', () => {
    for (const kind of ['poisonMouse', 'poisonCockroach'] as const) {
      expect(ENEMIES[kind].bite).toBeNull();
      expect(ENEMIES[kind].steal?.hunger).toBeGreaterThan(0);
      expect(ENEMIES[kind].poison?.damage).toBeGreaterThan(0);
      expect(ENEMIES[kind].poison?.duration).toBeGreaterThan(0);
    }
  });

  it('трое врагов дают бафф', () => {
    expect(ENEMIES.boostMouse.buff?.kind).toBe('haste');
    expect(ENEMIES.fullCockroach.buff?.kind).toBe('full');
    expect(ENEMIES.goldMouse.buff?.kind).toBe('doubleXp');
  });

  it('только крысе нужно пять попаданий', () => {
    expect(ENEMIES.rat.hits).toBe(5);
    for (const kind of ENEMY_KINDS) {
      if (kind !== 'rat') expect(ENEMIES[kind].hits).toBe(1);
    }
  });

  it('таракан быстрее мыши', () => {
    expect(ENEMIES.cockroach.speed).toBeGreaterThan(ENEMIES.mouse.speed);
  });
});

describe('волны', () => {
  it('15 волн, три комнаты по пять', () => {
    expect(WAVES.total).toBe(15);
    expect(WAVES.rooms.map((r) => [r.id, r.from, r.to])).toEqual([
      ['kitchen', 1, 5],
      ['pantry', 6, 10],
      ['attic', 11, 15],
    ]);
  });

  it('число врагов растёт с волной', () => {
    expect(Number.isInteger(WAVES.enemyCount(1))).toBe(true);
    for (let n = 2; n <= WAVES.total; n++) {
      expect(WAVES.enemyCount(n)).toBeGreaterThan(WAVES.enemyCount(n - 1));
    }
  });

  it('интервал появления уменьшается', () => {
    for (let n = 2; n <= WAVES.total; n++) {
      expect(WAVES.spawnInterval(n)).toBeLessThan(WAVES.spawnInterval(n - 1));
    }
  });

  it('скорость растёт с волной', () => {
    expect(WAVES.speedMultiplier(1)).toBe(1);
    for (let n = 2; n <= WAVES.total; n++) {
      expect(WAVES.speedMultiplier(n)).toBeGreaterThan(WAVES.speedMultiplier(n - 1));
    }
  });

  it('состав комнат в сумме даёт 100 %', () => {
    for (const id of ROOM_IDS) {
      const m = WAVES.mix[id];
      expect(m.mouse + m.cockroach + m.poison).toBe(100);
    }
  });

  it('ядовитые появляются с третьей волны, баффы — со второй', () => {
    expect(WAVES.poisonFromWave).toBe(3);
    expect(WAVES.buffFromWave).toBe(2);
    expect(WAVES.buffShare).toBeGreaterThan(0);
    expect(WAVES.buffShare).toBeLessThan(1);
  });

  it('крыса выходит на 15-й волне', () => {
    expect(WAVES.boss.wave).toBe(15);
    expect(WAVES.boss.kind).toBe('rat');
    expect(WAVES.boss.afterShare).toBeGreaterThan(0);
    expect(WAVES.boss.afterShare).toBeLessThan(1);
  });
});

describe('улучшения', () => {
  it('десять улучшений с уникальными id, от 1 до 5 уровней', () => {
    expect(UPGRADES).toHaveLength(10);
    expect(new Set(UPGRADES.map((u) => u.id)).size).toBe(10);
    for (const u of UPGRADES) {
      expect(u.maxLevel).toBeGreaterThanOrEqual(1);
      expect(u.maxLevel).toBeLessThanOrEqual(5);
      expect(STAGE_ORDER).toContain(u.minAge);
    }
  });

  it('способности открываются по возрасту', () => {
    const byId = new Map(UPGRADES.map((u) => [u.id, u]));
    expect(byId.get('accuracy')?.minAge).toBe('teen');
    expect(byId.get('voice')?.minAge).toBe('adult');
    expect(byId.get('laser')?.minAge).toBe('senior');
  });
});

describe('скрытые предметы', () => {
  it('девять видов, каждый лежит в существующей комнате', () => {
    expect(ITEMS).toHaveLength(9);
    expect(new Set(ITEMS.map((i) => i.kind)).size).toBe(9);
    for (const item of ITEMS) {
      expect(item.rooms.length).toBeGreaterThan(0);
      for (const room of item.rooms) expect(ROOM_IDS).toContain(room);
    }
  });

  it('в каждой комнате есть еда и есть лечение или бафф', () => {
    for (const room of ROOM_IDS) {
      const local = ITEMS.filter((i) => i.rooms.includes(room));
      expect(local.some((i) => i.hunger > 0)).toBe(true);
      expect(local.some((i) => i.health > 0 || i.buff !== null)).toBe(true);
    }
  });
});
```

- [ ] **Шаг 3: Запустить тест — должен упасть**

Run: `npm test`
Expected: FAIL, модули `src/config/*` не найдены.

- [ ] **Шаг 4: Реализовать таблицы в `src/config/`**

Значения взять из дизайна, разделы 6.2–6.7, один в один. Тест выше фиксирует структуру и решения пользователя; числа баланса он не фиксирует, чтобы их можно было подбирать прогоном бота. Поля, которых нет в дизайне: `radius` у врагов (половина ширины спрайта) и `ROOM_NAMES` (названия комнат по-русски: «Кухня», «Кладовая», «Чердак»).

- [ ] **Шаг 5: Запустить тесты и проверку типов**

Run: `npm test && npm run typecheck`
Expected: все тесты PASS, ошибок типов нет.

- [ ] **Шаг 6: Коммит**

```bash
git add -A
git commit -m "Каркас проекта и таблицы данных"
```

---

### Task 0.2: Палитра и записывающий контекст для тестов

**Files:**
- Create: `src/config/palette.ts`, `src/render/draw.ts`
- Test: `tests/helpers/recorder.ts`, `tests/render/recorder.test.ts`, `tests/config/palette.test.ts`

**Interfaces:**
- Consumes: ничего.
- Produces:
  - `draw.ts`: `export type DrawCtx = Pick<CanvasRenderingContext2D, 'save' | 'restore' | 'translate' | 'rotate' | 'scale' | 'beginPath' | 'closePath' | 'moveTo' | 'lineTo' | 'quadraticCurveTo' | 'bezierCurveTo' | 'arc' | 'ellipse' | 'rect' | 'roundRect' | 'fill' | 'stroke' | 'fillRect' | 'strokeRect' | 'clearRect' | 'clip' | 'fillText' | 'strokeText' | 'measureText' | 'setLineDash' | 'fillStyle' | 'strokeStyle' | 'lineWidth' | 'lineCap' | 'lineJoin' | 'lineDashOffset' | 'globalAlpha' | 'globalCompositeOperation' | 'font' | 'textAlign' | 'textBaseline' | 'shadowColor' | 'shadowBlur' | 'shadowOffsetX' | 'shadowOffsetY'>`; `export const TAU = Math.PI * 2`.
  - `palette.ts`: `PALETTE` с группами `cat` (`fur`, `stripe`, `belly`, `nose`, `eye`, `pupil`), `enemies` (`mouse`, `cockroach`, `poison`, `boost`, `full`, `gold`, `rat`), `badges` (`skull`, `bolt`, `glow`), `rooms` (по `RoomId`: `floor`, `floorAlt`, `line`, `wall`), `items` (`glint`), `hud` (`health`, `hunger`, `xp`, `text`, `panel`), `effects` (`bite`, `poison`, `buff`, `miss`). Все значения — строки `#rrggbb`.
  - `tests/helpers/recorder.ts`: `interface Bounds { minX; maxX; minY; maxY }`; `interface Recorder { ctx: DrawCtx; bounds(): Bounds | null; fills: string[]; hasNaN: boolean }`; `createRecorder(): Recorder`.

- [ ] **Шаг 1: Написать падающие тесты**

`tests/render/recorder.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { createRecorder } from '../helpers/recorder';

describe('записывающий контекст', () => {
  it('без рисования границ нет', () => {
    expect(createRecorder().bounds()).toBeNull();
  });

  it('учитывает перенос', () => {
    const r = createRecorder();
    r.ctx.translate(100, 50);
    r.ctx.beginPath();
    r.ctx.arc(0, 0, 10, 0, Math.PI * 2);
    expect(r.bounds()).toEqual({ minX: 90, maxX: 110, minY: 40, maxY: 60 });
  });

  it('учитывает масштаб', () => {
    const r = createRecorder();
    r.ctx.scale(2, 2);
    r.ctx.beginPath();
    r.ctx.arc(0, 0, 10, 0, Math.PI * 2);
    expect(r.bounds()).toEqual({ minX: -20, maxX: 20, minY: -20, maxY: 20 });
  });

  it('учитывает поворот на 90°', () => {
    const r = createRecorder();
    r.ctx.rotate(Math.PI / 2);
    r.ctx.beginPath();
    r.ctx.moveTo(10, 0);
    r.ctx.lineTo(10, 0);
    const b = r.bounds();
    expect(b?.maxX).toBeCloseTo(0);
    expect(b?.maxY).toBeCloseTo(10);
  });

  it('restore возвращает прежнее преобразование', () => {
    const r = createRecorder();
    r.ctx.save();
    r.ctx.translate(100, 0);
    r.ctx.restore();
    r.ctx.beginPath();
    r.ctx.arc(0, 0, 5, 0, Math.PI * 2);
    expect(r.bounds()).toEqual({ minX: -5, maxX: 5, minY: -5, maxY: 5 });
  });

  it('запоминает цвет каждой заливки', () => {
    const r = createRecorder();
    r.ctx.fillStyle = '#ff0000';
    r.ctx.fillRect(0, 0, 10, 10);
    r.ctx.fillStyle = '#00ff00';
    r.ctx.fill();
    expect(r.fills).toEqual(['#ff0000', '#00ff00']);
  });

  it('замечает NaN в координатах', () => {
    const r = createRecorder();
    r.ctx.beginPath();
    r.ctx.arc(NaN, 0, 5, 0, Math.PI * 2);
    expect(r.hasNaN).toBe(true);
  });
});
```

`tests/config/palette.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { PALETTE } from '../../src/config/palette';

const HEX = /^#[0-9a-fA-F]{6}$/;

function colors(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value === 'object' && value !== null) {
    return Object.values(value).flatMap(colors);
  }
  return [];
}

describe('палитра', () => {
  it('все цвета записаны как #rrggbb', () => {
    for (const color of colors(PALETTE)) expect(color).toMatch(HEX);
  });
});
```

- [ ] **Шаг 2: Запустить тесты — должны упасть**

Run: `npm test`
Expected: FAIL, модули `src/render/draw`, `src/config/palette` и `tests/helpers/recorder` не найдены.

- [ ] **Шаг 3: Реализовать `draw.ts`, `palette.ts` и записывающий контекст**

Записывающий контекст — объект с теми же методами и свойствами, что и `DrawCtx`. Он ведёт текущее аффинное преобразование `M = [[a, c], [b, d]]` (как в Canvas: `x' = a·x + c·y`, `y' = b·x + d·y`): `translate`, `rotate`, `scale` его меняют, `save` и `restore` кладут в стек и снимают. Вместе с матрицей `save` сохраняет, а `restore` восстанавливает состояние отрисовки — `fillStyle`, `strokeStyle`, `globalAlpha`, `font`, как в настоящем Canvas. Координаты из `arc`, `ellipse`, `rect`, `roundRect`, `moveTo`, `lineTo`, `quadraticCurveTo`, `bezierCurveTo`, `fillRect`, `strokeRect`, `fillText`, `strokeText` пересчитываются этим преобразованием и расширяют границы. Для круга радиуса `r` полуразмер по X равен `r·√(a² + c²)`, по Y — `r·√(b² + d²)`. Для эллипса с полуосями `rx`, `ry` и поворотом `φ` полуразмеры считаются по его осям: `v1 = M·(rx·cos φ, rx·sin φ)`, `v2 = M·(−ry·sin φ, ry·cos φ)`; по X — `√(v1x² + v2x²)`, по Y — `√(v1y² + v2y²)`. Если в координатах встречается `NaN`, `hasNaN` становится `true`. В `fills` попадает текущий `fillStyle` при каждом вызове `fill`, `fillRect` и `fillText`.

Цвета палитры подобрать так, чтобы ядовитые враги были зелёными, мышь-разгон — жёлтой, таракан-сытость — синим, золотая мышь — золотой, а комнаты различались с первого взгляда.

- [ ] **Шаг 4: Запустить тесты и проверку типов**

Run: `npm test && npm run typecheck`
Expected: все тесты PASS, ошибок типов нет.

- [ ] **Шаг 5: Коммит**

```bash
git add -A
git commit -m "Палитра и записывающий контекст для тестов"
```

---

### Task 0.3: Спрайты кота

**Files:**
- Create: `src/render/cat.ts`
- Test: `tests/render/cat.test.ts`

**Interfaces:**
- Consumes: `CatAge`, `STAGE_ORDER` из `src/config/cat.ts`; `DrawCtx` из `src/render/draw.ts`; `PALETTE`; `createRecorder` из `tests/helpers/recorder.ts`.
- Produces:
  - `type CatPose = 'sit' | 'pounce' | 'bite' | 'yell' | 'laser' | 'hurt' | 'sad'`.
  - `CAT_POSES: readonly CatPose[]`.
  - `CAT_BOX = 70` — полуразмер области спрайта в локальных координатах, px.
  - `CAT_SHAPE: Record<CatAge, { body: number; headRatio: number }>` — размер тела и отношение размера головы к телу.
  - `drawCat(ctx: DrawCtx, age: CatAge, pose: CatPose, t: number): void` — рисует кота с центром в (0, 0); `t` — время в секундах для анимации хвоста и дыхания.

- [ ] **Шаг 1: Написать падающий тест**

`tests/render/cat.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { drawCat, CAT_POSES, CAT_BOX, CAT_SHAPE } from '../../src/render/cat';
import { STAGE_ORDER } from '../../src/config/cat';
import { createRecorder } from '../helpers/recorder';

describe('кот', () => {
  it('семь поз', () => {
    expect(CAT_POSES).toHaveLength(7);
  });

  for (const age of STAGE_ORDER) {
    for (const pose of CAT_POSES) {
      it(`${age} / ${pose}: рисуется и помещается в ±${CAT_BOX} px`, () => {
        const r = createRecorder();
        drawCat(r.ctx, age, pose, 0.3);
        const b = r.bounds();
        expect(r.hasNaN).toBe(false);
        expect(b).not.toBeNull();
        expect(b!.minX).toBeGreaterThanOrEqual(-CAT_BOX);
        expect(b!.maxX).toBeLessThanOrEqual(CAT_BOX);
        expect(b!.minY).toBeGreaterThanOrEqual(-CAT_BOX);
        expect(b!.maxY).toBeLessThanOrEqual(CAT_BOX);
        expect(b!.maxX - b!.minX).toBeGreaterThan(40);
      });
    }
  }

  it('котёнок меньше взрослого, а голова у него относительно больше', () => {
    expect(CAT_SHAPE.kitten.body).toBeLessThan(CAT_SHAPE.teen.body);
    expect(CAT_SHAPE.teen.body).toBeLessThan(CAT_SHAPE.adult.body);
    expect(CAT_SHAPE.kitten.headRatio).toBeGreaterThan(CAT_SHAPE.adult.headRatio);
  });
});
```

- [ ] **Шаг 2: Запустить тест — должен упасть**

Run: `npm test`
Expected: FAIL, модуль `src/render/cat` не найден.

- [ ] **Шаг 3: Реализовать `drawCat` и `CAT_SHAPE`**

Внешность по дизайну, раздел 6.6: котёнок — маленький, большая голова, короткий хвост; подросток — средний, длиннее лапы и хвост; взрослый — крупный, полосатый; пожилой — крупный, серая морда, длинные усы. Позы: `sit` — сидит и смотрит вперёд; `pounce` — вытянулся в прыжке; `bite` — кусает; `yell` — открыл рот, кричит; `laser` — глаза светятся; `hurt` — вздрогнул; `sad` — опустил уши, для экрана поражения. Рисовать в локальных координатах; `save`, `translate`, `rotate`, `scale` не вызывать — это делает вызывающий код.

- [ ] **Шаг 4: Запустить тесты и проверку типов**

Run: `npm test && npm run typecheck`
Expected: все тесты PASS, ошибок типов нет.

- [ ] **Шаг 5: Коммит**

```bash
git add -A
git commit -m "Спрайты кота: четыре возраста и семь поз"
```

---

### Task 0.4: Спрайты врагов

**Files:**
- Create: `src/render/enemies.ts`
- Test: `tests/render/enemies.test.ts`

**Interfaces:**
- Consumes: `EnemyKind`, `ENEMY_KINDS` из `src/config/enemies.ts`; `DrawCtx`; `PALETTE`; `createRecorder`.
- Produces:
  - `ENEMY_BOX: Record<EnemyKind, number>` — полуразмер области каждого врага в локальных координатах, px (у крысы больше остальных).
  - `drawEnemy(ctx: DrawCtx, kind: EnemyKind, t: number, opts?: { stunned?: boolean }): void` — рисует врага с центром в (0, 0), головой в сторону +x; `stunned: true` — враг лежит на спине.

- [ ] **Шаг 1: Написать падающий тест**

`tests/render/enemies.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { drawEnemy, ENEMY_BOX } from '../../src/render/enemies';
import { ENEMY_KINDS } from '../../src/config/enemies';
import { PALETTE } from '../../src/config/palette';
import { createRecorder } from '../helpers/recorder';

function expectInside(box: number, b: ReturnType<ReturnType<typeof createRecorder>['bounds']>) {
  expect(b).not.toBeNull();
  expect(b!.minX).toBeGreaterThanOrEqual(-box);
  expect(b!.maxX).toBeLessThanOrEqual(box);
  expect(b!.minY).toBeGreaterThanOrEqual(-box);
  expect(b!.maxY).toBeLessThanOrEqual(box);
}

describe('враги', () => {
  for (const kind of ENEMY_KINDS) {
    it(`${kind}: помещается в свою область`, () => {
      const r = createRecorder();
      drawEnemy(r.ctx, kind, 0.3);
      expect(r.hasNaN).toBe(false);
      expectInside(ENEMY_BOX[kind], r.bounds());
    });

    it(`${kind}: оглушённый вид помещается в ту же область`, () => {
      const r = createRecorder();
      drawEnemy(r.ctx, kind, 0.3, { stunned: true });
      expect(r.hasNaN).toBe(false);
      expectInside(ENEMY_BOX[kind], r.bounds());
    });
  }

  it('у ядовитых врагов есть значок черепа', () => {
    for (const kind of ['poisonMouse', 'poisonCockroach'] as const) {
      const r = createRecorder();
      drawEnemy(r.ctx, kind, 0.3);
      expect(r.fills).toContain(PALETTE.badges.skull);
    }
  });

  it('у мыши-разгона есть значок молнии', () => {
    const r = createRecorder();
    drawEnemy(r.ctx, 'boostMouse', 0.3);
    expect(r.fills).toContain(PALETTE.badges.bolt);
  });

  it('таракан-сытость светится', () => {
    const r = createRecorder();
    drawEnemy(r.ctx, 'fullCockroach', 0.3);
    expect(r.fills).toContain(PALETTE.badges.glow);
  });
});
```

- [ ] **Шаг 2: Запустить тест — должен упасть**

Run: `npm test`
Expected: FAIL, модуль `src/render/enemies` не найден.

- [ ] **Шаг 3: Реализовать `drawEnemy` и `ENEMY_BOX`**

Признаки из дизайна, раздел 6.3: мышь серая, таракан рыжий, ядовитые — зелёные со значком черепа, мышь-разгон — жёлтая со значком молнии, таракан-сытость — синий и светится, золотая мышь — золотая, крыса — большая и тёмная. У мышей и крысы круглые уши и длинный хвост, у тараканов — усики и шесть лап. Значок рисуется над спиной и заливается цветом из `PALETTE.badges`, чтобы ядовитый враг отличался не только цветом. `t` идёт на анимацию лап и усиков. Оглушённый враг лежит на спине лапами вверх.

- [ ] **Шаг 4: Запустить тесты и проверку типов**

Run: `npm test && npm run typecheck`
Expected: все тесты PASS, ошибок типов нет.

- [ ] **Шаг 5: Коммит**

```bash
git add -A
git commit -m "Спрайты врагов"
```

---

### Task 0.5: Комнаты и обманки

**Files:**
- Create: `src/render/rooms.ts`
- Test: `tests/render/rooms.test.ts`

**Interfaces:**
- Consumes: `RoomId`, `ROOM_IDS` из `src/config/rooms.ts`; `SCREEN` из `src/config/screen.ts`; `DrawCtx`; `PALETTE`; `createRecorder`.
- Produces:
  - `drawRoom(ctx: DrawCtx, room: RoomId, w: number, h: number): void` — рисует комнату от (0, 0) до (w, h): пол с узором и обстановку по краям.
  - `DECOY_VARIANTS: Record<RoomId, number>` — число видов обманок, 3 на комнату.
  - `DECOY_BOX = 20` — полуразмер области обманки, px.
  - `drawDecoy(ctx: DrawCtx, room: RoomId, variant: number): void` — рисует обманку с центром в (0, 0).

- [ ] **Шаг 1: Написать падающий тест**

`tests/render/rooms.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { drawRoom, drawDecoy, DECOY_VARIANTS, DECOY_BOX } from '../../src/render/rooms';
import { ROOM_IDS } from '../../src/config/rooms';
import { SCREEN } from '../../src/config/screen';
import { createRecorder } from '../helpers/recorder';

describe('комнаты', () => {
  for (const room of ROOM_IDS) {
    it(`${room}: закрывает весь экран`, () => {
      const r = createRecorder();
      drawRoom(r.ctx, room, SCREEN.width, SCREEN.height);
      const b = r.bounds();
      expect(r.hasNaN).toBe(false);
      expect(b!.minX).toBeLessThanOrEqual(0);
      expect(b!.minY).toBeLessThanOrEqual(0);
      expect(b!.maxX).toBeGreaterThanOrEqual(SCREEN.width);
      expect(b!.maxY).toBeGreaterThanOrEqual(SCREEN.height);
    });

    it(`${room}: три вида обманок в пределах ±${DECOY_BOX} px`, () => {
      expect(DECOY_VARIANTS[room]).toBe(3);
      for (let variant = 0; variant < DECOY_VARIANTS[room]; variant++) {
        const r = createRecorder();
        drawDecoy(r.ctx, room, variant);
        const b = r.bounds();
        expect(r.hasNaN).toBe(false);
        expect(b).not.toBeNull();
        expect(b!.minX).toBeGreaterThanOrEqual(-DECOY_BOX);
        expect(b!.maxX).toBeLessThanOrEqual(DECOY_BOX);
        expect(b!.minY).toBeGreaterThanOrEqual(-DECOY_BOX);
        expect(b!.maxY).toBeLessThanOrEqual(DECOY_BOX);
      }
    });
  }
});
```

- [ ] **Шаг 2: Запустить тест — должен упасть**

Run: `npm test`
Expected: FAIL, модуль `src/render/rooms` не найден.

- [ ] **Шаг 3: Реализовать `drawRoom`, `drawDecoy`, `DECOY_VARIANTS`**

Комнаты из дизайна, раздел 6.4: кухня — плитка; кладовая — бетон с трещинами; чердак — доски. Обманки: кухня — пятна на плитке, крошки, тени; кладовая — трещины, камешки, пыль; чердак — сучки, пятна, пыль. Обманки рисуются в цветах пола, чтобы настоящий предмет среди них терялся.

- [ ] **Шаг 4: Запустить тесты и проверку типов**

Run: `npm test && npm run typecheck`
Expected: все тесты PASS, ошибок типов нет.

- [ ] **Шаг 5: Коммит**

```bash
git add -A
git commit -m "Комнаты и обманки"
```

---

### Task 0.6: Скрытые предметы

**Files:**
- Create: `src/render/items.ts`
- Test: `tests/render/items.test.ts`

**Interfaces:**
- Consumes: `ItemKind`, `ITEMS` из `src/config/items.ts`; `RoomId`; `SCREEN`; `DrawCtx`; `PALETTE`; `createRecorder`.
- Produces:
  - `ITEM_BOX = 20` — полуразмер области предмета, px (сам предмет около 16 px, блик может выходить чуть за него).
  - `drawItem(ctx: DrawCtx, kind: ItemKind, room: RoomId, t: number): void` — рисует предмет с центром в (0, 0) в цветах комнаты `room`; блик длится 0,3 с и начинается в моменты `SCREEN.itemGlintEvery`, `2 × SCREEN.itemGlintEvery` и так далее; в момент `t = 0` блика нет.

- [ ] **Шаг 1: Написать падающий тест**

`tests/render/items.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { drawItem, ITEM_BOX } from '../../src/render/items';
import { ITEMS } from '../../src/config/items';
import { SCREEN } from '../../src/config/screen';
import { PALETTE } from '../../src/config/palette';
import { createRecorder } from '../helpers/recorder';

const GLINT_TIME = SCREEN.itemGlintEvery + 0.1;

describe('скрытые предметы', () => {
  for (const item of ITEMS) {
    for (const room of item.rooms) {
      it(`${item.kind} / ${room}: помещается в ±${ITEM_BOX} px и без блика, и с бликом`, () => {
        for (const t of [0, GLINT_TIME]) {
          const r = createRecorder();
          drawItem(r.ctx, item.kind, room, t);
          const b = r.bounds();
          expect(r.hasNaN).toBe(false);
          expect(b).not.toBeNull();
          expect(b!.minX).toBeGreaterThanOrEqual(-ITEM_BOX);
          expect(b!.maxX).toBeLessThanOrEqual(ITEM_BOX);
          expect(b!.minY).toBeGreaterThanOrEqual(-ITEM_BOX);
          expect(b!.maxY).toBeLessThanOrEqual(ITEM_BOX);
        }
      });

      it(`${item.kind} / ${room}: вне блика цвет блика не используется`, () => {
        const r = createRecorder();
        drawItem(r.ctx, item.kind, room, 0);
        expect(r.fills).not.toContain(PALETTE.items.glint);
      });

      it(`${item.kind} / ${room}: в момент блика цвет блика используется`, () => {
        const r = createRecorder();
        drawItem(r.ctx, item.kind, room, GLINT_TIME);
        expect(r.fills).toContain(PALETTE.items.glint);
      });
    }
  }
});
```

- [ ] **Шаг 2: Запустить тест — должен упасть**

Run: `npm test`
Expected: FAIL, модуль `src/render/items` не найден.

- [ ] **Шаг 3: Реализовать `drawItem`**

Предметы из дизайна, раздел 6.4: рыбка, молоко, кошачья мята, витаминка, сыр, сушёная рыбка, валерьянка, колбаса, сметана. Каждый нарисован в цветах своей комнаты, без контура, чтобы не бросаться в глаза; блик — маленькая светлая точка цвета `PALETTE.items.glint`.

- [ ] **Шаг 4: Запустить тесты и проверку типов**

Run: `npm test && npm run typecheck`
Expected: все тесты PASS, ошибок типов нет.

- [ ] **Шаг 5: Коммит**

```bash
git add -A
git commit -m "Скрытые предметы"
```

---

### Task 0.7: Звуки

**Files:**
- Create: `src/audio/sounds.ts`
- Test: `tests/audio/sounds.test.ts`

**Interfaces:**
- Consumes: ничего.
- Produces:
  - `type SoundId = 'pounce' | 'bite' | 'hurt' | 'buff' | 'poison' | 'waveEnd' | 'win' | 'lose' | 'throw' | 'yell' | 'laser' | 'pickup'`.
  - `SOUND_IDS: readonly SoundId[]`.
  - `renderSound(id: SoundId, sampleRate: number): Float32Array` — сигнал в диапазоне от −1 до 1, без файлов.

- [ ] **Шаг 1: Написать падающий тест**

`tests/audio/sounds.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { renderSound, SOUND_IDS } from '../../src/audio/sounds';

const RATE = 44100;

describe('звуки', () => {
  it('двенадцать сигналов', () => {
    expect(SOUND_IDS).toHaveLength(12);
    expect(new Set(SOUND_IDS).size).toBe(12);
  });

  for (const id of SOUND_IDS) {
    it(`${id}: длительность от 0,05 до 1,5 с, громкость, без щелчков`, () => {
      const s = renderSound(id, RATE);
      const seconds = s.length / RATE;
      expect(seconds).toBeGreaterThanOrEqual(0.05);
      expect(seconds).toBeLessThanOrEqual(1.5);
      let peak = 0;
      for (const v of s) {
        expect(Number.isNaN(v)).toBe(false);
        peak = Math.max(peak, Math.abs(v));
      }
      expect(peak).toBeGreaterThanOrEqual(0.05);
      expect(peak).toBeLessThanOrEqual(0.9);
      expect(Math.abs(s[0])).toBeLessThan(0.01);
      expect(Math.abs(s[s.length - 1])).toBeLessThan(0.01);
    });

    it(`${id}: одинаковый результат при одинаковом входе`, () => {
      expect(Array.from(renderSound(id, RATE))).toEqual(Array.from(renderSound(id, RATE)));
    });
  }
});
```

- [ ] **Шаг 2: Запустить тест — должен упасть**

Run: `npm test`
Expected: FAIL, модуль `src/audio/sounds` не найден.

- [ ] **Шаг 3: Реализовать `renderSound`**

Каждый сигнал — короткая синтезированная фигура: синус, пила, треугольник или шум с огибающей. Назначение: `pounce` — свист броска, `bite` — хруст, `hurt` — низкий удар, `buff` — восходящий перелив, `poison` — нисходящее бульканье, `waveEnd` — короткая фанфара, `win` — длинная фанфара, `lose` — нисходящий грустный сигнал, `throw` — свист клубка, `yell` — мяуканье, `laser` — тонкий высокий луч, `pickup` — короткий звон. Сигнал плавно нарастает в начале и плавно гаснет в конце, чтобы не было щелчка.

- [ ] **Шаг 4: Запустить тесты и проверку типов**

Run: `npm test && npm run typecheck`
Expected: все тесты PASS, ошибок типов нет.

- [ ] **Шаг 5: Коммит**

```bash
git add -A
git commit -m "Звуки"
```

---

### Task 0.8: Лист образцов и снимки

**Files:**
- Create: `sheet.html`, `src/sheet.ts`, `src/render/canvas.ts`, `src/audio/player.ts`, `scripts/shots.mjs`
- Modify: `package.json` (добавить скрипт `"shots": "node scripts/shots.mjs"`)
- Test: `tests/render/canvas.test.ts`, `tests/render/sheet.test.ts`

**Interfaces:**
- Consumes: `drawCat`, `CAT_POSES`, `drawEnemy`, `drawRoom`, `drawDecoy`, `drawItem`, `ENEMY_KINDS`, `ITEMS`, `ROOM_IDS`, `ROOM_NAMES`, `STAGE_ORDER`, `SCREEN`, `renderSound`, `SOUND_IDS`, `DrawCtx`, `createRecorder`.
- Produces:
  - `canvas.ts`: `fitScreen(windowWidth, windowHeight): { cssWidth; cssHeight; scale }` — вписывает логический экран 540×960 в окно с сохранением пропорций; `cssWidth` и `cssHeight` — целые числа (округление до пикселя); `interface CanvasTarget { width; height; style: { width: string; height: string }; getContext(id: '2d'): CanvasRenderingContext2D | null }`; `fitCanvas(canvas: CanvasTarget, cssWidth, cssHeight, dpr): CanvasRenderingContext2D` — ставит размер буфера `css × dpr`, размер в CSS и `setTransform(dpr, 0, 0, dpr, 0, 0)`.
  - `sheet.ts`: `SHEET = { width: 1080, height: 1900 }`; `drawSheet(ctx: DrawCtx, t: number): void` — весь лист образцов.
  - `player.ts`: `createPlayer(): { play(id: SoundId): void }` — создаёт `AudioContext` при первом вызове и проигрывает сигнал через `AudioBuffer`.
  - `scripts/shots.mjs` — запускает dev-сервер Vite, открывает `sheet.html` в установленном Google Chrome через `playwright-core` и сохраняет снимки.

- [ ] **Шаг 1: Написать падающие тесты**

`tests/render/canvas.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';
import { fitScreen, fitCanvas } from '../../src/render/canvas';

describe('fitScreen', () => {
  it('в окне телефона 360×640 занимает всё окно', () => {
    const r = fitScreen(360, 640);
    expect(r.scale).toBeCloseTo(360 / 540);
    expect([r.cssWidth, r.cssHeight]).toEqual([360, 640]);
  });

  it('в окне компьютера 1280×800 вписывается по высоте', () => {
    const r = fitScreen(1280, 800);
    expect(r.scale).toBeCloseTo(800 / 960);
    expect(r.cssHeight).toBe(800);
    expect(r.cssWidth).toBeCloseTo(450);
  });
});

describe('fitCanvas', () => {
  it('буфер равен размеру в CSS, умноженному на плотность пикселей', () => {
    const setTransform = vi.fn();
    const canvas = {
      width: 0,
      height: 0,
      style: { width: '', height: '' },
      getContext: () => ({ setTransform }) as unknown as CanvasRenderingContext2D,
    };
    const ctx = fitCanvas(canvas, 360, 640, 2);
    expect(canvas.width).toBe(720);
    expect(canvas.height).toBe(1280);
    expect(canvas.style.width).toBe('360px');
    expect(canvas.style.height).toBe('640px');
    expect(setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
    expect(ctx).toBeDefined();
  });
});
```

`tests/render/sheet.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { drawSheet, SHEET } from '../../src/sheet';
import { createRecorder } from '../helpers/recorder';

describe('лист образцов', () => {
  it('рисуется без ошибок и не выходит за пределы листа', () => {
    const r = createRecorder();
    drawSheet(r.ctx, 0.5);
    const b = r.bounds();
    expect(r.hasNaN).toBe(false);
    expect(b).not.toBeNull();
    expect(b!.minX).toBeGreaterThanOrEqual(0);
    expect(b!.minY).toBeGreaterThanOrEqual(0);
    expect(b!.maxX).toBeLessThanOrEqual(SHEET.width);
    expect(b!.maxY).toBeLessThanOrEqual(SHEET.height);
  });
});
```

- [ ] **Шаг 2: Запустить тесты — должны упасть**

Run: `npm test`
Expected: FAIL, модули `src/render/canvas` и `src/sheet` не найдены.

- [ ] **Шаг 3: Реализовать страницу и проигрыватель**

`sheet.html` — страница с канвасом и блоком кнопок; `src/sheet.ts` подключается как модуль, вписывает лист в ширину окна через `fitScreen` и `fitCanvas`, в каждом кадре вызывает `drawSheet`, а кнопки вызывают `play`.

Лист содержит секции с подписями по-русски:

1. «Кот»: четыре возраста × семь поз, сеткой.
2. «Враги»: восемь типов и их оглушённый вид.
3. «Комнаты»: три комнаты в полный рост, у каждой подпись.
4. «Предметы и обманки»: для каждой комнаты её предметы вперемешку с обманками; время `t` идёт, чтобы блик был виден.

- [ ] **Шаг 4: Запустить тесты и проверку типов**

Run: `npm test && npm run typecheck`
Expected: все тесты PASS, ошибок типов нет.

- [ ] **Шаг 5: Написать `scripts/shots.mjs` и добавить скрипт `"shots"` в `package.json`**

Скрипт сохраняет два файла:

- `shots/sheet-desktop.png` — окно 1280×900, плотность 1, вся страница;
- `shots/sheet-phone.png` — окно 360×640, плотность 2, сенсорный ввод, вся страница.

- [ ] **Шаг 6: Сделать снимки и проверить глазами**

Run: `npm run shots`
Expected: оба файла созданы.

Открыть оба снимка и проверить:

- четыре возраста кота различимы по размеру и пропорциям;
- ядовитые враги помечены черепом, мышь-разгон — молнией, таракан-сытость светится;
- три комнаты отличаются по цвету и узору;
- предметы сливаются с фоном, но блик виден;
- русский текст читается, на ширине 360 px ничего не обрезано.

- [ ] **Шаг 7: Коммит**

```bash
git add -A
git commit -m "Лист образцов и снимки"
```

- [ ] **Шаг 8: Показать лист пользователю и дождаться ответа**

Пользователь открывает `npm run dev` → `http://localhost:5173/sheet.html`, смотрит спрайты, нажимает кнопки звуков и говорит, что поправить. Дальше работа идёт только после его ответа: внешность и звуки утверждены или перечислены правки.
