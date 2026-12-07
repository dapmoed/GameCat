/**
 * Сборка всех выгружаемых ресурсов GameCat.
 *
 * Здесь описано, какие спрайты существуют, как они называются в файлах, в какие
 * листы кадров собираются и по каким правилам считается опорная точка.
 *
 * Правило опорной точки (anchor) взято из правил игры:
 *   - кот — центр по X, низ по Y: лапы стоят на полу;
 *   - враг — центр по X и по Y: начало координат врага в центре тела,
 *     половина ширины тела — это `ENEMIES[kind].radius`;
 *   - предмет и обманка — центр по X и по Y: предмет рисуется вокруг центра;
 *   - эффект — центр по X и по Y: спрайты эффектов центрированы в холсте;
 *   - иконка — центр по X и по Y;
 *   - панель, рамка шкалы и слой комнаты — левый верхний угол (0, 0).
 *
 * Опорная точка в пикселях сетки: пиксель PNG натурального размера равен
 * пикселю сетки, поэтому при ×2 она просто удваивается.
 */
import { PixelCanvas } from '../../src/art/pixel.ts';

/** Каталоги выгрузки относительно корня репозитория. */
export const DIRS = {
  sprites: 'art/export/sprites',
  sprites2x: 'art/export/sprites-2x',
  sheets: 'art/export/sheets',
};

/** Кадры анимации кота: покачивание хвоста. */
const CAT_FRAMES = 2;

/** Кадры шага врага. */
const ENEMY_FRAMES = 2;

/** Длительность кадра анимации кота, мс. */
const CAT_FRAME_MS = 180;

/** Длительность кадра шага врага, мс. */
const ENEMY_FRAME_MS = 120;

/** Варианты обманки. */
const DECOY_VARIANTS = [0, 1, 2];

/**
 * Панели и рамки шкал: размеры взяты из `HUD` в `src/config/screen.ts`.
 *
 * @type {ReadonlyArray<{key: string, w: number, h: number, frame: boolean}>}
 */
const HUD_BOXES = [
  { key: 'health-bar', w: 238, h: 18, frame: true },
  { key: 'hunger-bar', w: 238, h: 18, frame: true },
  { key: 'xp-bar', w: 238, h: 10, frame: true },
  { key: 'wave', w: 158, h: 34, frame: false },
  { key: 'counter', w: 238, h: 24, frame: false },
  { key: 'hint', w: 238, h: 30, frame: false },
  { key: 'yell', w: 158, h: 42, frame: false },
  { key: 'ball', w: 158, h: 42, frame: false },
  { key: 'pause', w: 54, h: 34, frame: false },
];

/**
 * Спрайты эффектов: игровой id, функция арт-слоя и группа листа.
 *
 * @type {ReadonlyArray<{key: string, id: string, fn: string, args: readonly any[], sheet: string, durationMs: number|null, notes: string}>}
 */
const EFFECT_SPRITES = [
  {
    key: 'bite',
    id: 'bite',
    fn: 'biteSprite',
    args: [],
    sheet: 'fx-impacts',
    durationMs: 250,
    notes: 'Вспышка укуса, `EFFECTS.bite` = 0,25 с.',
  },
  {
    key: 'miss',
    id: 'miss',
    fn: 'missSprite',
    args: [],
    sheet: 'fx-impacts',
    durationMs: 400,
    notes: 'Промах, `EFFECTS.miss` = 0,4 с.',
  },
  {
    key: 'hurt-ring',
    id: 'hurt',
    fn: 'hurtRingSprite',
    args: [],
    sheet: 'fx-impacts',
    durationMs: 400,
    notes: 'Кольцо урона коту, `EFFECTS.hurt` = 0,4 с.',
  },
  {
    key: 'pickup',
    id: 'pickup',
    fn: 'pickupSprite',
    args: [],
    sheet: 'fx-impacts',
    durationMs: 500,
    notes: 'Вспышка подбора предмета; отдельного id в `src/config/effects.ts` нет.',
  },
  {
    key: 'laser-burst',
    id: 'laser',
    fn: 'laserBurstSprite',
    args: [],
    sheet: 'fx-impacts',
    durationMs: 350,
    notes: 'Вспышка лазера, `EFFECTS.laser` = 0,35 с.',
  },
  {
    key: 'age-burst',
    id: 'age',
    fn: 'ageBurstSprite',
    args: [],
    sheet: 'fx-impacts',
    durationMs: 1600,
    notes: 'Смена возраста, `EFFECTS.age` = 1,6 с.',
  },
  {
    key: 'yell-ring',
    id: 'yell',
    fn: 'yellRingSprite',
    args: [],
    sheet: 'fx-impacts',
    durationMs: 600,
    notes: 'Кольца крика, `EFFECTS.yell` = 0,6 с.',
  },
  {
    key: 'target-mark',
    id: 'targetMark',
    fn: 'targetMarkSprite',
    args: [],
    sheet: 'fx-impacts',
    durationMs: null,
    notes: 'Метка цели; живёт, пока враг стоит в очереди на бросок.',
  },
  {
    key: 'ball-mark',
    id: 'ballMark',
    fn: 'ballMarkSprite',
    args: [],
    sheet: 'fx-impacts',
    durationMs: null,
    notes: 'Метка броска; живёт, пока клубок готов.',
  },
  {
    key: 'stun-stars',
    id: 'stunStars',
    fn: 'stunStarsSprite',
    args: [],
    sheet: 'fx-stun-stars',
    durationMs: 3000,
    notes: 'Звёздочки оглушения; `ABILITIES.yell.stunTime` = 3 с.',
  },
  {
    key: 'room-wipe',
    id: 'room',
    fn: 'roomWipeSprite',
    args: [],
    sheet: 'fx-room-wipe',
    durationMs: 1600,
    notes: 'Шторка смены комнаты, `EFFECTS.room` = 1,6 с.',
  },
  {
    key: 'poison-veil',
    id: 'poison',
    fn: 'poisonVeilSprite',
    args: [],
    sheet: 'fx-poison-veil',
    durationMs: 1200,
    notes: 'Пелена отравления, `EFFECTS.poison` = 1,2 с. Альфа 40 задана намеренно.',
  },
  {
    key: 'buff-badge-haste',
    id: 'buffBadge',
    idFromArgs: true,
    fn: 'buffBadgeSprite',
    args: ['haste'],
    sheet: 'fx-buff-badges',
    durationMs: null,
    notes: 'Значок баффа «Разгон» (`BuffKind.haste`).',
  },
  {
    key: 'buff-badge-full',
    id: 'buffBadge',
    idFromArgs: true,
    fn: 'buffBadgeSprite',
    args: ['full'],
    sheet: 'fx-buff-badges',
    durationMs: null,
    notes: 'Значок баффа «Сытость» (`BuffKind.full`).',
  },
  {
    key: 'buff-badge-double-xp',
    id: 'buffBadge',
    idFromArgs: true,
    fn: 'buffBadgeSprite',
    args: ['doubleXp'],
    sheet: 'fx-buff-badges',
    durationMs: null,
    notes: 'Значок баффа «Опыт ×2» (`BuffKind.doubleXp`).',
  },
];

/** Опорная точка: центр по X и по Y. */
function anchorCenter(canvas) {
  return { x: Math.round(canvas.width / 2), y: Math.round(canvas.height / 2) };
}

/** Опорная точка: центр по X, низ по Y. */
function anchorBottom(canvas) {
  return { x: Math.round(canvas.width / 2), y: canvas.height };
}

/** Опорная точка: левый верхний угол. */
function anchorTopLeft() {
  return { x: 0, y: 0 };
}

/** Зеркалит холст по горизонтали: направление «left» — это «right» наоборот. */
function mirrorCanvas(canvas) {
  const out = new PixelCanvas(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const color = canvas.get(canvas.width - 1 - x, y);
      if (color) out.set(x, y, color);
    }
  }
  return out;
}

/**
 * Загружает модули арт-слоя и конфигурации игры.
 *
 * @returns {Promise<object>}
 */
export async function loadArt() {
  const pixel = await import('../../src/art/pixel.ts');
  const sprites = await import('../../src/art/sprites.ts');
  const rooms = await import('../../src/art/rooms.ts');
  const ui = await import('../../src/art/ui.ts');
  const effects = await import('../../src/art/effects.ts');
  const palette = await import('../../src/art/palette.ts');
  const configCat = await import('../../src/config/cat.ts');
  const configEnemies = await import('../../src/config/enemies.ts');
  const configItems = await import('../../src/config/items.ts');
  const configRooms = await import('../../src/config/rooms.ts');
  const configUpgrades = await import('../../src/config/upgrades.ts');
  const configAbilities = await import('../../src/config/abilities.ts');
  const configEffects = await import('../../src/config/effects.ts');
  const configScreen = await import('../../src/config/screen.ts');
  return {
    pixel,
    sprites,
    rooms,
    ui,
    effects,
    palette,
    config: {
      cat: configCat,
      enemies: configEnemies,
      items: configItems,
      rooms: configRooms,
      upgrades: configUpgrades,
      abilities: configAbilities,
      effects: configEffects,
      screen: configScreen,
    },
  };
}

/**
 * Собирает список всех спрайтов и листов.
 *
 * @param {object} art модули арт-слоя и конфигурации
 * @returns {{assets: object[], sheets: object[]}}
 */
export function buildAssets(art) {
  const { sprites, rooms, ui, effects } = art;
  const { items: configItems, rooms: configRooms } = art.config;

  const assets = [];
  const sheets = new Map();

  /**
   * Добавляет спрайт в список и в его лист кадров.
   *
   * @param {object} asset описание спрайта
   * @param {string} sheetKey ключ листа
   */
  const add = (asset, sheetKey) => {
    assets.push(asset);
    if (!sheets.has(sheetKey)) sheets.set(sheetKey, { key: sheetKey, cells: [] });
    sheets.get(sheetKey).cells.push(asset);
  };

  /* ───────────────────────────── КОТ ───────────────────────────── */

  for (const age of sprites.CAT_AGES) {
    for (const pose of sprites.CAT_POSES) {
      for (let frame = 0; frame < CAT_FRAMES; frame++) {
        // Опорная точка берётся из игровой функции: она совпадает с тем,
        // как кот привязан к своему месту в партии.
        const built = sprites.catSpriteAnchored(age, pose, frame);
        const canvas = built.sprite;
        const file = `cat-${age}-${pose}-f${frame}.png`;
        add(
          {
            id: age,
            assetId: `cat-${age}-${pose}-f${frame}`,
            category: 'cat',
            states: [pose, `frame:${frame}`],
            canvas,
            file,
            sheetKey: `cat-${pose}`,
            anchor: built.anchor,
            direction: 'none',
            frameDurationMs: CAT_FRAME_MS,
            loop: true,
            notes: `Возраст «${age}», поза «${pose}», кадр ${frame} покачивания хвоста. Опорная точка: центр тела по X и по Y — как в игре (\`catSpriteAnchored\`).`,
          },
          `cat-${pose}`,
        );
      }
    }
  }

  /* ──────────────────────────── ВРАГИ ──────────────────────────── */

  for (const kind of sprites.ENEMY_KINDS) {
    for (const dir of ['up', 'right', 'down', 'left']) {
      for (let frame = 0; frame < ENEMY_FRAMES; frame++) {
        // «left» — зеркало «right»: так же, как в игре.
        const built = sprites.enemySpriteAnchored(kind, dir, frame);
        const canvas = built.sprite;
        const file = `enemy-${kind}-${dir}-f${frame}.png`;
        add(
          {
            id: kind,
            assetId: `enemy-${kind}-${dir}-f${frame}`,
            category: 'enemy',
            states: [dir, `frame:${frame}`],
            canvas,
            file,
            sheetKey: `enemy-${kind}`,
            anchor: built.anchor,
            direction: dir,
            frameDurationMs: ENEMY_FRAME_MS,
            loop: true,
            notes:
              dir === 'left'
                ? `Вид «${kind}», направление «left» — зеркало «right», шаг ${frame}. Опорная точка: центр по X и по Y (начало координат врага — центр тела, половина ширины тела = \`ENEMIES.${kind}.radius\`).`
                : `Вид «${kind}», направление «${dir}», шаг ${frame}. Опорная точка: центр по X и по Y (начало координат врага — центр тела, половина ширины тела = \`ENEMIES.${kind}.radius\`).`,
          },
          `enemy-${kind}`,
        );
      }
      const stunnedBuilt = sprites.enemySpriteAnchored(kind, 'right', 0, true);
      const stunned = stunnedBuilt.sprite;
      const file = `enemy-${kind}-${dir}-stunned-f0.png`;
      add(
        {
          id: kind,
          assetId: `enemy-${kind}-${dir}-stunned-f0`,
          category: 'enemy',
          states: [dir, 'stunned', 'frame:0'],
          canvas: stunned,
          file,
          sheetKey: `enemy-${kind}`,
          anchor: stunnedBuilt.anchor,
          direction: dir,
          frameDurationMs: null,
          loop: false,
          notes: `Вид «${kind}», оглушён (лежит на спине). Спрайт оглушения не зависит от направления, поэтому файлы всех направлений содержат одну и ту же картинку.`,
        },
        `enemy-${kind}`,
      );
    }
  }

  /* ─────────────────────────── ПРЕДМЕТЫ ─────────────────────────── */

  for (const def of configItems.ITEMS) {
    const kind = def.kind;
    const firstRoom = def.rooms[0];
    const canonicalBuilt = sprites.itemSpriteAnchored(kind, firstRoom);
    const canonical = canonicalBuilt.sprite;
    add(
      {
        id: kind,
        assetId: `item-${kind}`,
        category: 'item',
        states: [firstRoom, 'default'],
        canvas: canonical,
        file: `item-${kind}.png`,
        sheetKey: `item-${kind}`,
        anchor: canonicalBuilt.anchor,
        direction: 'none',
        frameDurationMs: null,
        loop: false,
        notes: `Предмет «${kind}» в цветах комнаты «${firstRoom}» (первая комната из \`ITEMS\`). Опорная точка: центр по X и по Y — предмет рисуется вокруг центра.`,
      },
      `item-${kind}`,
    );
    for (const room of def.rooms) {
      const built = sprites.itemSpriteAnchored(kind, room);
      const canvas = built.sprite;
      add(
        {
          id: kind,
          assetId: `item-${kind}-${room}`,
          category: 'item',
          states: [room],
          canvas,
          file: `item-${kind}-${room}.png`,
          sheetKey: `item-${kind}`,
          anchor: built.anchor,
          direction: 'none',
          frameDurationMs: null,
          loop: false,
          notes: `Предмет «${kind}» в цветах комнаты «${room}». Опорная точка: центр по X и по Y.`,
        },
        `item-${kind}`,
      );
    }
  }

  /* ─────────────────────────── ОБМАНКИ ─────────────────────────── */

  for (const room of configRooms.ROOM_IDS) {
    for (const variant of DECOY_VARIANTS) {
      const built = sprites.decoySpriteAnchored(variant, room);
      const canvas = built.sprite;
      add(
        {
          id: 'decoy',
          assetId: `decoy-${room}-${variant}`,
          category: 'decoy',
          states: [room, `variant:${variant}`],
          canvas,
          file: `decoy-${room}-${variant}.png`,
          sheetKey: `decoy-${room}`,
          anchor: built.anchor,
          direction: 'none',
          frameDurationMs: null,
          loop: false,
          notes: `Обманка ${variant} в комнате «${room}»: пятно на плитке. Опорная точка: центр по X и по Y.`,
        },
        `decoy-${room}`,
      );
    }
  }

  /* ───────────────────────── ПРОЧЕЕ (МИС) ───────────────────────── */

  const glintBuilt = sprites.glintSpriteAnchored();
  const glint = glintBuilt.sprite;
  add(
    {
      id: 'glint',
      assetId: 'glint',
      category: 'misc',
      states: ['hiddenItem'],
      canvas: glint,
      file: 'glint.png',
      sheetKey: 'misc',
      anchor: glintBuilt.anchor,
      direction: 'none',
      frameDurationMs: null,
      loop: false,
      notes: 'Блик скрытого предмета. Опорная точка: центр по X и по Y.',
    },
    'misc',
  );

  const yarnBuilt = sprites.yarnSpriteAnchored();
  const yarn = yarnBuilt.sprite;
  add(
    {
      id: 'yarn',
      assetId: 'yarn',
      category: 'misc',
      states: ['ball'],
      canvas: yarn,
      file: 'yarn.png',
      sheetKey: 'misc',
      anchor: yarnBuilt.anchor,
      direction: 'none',
      frameDurationMs: null,
      loop: false,
      notes: 'Клубок пряжи — снаряд способности «ball». Опорная точка: центр по X и по Y.',
    },
    'misc',
  );

  for (const kind of ['skull', 'bolt', 'glow']) {
    const built = sprites.badgeSpriteAnchored(kind);
    const canvas = built.sprite;
    add(
      {
        id: kind,
        assetId: `badge-${kind}`,
        category: 'misc',
        states: ['enemyBadge'],
        canvas,
        file: `badge-${kind}.png`,
        sheetKey: 'misc',
        anchor: anchorCenter(canvas),
        direction: 'none',
        frameDurationMs: null,
        loop: false,
        notes: `Значок «${kind}» поверх врага. Опорная точка: центр по X и по Y.`,
      },
      'misc',
    );
  }

  /* ─────────────────────────── КОМНАТЫ ─────────────────────────── */

  for (const room of configRooms.ROOM_IDS) {
    const layers = [
      { key: 'floor', canvas: rooms.floorSprite(room) },
      { key: 'furniture', canvas: rooms.furnitureSprite(room) },
      { key: 'decor', canvas: rooms.decorSprite(room) },
    ];
    for (const layer of layers) {
      add(
        {
          id: room,
          assetId: `room-${room}-${layer.key}`,
          category: 'room',
          states: [layer.key],
          canvas: layer.canvas,
          file: `room-${room}-${layer.key}.png`,
          sheetKey: `room-${room}`,
          anchor: anchorTopLeft(),
          direction: 'none',
          frameDurationMs: null,
          loop: false,
          notes: `Слой «${layer.key}» комнаты «${room}», размер ${layer.canvas.width}×${layer.canvas.height} — вся сетка 270×480. Опорная точка: левый верхний угол поля.`,
        },
        `room-${room}`,
      );
    }
  }

  /* ────────────────────────── ИНТЕРФЕЙС ────────────────────────── */

  for (const box of HUD_BOXES) {
    const canvas = ui.panelSprite(box.w, box.h);
    add(
      {
        id: 'panel',
        assetId: `ui-panel-${box.key}-${box.w}x${box.h}`,
        category: 'ui',
        states: [box.key, `${box.w}x${box.h}`],
        canvas,
        file: `ui-panel-${box.key}-${box.w}x${box.h}.png`,
        sheetKey: 'ui-panels',
        anchor: anchorTopLeft(),
        direction: 'none',
        frameDurationMs: null,
        loop: false,
        notes: `Панель «${box.key}»: ${box.w}×${box.h} логических px = ${canvas.width}×${canvas.height} пикселей сетки. Опорная точка: левый верхний угол.`,
      },
      'ui-panels',
    );
    if (box.frame) {
      const frameCanvas = ui.barFrameSprite(box.w, box.h);
      add(
        {
          id: 'barFrame',
          assetId: `ui-bar-frame-${box.key}-${box.w}x${box.h}`,
          category: 'ui',
          states: [box.key, `${box.w}x${box.h}`],
          canvas: frameCanvas,
          file: `ui-bar-frame-${box.key}-${box.w}x${box.h}.png`,
          sheetKey: 'ui-bar-frames',
          anchor: anchorTopLeft(),
          direction: 'none',
          frameDurationMs: null,
          loop: false,
          notes: `Рамка шкалы «${box.key}»: ${box.w}×${box.h} логических px. Цвет полоски рисует код поверх, начиная с отступа \`BAR_FRAME_INSET\` = ${ui.BAR_FRAME_INSET}.`,
        },
        'ui-bar-frames',
      );
    }
  }

  for (const pressed of [false, true]) {
    const canvas = ui.buttonSprite('default', pressed);
    add(
      {
        id: 'button',
        assetId: `ui-button-${pressed ? 'pressed' : 'default'}`,
        category: 'ui',
        states: [pressed ? 'pressed' : 'default'],
        canvas,
        file: `ui-button-${pressed ? 'pressed' : 'default'}.png`,
        sheetKey: 'ui-buttons',
        anchor: anchorTopLeft(),
        direction: 'none',
        frameDurationMs: null,
        loop: false,
        notes: `Кнопка ${pressed ? 'в нажатом состоянии' : 'обычная'}: 158×42 логических px = ${canvas.width}×${canvas.height} пикселей сетки. Подпись в картинку не входит — текст рисует код игры.`,
      },
      'ui-buttons',
    );
  }

  for (const id of ui.UPGRADE_IDS) {
    const canvas = ui.upgradeIconSprite(id);
    add(
      {
        id,
        assetId: `ui-upgrade-${id}`,
        category: 'ui',
        states: ['upgradeIcon'],
        canvas,
        file: `ui-upgrade-${id}.png`,
        sheetKey: 'ui-upgrades',
        anchor: anchorCenter(canvas),
        direction: 'none',
        frameDurationMs: null,
        loop: false,
        notes: `Иконка улучшения «${id}» (24×24 логических px = ${canvas.width}×${canvas.height} пикселей сетки). Опорная точка: центр.`,
      },
      'ui-upgrades',
    );
  }

  for (const kind of ui.ABILITY_KINDS) {
    const canvas = ui.abilityIconSprite(kind);
    add(
      {
        id: kind,
        assetId: `ui-ability-${kind}`,
        category: 'ui',
        states: ['abilityIcon'],
        canvas,
        file: `ui-ability-${kind}.png`,
        sheetKey: 'ui-abilities',
        anchor: anchorCenter(canvas),
        direction: 'none',
        frameDurationMs: null,
        loop: false,
        notes: `Иконка способности «${kind}» (24×24 логических px = ${canvas.width}×${canvas.height} пикселей сетки). Опорная точка: центр.`,
      },
      'ui-abilities',
    );
  }

  /* ─────────────────────────── ЭФФЕКТЫ ─────────────────────────── */

  for (const spec of EFFECT_SPRITES) {
    const canvas = effects[spec.fn](...spec.args);
    const assetId = spec.idFromArgs ? spec.args[0] : spec.id;
    add(
      {
        id: assetId,
        assetId: `fx-${spec.key}`,
        category: 'effect',
        states: spec.idFromArgs ? ['buffBadge', spec.args[0]] : [spec.key],
        canvas,
        file: `fx-${spec.key}.png`,
        sheetKey: spec.sheet,
        anchor: anchorCenter(canvas),
        direction: 'none',
        frameDurationMs: spec.durationMs,
        loop: false,
        notes: `${spec.notes} Опорная точка: центр по X и по Y.`,
      },
      spec.sheet,
    );
  }

  return { assets, sheets: [...sheets.values()] };
}

/**
 * Собирает лист кадров: равные ячейки, спрайты по центру ячейки.
 *
 * @param {object[]} cells спрайты листа
 * @returns {{canvas: object, frames: object[]}}
 */
export function buildSheet(cells) {
  const cellWidth = Math.max(...cells.map((cell) => cell.canvas.width));
  const cellHeight = Math.max(...cells.map((cell) => cell.canvas.height));
  const sheet = new PixelCanvas(cellWidth * cells.length, cellHeight);
  const frames = [];

  cells.forEach((cell, index) => {
    const offsetX = index * cellWidth + Math.round((cellWidth - cell.canvas.width) / 2);
    const offsetY = Math.round((cellHeight - cell.canvas.height) / 2);
    for (let y = 0; y < cell.canvas.height; y++) {
      for (let x = 0; x < cell.canvas.width; x++) {
        const color = cell.canvas.get(x, y);
        if (color) sheet.set(offsetX + x, offsetY + y, color);
      }
    }
    frames.push({
      asset: cell,
      index,
      rect: { x: index * cellWidth, y: 0, w: cellWidth, h: cellHeight },
      offset: { x: offsetX - index * cellWidth, y: offsetY },
    });
  });

  return { canvas: sheet, frames };
}
