# GameCat, этап 1: ядро правил (без экрана) — план реализации

Дата: 2026-12-07
Дизайн: [2026-12-06-gamecat-design.md](../specs/2026-12-06-gamecat-design.md)
Предыдущий этап: [2026-12-06-gamecat-00-preparation.md](2026-12-06-gamecat-00-preparation.md)
Передача этапа 0: [2026-12-07-gamecat-00-handoff.md](2026-12-07-gamecat-00-handoff.md)

**Цель:** написать правила игры так, чтобы они работали без браузера: состояние живёт в обычном TypeScript, шаг симуляции фиксирован, а бот проигрывает партию и показывает баланс.

**Архитектура:** ядро не знает про canvas и DOM. `src/core/` — чистые функции над состоянием: состояние (`state.ts`), шаг (`step.ts`), правила по частям (`cat.ts`, `enemies.ts`, `eating.ts`, `items.ts`, `waves.ts`, `abilities.ts`, `upgrades.ts`, `boss.ts`), генератор случайных чисел с зерном (`rng.ts`), бот (`bot.ts`) и прогон партий (`run.ts`). Числа игры лежат в `src/config/`; то, чего там не хватает после этапа 0, добавляется туда, а не в ядро.

**Технологии:** TypeScript, Vitest. Ничего нового не подключаем.

**Правила игры (решения, принятые для этого этапа):**

- Шаг симуляции — 1/60 с. Игровое время в состоянии — в секундах; шаги считаются целыми.
- Случайность — только через генератор с зерном, состояние которого лежит в состоянии игры. `Math.random` в ядре запрещён: иначе партию нельзя повторить и нельзя расследовать.
- Координаты — логические, экран 540×960, кот в (270, 480).
- Кот бросается на врага по нажатию; очередь до трёх целей (`CAT.queueSize`). Если очередь полна, новая цель не принимается.
- Промах по пустому полу не наказывается, но и цели не добавляет.
- Враг у кота (в радиусе `SCREEN.biteRadius` = 48) кусает с периодом `ENEMIES[kind].bite.every`, а ядовитый — ворует сытость. После действия — пауза `CAT.minActionDelay`.
- Золотая мышь не кусает и не ворует: она держит направление появления и пробегает комнату насквозь, уходя за другой край (дизайн 6.3). Если её не поймать, волна всё равно заканчивается. Крыса — отдельный случай: 5 попаданий, в счёт врагов волны не входит.
- Отравление: урон сразу и `duration` секунд, в течение которых сытость падает в `CAT.poisonHungerMultiplier` раз быстрее.
- Возраст меняется по порогам опыта (`CAT.xpThresholds`), при смене кот лечится на `CAT.stageHeal` и получает новую способность. Способности накапливаются.
- Улучшения: после волны предлагаются три случайных из доступных по возрасту и не взятых на максимум; выбранное повышает уровень и сразу применяет эффект.
- Победа — волна 15 зачищена (включая крысу). Поражение — здоровье упало до нуля.
- Способности: клубок (подросток), крик (взрослый), лазер (пожилой) — по дизайну 6.6.

**Ограничения:**

- Язык интерфейса, текстов и коммитов — русский.
- В браузере нет сторонних библиотек.
- Все числа игры лежат в `src/config/`.
- Один коммит на задачу.

---

### Task 1.1: Состояние игры, генератор с зерном, фиксированный шаг

**Files:**
- Create: `src/core/rng.ts`, `src/core/state.ts`, `src/core/step.ts`
- Test: `tests/core/rng.test.ts`, `tests/core/state.test.ts`

**Interfaces:**
- `rng.ts`: `interface Rng { next(): number; range(min: number, max: number): number; int(min: number, max: number): number; pick<T>(items: readonly T[]): T; chance(p: number): boolean }`; `createRng(seed: number): Rng`; `RngState` — число, которым можно восстановить генератор; `rngState(rng): RngState`.
- `state.ts`: `interface Vec { x: number; y: number }`; `interface CatState`, `EnemyState`, `ItemState`, `WaveState`, `BuffState`, `GameState`; `createGameState(seed: number): GameState`.
- `step.ts`: `STEP = 1/60`; `step(state: GameState, dt: number): void` — один шаг; `advance(state: GameState, seconds: number): void` — целое число шагов.

**Шаги:**
1. Падающий тест: `createRng(1)` выдаёт одну и ту же последовательность при двух вызовах; `next()` в [0, 1); `int(1, 6)` в [1, 6]; `pick` возвращает элемент массива; `chance(0)` — всегда ложь, `chance(1)` — всегда истина. Разные зёрна дают разные последовательности.
2. Падающий тест: `createGameState(seed)` — кот в (270, 480), здоровье и сытость равны максимуму, опыт 0, возраст `kitten`, волна 1, комната `kitchen`, врагов и предметов нет, фаза `menu`.
3. Падающий тест: `step(state, 1/60)` увеличивает игровое время ровно на 1/60; `advance(state, 1)` даёт 60 шагов; `advance(state, 0.5)` — 30 шагов (остаток дробного шага отбрасывается).
4. Реализовать генератор: mulberry32, состояние — одно 32-битное число.
5. Реализовать состояние и шаг. Шаг пока только двигает время: все остальные правила — задачи 1.2–1.10.
6. `npm test && npm run typecheck`, коммит «Состояние игры, генератор с зерном, фиксированный шаг».

---

### Task 1.2: Кот — здоровье, сытость, голодание

**Files:**
- Create: `src/core/cat.ts`
- Test: `tests/core/cat.test.ts`

**Interfaces:**
- `cat.ts`: `updateCat(state: GameState, dt: number): void`; `healCat(state, amount)`; `feedCat(state, amount)`; `damageCat(state, amount): void`; `catAge(state): CatAge`; `isDead(state): boolean`.

**Шаги:**
1. Падающие тесты: за секунду сытость падает на `CAT.hungerDrain`; при сытости 0 кот теряет `CAT.starveDamage` в секунду; отравление удваивает падение сытости (`CAT.poisonHungerMultiplier`); здоровье не падает ниже нуля; смерть наступает при нулевом здоровье.
2. Реализовать правила: сытость не падает ниже нуля, здоровье не выше `CAT.maxHealth`.
3. `npm test && npm run typecheck`, коммит «Кот: здоровье, сытость, голодание».

---

### Task 1.3: Враги — появление, движение, укусы и воровство

**Files:**
- Create: `src/core/enemies.ts`
- Test: `tests/core/enemies.test.ts`

**Interfaces:**
- `enemies.ts`: `spawnEnemy(state, kind: EnemyKind, x: number, y: number): EnemyState`; `updateEnemies(state, dt): void`; `enemiesAtCat(state): EnemyState[]`; `killEnemy(state, enemy): void`.

**Шаги:**
1. Падающие тесты: враг ползёт к центру — расстояние до (270, 480) уменьшается со скоростью `ENEMIES[kind].speed`; враг в радиусе `SCREEN.biteRadius` кусает кота на `bite.damage` каждые `bite.every` секунд; ядовитый враг ворует `steal.hunger` каждые `steal.every` секунд; между действиями пауза `CAT.minActionDelay`; золотая мышь проходит мимо кота и уходит за другой край; таракан идёт зигзагом (его смещение вбок меняет знак); враг, ушедший за край экрана, удаляется и засчитывается волне; после действия — пауза `CAT.minActionDelay`; таймеры сравниваются с допуском, потому что время накапливается шагами.
2. Реализовать движение, укусы, воровство и таймеры действий.
3. `npm test && npm run typecheck`, коммит «Враги: появление, движение, укусы и воровство».

---

### Task 1.4: Бросок и очередь целей

**Files:**
- Create: `src/core/lunge.ts`
- Test: `tests/core/lunge.test.ts`

**Interfaces:**
- `lunge.ts`: `requestTarget(state, enemyId: number): boolean` — добавляет цель в очередь, если есть место; `updateLunge(state, dt): void`; `catPosition(state): Vec`; `isLunging(state): boolean`.

**Шаги:**
1. Падающие тесты: запрос цели в очередь до трёх (`CAT.queueSize`), четвёртый запрос отклоняется и очередь не меняется; кот двигается к цели со скоростью `CAT.lungeSpeed`, затем возвращается со скоростью `CAT.returnSpeed`; бросок длится не дольше `CAT.lungeMaxTime`; укус длится `CAT.biteTime` и только в конце броска наносит урон врагу; враг, которого кот достал, получает одно попадание; если цель исчезла, кот возвращается.
2. Реализовать очередь, движение, возврат, укус.
3. `npm test && npm run typecheck`, коммит «Бросок и очередь целей».

---

### Task 1.5: Съедание — сытость, опыт, яд, баффы

**Files:**
- Create: `src/core/eating.ts`
- Test: `tests/core/eating.test.ts`

**Interfaces:**
- `eating.ts`: `eatEnemy(state, enemy): void` — применяет `ENEMIES[kind].eat`, `poison`, `buff`; `xpGain(state, base): number` — с учётом баффа «Опыт ×2» и уровня улучшения «Удача» не применяется здесь; `activeBuffs(state): BuffState[]`.

**Шаги:**
1. Падающие тесты: съеденная мышь даёт `eat.hunger` сытости и `eat.xp` опыта; ядовитый враг даёт яд (`poison.damage` сразу и `poison.duration` секунд) и не даёт сытости; враг с баффом выдаёт бафф на `buff.duration`; опыт удваивается при баффе `doubleXp`; у врага с `hits > 1` (крыса) нужно 5 попаданий, враг исчезает только после последнего.
2. Реализовать последствия съедания и баффы (активны по времени, `haste` ускоряет бросок в `strength` раз).
3. `npm test && npm run typecheck`, коммит «Съедание: сытость, опыт, яд, баффы».

---

### Task 1.6: Скрытые предметы

**Files:**
- Create: `src/core/items.ts`
- Modify: `src/config/rooms.ts` (данные о мебели и полу), `src/config/screen.ts` (радиус нажатия — остаётся как есть)
- Test: `tests/core/items.test.ts`

**Interfaces:**
- `config/rooms.ts`: `interface Rect { x: number; y: number; w: number; h: number }`; `FURNITURE: Record<RoomId, readonly Rect[]>` — прямоугольники мебели в логических координатах; `FLOOR_PATTERN: Record<RoomId, { kind: 'checker' | 'plain'; tile: number }>` — узор пола, чтобы ядро знало, где тёмная клетка.
- `items.ts`: `spawnItemsForWave(state, wave: number): void`; `tapItem(state, x: number, y: number): ItemState | null` — предмет под нажатием или `null`; `applyItem(state, item): void`; `itemsPerWave(state, wave): number`.

**Шаги:**
1. Падающие тесты: за волну появляется 1–2 предмета (`SCREEN`/конфиг), только в своей комнате и не на мебели; нажатие в пределах `SCREEN.itemHitRadius` от предмета возвращает его, нажатие дальше — `null`; предмет исчезает после нажатия; предмет даёт сытость/здоровье/бафф по `ITEMS`; предметы появляются в разные моменты волны.
2. Реализовать появление, нажатие и эффект.
3. `npm test && npm run typecheck`, коммит «Скрытые предметы».

---

### Task 1.7: Волны — расписание, конец волны, смена комнаты

**Files:**
- Create: `src/core/waves.ts`
- Modify: `src/config/waves.ts` (числа волны: `itemsPerWave`, `introTime`, замены врагов с баффами)
- Test: `tests/core/waves.test.ts`

**Interfaces:**
- `config/waves.ts`: `itemsPerWave: { min: number; max: number }`; `introTime: number` (1,5 с); `BUFF_REPLACES: Record<EnemyKind, EnemyKind>` — какой обычный враг заменяется врагом с баффом.
- `waves.ts`: `waveRoom(wave: number): RoomId`; `waveEnemyCount(wave: number): number`; `waveComposition(state, wave: number): EnemyKind[]`; `startWave(state, wave: number): void`; `waveFinished(state): boolean`; `advanceWave(state): void`.

**Шаги:**
1. Падающие тесты: комнаты по волнам (1–5 кухня, 6–10 кладовая, 11–15 чердак); число врагов `6 + 3n`; интервал появления и множитель скорости из конфига; состав волны соответствует долям комнаты, яд появляется с 3-й волны, враги с баффами — со 2-й с долей 8 %, и враг с баффом занимает место обычного; волна заканчивается, когда все её враги появились и съедены; после волны 5 и 10 меняется комната; волна 15 — последняя.
2. Реализовать расписание, конец волны и смену комнаты.
3. `npm test && npm run typecheck`, коммит «Волны: расписание, конец волны, смена комнаты».

---

### Task 1.8: Возраст и способности

**Files:**
- Create: `src/config/abilities.ts`, `src/core/abilities.ts`
- Test: `tests/core/abilities.test.ts`

**Interfaces:**
- `config/abilities.ts`: `ABILITIES = { ball: { minRange: number; maxRange: number; speed: number }; yell: { radius: number; stunTime: number; cooldown: number }; laser: { period: number } }` — 220/420/900, 170/3/12, 5.
- `abilities.ts`: `abilityAge(state): CatAge | null` — возраст, с которого доступна способность; `canUseAbility(state, kind): boolean`; `useYell(state): void`; `useBall(state, enemyId): void`; `useLaser(state): void`; `updateAbilities(state, dt): void`; `upgradesOf(state): Partial<Record<CatAge, CatAge>>` — не нужно; вместо этого `stageIndex(state): number`.

**Шаги:**
1. Падающие тесты: опыт 299 не меняет возраст, 300 меняет на `teen`, 900 — на `adult`, 1800 — на `senior`; при смене возраста кот лечится на `CAT.stageHeal`; способности накапливаются (у пожилого доступны все три); крик оглушает врагов в радиусе 170 на 3 с и перезаряжается 12 с; клубок летит со скоростью 900 px/с, убивает обычного врага, по крысе — одно попадание, клубком нельзя съесть; лазер срабатывает раз в 5 с и выжигает ближайшего ядовитого врага, а если таких нет — самого быстрого.
2. Реализовать смену возраста и способности.
3. `npm test && npm run typecheck`, коммит «Возраст и способности».

---

### Task 1.9: Улучшения после волны

**Files:**
- Modify: `src/config/upgrades.ts` (числа эффектов), `src/core/upgrades.ts`
- Test: `tests/core/upgrades.test.ts`

**Interfaces:**
- `config/upgrades.ts`: `UpgradeDef` получает `effect: UpgradeEffect` — типизированные числа эффекта за уровень (например `{ healthMax: 20; healthNow: 20 }`, `{ hungerMax: 20; hungerNow: 20 }`, `{ lungeSpeedMul: 1.15 }`, `{ biteDamageMul: 0.88 }`, `{ poisonDamageMul: 0.8; poisonDuration: -1 }`, `{ itemsPerWave: 1; glintStrength: 1.2 }`, `{ buffShare: 0.25 }`, `{ ballRangeMul: 1.15 }`, `{ yellRadiusMul: 1.2; yellCooldown: -1 }`, `{ laserPeriod: -0.5 }`).
- `core/upgrades.ts`: `offerUpgrades(state): UpgradeDef[]` — три случайных доступных; `applyUpgrade(state, id): void`; `upgradeLevel(state, id): number`; `effectiveLungeSpeed(state)`, `effectiveBiteDamage(state)`, `effectiveYellRadius(state)`, `effectiveLaserPeriod(state)`, `effectiveBuffShare(state)`, `effectiveItemsPerWave(state)`.

**Шаги:**
1. Падающие тесты: предлагаются три разных улучшения, недоступные по возрасту и уже взятые на максимум не предлагаются; применение «Крепкого здоровья» добавляет 20 к запасу и 20 здоровья; «Быстрые лапы» умножают скорость броска на 1,15 за уровень; «Толстая шкура» снижает урон от укуса на 12 % за уровень; «Чутьё» добавляет предмет в волне; «Удача» повышает долю врагов с баффами.
2. Реализовать предложение и применение улучшений.
3. `npm test && npm run typecheck`, коммит «Улучшения после волны».

---

### Task 1.10: Крыса-босс, победа и поражение

**Files:**
- Create: `src/core/boss.ts`
- Test: `tests/core/boss.test.ts`

**Interfaces:**
- `boss.ts`: `shouldSpawnBoss(state): boolean` — 60 % врагов 15-й волны появились; `spawnBoss(state): void`; `bossState(state): EnemyState | null`; `checkOutcome(state): 'playing' | 'won' | 'lost'`.

**Шаги:**
1. Падающие тесты: крыса появляется в 15-й волне, когда появилось 60 % её врагов, и не входит в счёт врагов волны; у крысы 5 попаданий; победа — когда 15-я волна зачищена; поражение — когда здоровье кота упало до нуля; фаза состояния меняется на `won`/`lost`.
2. Реализовать босса и исход партии.
3. `npm test && npm run typecheck`, коммит «Крыса-босс, победа и поражение».

---

### Task 1.11: Бот и прогон

**Files:**
- Create: `src/core/bot.ts`, `src/core/run.ts`
- Test: `tests/core/bot.test.ts`, `tests/core/run.test.ts`

**Interfaces:**
- `bot.ts`: `botInput(state): BotAction | null` — `BotAction = { type: 'target'; enemyId: number } | { type: 'item'; itemId: number } | { type: 'ability'; kind: 'yell' | 'laser' } | { type: 'upgrade'; id: string }`; бот выбирает ближайшего врага, если нечего есть — ближайший предмет, изредка применяет способность.
- `run.ts`: `runGame(seed: number, maxSeconds: number): RunResult` — прогон партии ботом; `RunResult = { outcome: 'won' | 'lost' | 'timeout'; wave: number; age: CatAge; health: number; hunger: number; kills: number; itemsUsed: number; upgrades: Record<string, number> }`; `runMany(seeds: number[], maxSeconds: number): RunSummary` — доли побед, средняя волна, причины гибели.

**Шаги:**
1. Падающие тесты: бот в пустой комнате не паникует и возвращает `null`; две партии с одним зерном дают одинаковый результат; прогон 20 партий даёт долю побед в [0, 1] и конечное время; бот ест предметы, когда они есть.
2. Реализовать бота и прогон; отчёт `npm run balance -- --seeds 50` печатает доли побед, среднюю волну смерти и топ причин гибели.
3. `npm test && npm run typecheck`, коммит «Бот и прогон».

---

### Task 1.12: Итог этапа — прогон баланса и отчёт

**Files:**
- Modify: `package.json` (скрипт `balance`)
- Create: `docs/superpowers/plans/2026-12-07-gamecat-01-report.md`

**Шаги:**
1. Прогнать бота на 50 партиях, записать доли побед, среднюю волну и причины гибели в отчёт.
2. Сверить числа с дизайном: пороги возраста должны срабатывать примерно на волнах 4–5, 9 и 13 (дизайн 6.6). Если не сходится — править числа в `src/config/` и перепрогонять.
3. `npm test && npm run typecheck`, коммит «Отчёт по балансу этапа 1».

---

## Что дальше

После этапа 1 пишется план этапа 2: игровой цикл, ввод, шкалы, экраны и эффекты. Требования к нему — в передаточном документе этапа 0 и в этом плане: вход сборки должен включать игровую страницу, а ядро должно оставаться независимым от отрисовки.
