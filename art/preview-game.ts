/**
 * Живая страница со всем пиксельным артом игры.
 *
 * Спрайты рисуются прямо из `src/art/` — теми же функциями, что и в игре, —
 * поэтому на странице видно ровно то, что увидит игрок.
 *
 * Страница открывается dev-сервером: http://localhost:5173/art/preview-game.html
 */
import { PixelCanvas, scaleNearest } from '../src/art/pixel';
import {
  CAT_AGES,
  CAT_POSES,
  ENEMY_DIRS,
  ENEMY_KINDS,
  badgeSprite,
  catSprite,
  decoySprite,
  enemySprite,
  glintSprite,
  itemSprite,
  ITEM_KINDS,
  yarnSprite,
} from '../src/art/sprites';
import { decorSprite, floorSprite, furnitureSprite, roomSprite, ROOM_IDS } from '../src/art/rooms';
import {
  ABILITY_KINDS,
  UPGRADE_IDS,
  abilityIconSprite,
  barFrameSprite,
  buttonSprite,
  panelSprite,
  upgradeIconSprite,
} from '../src/art/ui';
import {
  ageBurstSprite,
  ballMarkSprite,
  biteSprite,
  buffBadgeSprite,
  hurtRingSprite,
  laserBurstSprite,
  missSprite,
  pickupSprite,
  poisonVeilSprite,
  roomWipeSprite,
  stunStarsSprite,
  targetMarkSprite,
  yellRingSprite,
} from '../src/art/effects';

/** Насколько увеличен спрайт на странице. */
const ZOOM = 3;

/** Имя комнаты по-русски. */
const ROOM_NAMES: Record<string, string> = {
  kitchen: 'Кухня',
  pantry: 'Кладовая',
  attic: 'Чердак',
};

/** Название возраста кота по-русски. */
const AGE_NAMES: Record<string, string> = {
  kitten: 'Котёнок',
  teen: 'Подросток',
  adult: 'Взрослый',
  senior: 'Пожилой',
};

/** Название позы по-русски. */
const POSE_NAMES: Record<string, string> = {
  sit: 'сидит',
  pounce: 'прыжок',
  bite: 'укус',
  yell: 'крик',
  laser: 'лазер',
  hurt: 'боль',
  sad: 'грусть',
};

/** Название вида врага по-русски. */
const ENEMY_NAMES: Record<string, string> = {
  mouse: 'мышь',
  cockroach: 'таракан',
  poisonMouse: 'ядовитая мышь',
  poisonCockroach: 'ядовитый таракан',
  boostMouse: 'мышь-разгон',
  fullCockroach: 'таракан-сытость',
  goldMouse: 'золотая мышь',
  rat: 'крыса',
};

/** Название предмета по-русски. */
const ITEM_NAMES: Record<string, string> = {
  fish: 'рыба',
  milk: 'молоко',
  catnip: 'кошачья мята',
  vitamin: 'витамин',
  cheese: 'сыр',
  driedFish: 'сушёная рыба',
  valerian: 'валериана',
  sausage: 'колбаса',
  sourCream: 'сметана',
};

/** Название улучшения по-русски. */
const UPGRADE_NAMES: Record<string, string> = {
  health: 'здоровье',
  stomach: 'желудок',
  paws: 'лапы',
  hide: 'прыгучесть',
  gut: 'устойчивость',
  sense: 'чутьё',
  luck: 'удача',
  accuracy: 'точность',
  voice: 'голос',
  laser: 'лазер',
};

/** Название способности по-русски. */
const ABILITY_NAMES: Record<string, string> = {
  ball: 'клубок',
  yell: 'крик',
  laser: 'лазер',
};

/** Ячейка с подписью. */
interface Cell {
  /** Заголовок ячейки. */
  title: string;
  /** Подпись под картинкой. */
  note: string;
  /** Спрайт. */
  sprite: PixelCanvas;
  /** Спрайт для анимации: кадры. */
  frames?: PixelCanvas[];
  /** Показывать на клетчатом фоне. */
  checker?: boolean;
}

/** Создаёт элемент ячейки. */
function cell(title: string, note: string, sprite: PixelCanvas, extra: Partial<Cell> = {}): Cell {
  return { title, note, sprite, ...extra };
}

/** Рисует спрайт на холст страницы. */
function paint(canvas: HTMLCanvasElement, sprite: PixelCanvas, zoom: number): void {
  // Крупные слои (комнаты, пелена) показываем без увеличения: иначе они
  // ломают сетку страницы.
  const factor = Math.max(1, Math.min(zoom, Math.floor(120 / Math.max(sprite.width, sprite.height))));
  const big = scaleNearest(sprite, factor);
  canvas.width = big.width;
  canvas.height = big.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Буфер спрайта кладётся через ImageData: альфа сохраняется как есть,
  // без смешивания с фоном.
  const buffer = document.createElement('canvas');
  buffer.width = big.width;
  buffer.height = big.height;
  const bufferCtx = buffer.getContext('2d');
  if (!bufferCtx) return;
  const image = new ImageData(new Uint8ClampedArray(big.data), big.width, big.height);
  bufferCtx.putImageData(image, 0, 0);
  ctx.drawImage(buffer, 0, 0);
}

/** Все клетки страницы. */
function buildCells(): Cell[] {
  const cells: Cell[] = [];

  // Кот: каждый возраст и каждая поза, два кадра покачивания хвоста.
  for (const age of CAT_AGES) {
    for (const pose of CAT_POSES) {
      cells.push(
        cell(
          `${AGE_NAMES[age]}, ${POSE_NAMES[pose]}`,
          'два кадра хвоста',
          catSprite(age, pose, 0),
          { frames: [catSprite(age, pose, 0), catSprite(age, pose, 1)] },
        ),
      );
    }
  }

  // Враги: вид, направление, шаг, оглушение.
  for (const kind of ENEMY_KINDS) {
    for (const dir of ENEMY_DIRS) {
      cells.push(
        cell(
          `${ENEMY_NAMES[kind]}, ${dir}`,
          'шаг',
          enemySprite(kind, dir, 0),
          {
            frames: [enemySprite(kind, dir, 0), enemySprite(kind, dir, 1)],
          },
        ),
      );
    }
    cells.push(
      cell(`${ENEMY_NAMES[kind]}, оглушён`, 'лежит на спине', enemySprite(kind, 'right', 0, true)),
    );
  }

  // Знаки над врагами.
  for (const kind of ['skull', 'bolt', 'glow'] as const) {
    cells.push(cell(`знак ${kind}`, 'над врагом', badgeSprite(kind)));
  }

  // Предметы: в каждой комнате, где они лежат.
  for (const kind of ITEM_KINDS) {
    for (const room of ROOM_IDS) {
      cells.push(cell(`${ITEM_NAMES[kind]}`, ROOM_NAMES[room], itemSprite(kind, room)));
    }
  }

  // Блик и клубок.
  cells.push(cell('блик', 'мигает на предмете', glintSprite()));
  cells.push(cell('клубок', 'снаряд', yarnSprite()));

  // Обманки: три вида в каждой комнате.
  for (const room of ROOM_IDS) {
    for (let variant = 0; variant < 3; variant++) {
      cells.push(cell(`обманка ${variant + 1}`, ROOM_NAMES[room], decoySprite(variant, room)));
    }
  }

  // Эффекты.
  const effects: [string, PixelCanvas][] = [
    ['укус', biteSprite()],
    ['промах', missSprite()],
    ['кольцо урона', hurtRingSprite()],
    ['подбор', pickupSprite()],
    ['звёзды оглушения', stunStarsSprite()],
    ['вспышка лазера', laserBurstSprite()],
    ['кольцо крика', yellRingSprite()],
    ['метка цели', targetMarkSprite()],
    ['метка броска', ballMarkSprite()],
    ['смена возраста', ageBurstSprite()],
    ['полоса смены комнаты', roomWipeSprite()],
    ['пелена яда', poisonVeilSprite()],
  ];
  for (const [title, sprite] of effects) {
    cells.push(cell(title, 'эффект', sprite));
  }

  for (const kind of ['haste', 'full', 'doubleXp'] as const) {
    cells.push(cell(`значок ${kind}`, 'бафф', buffBadgeSprite(kind)));
  }

  // Интерфейс.
  cells.push(cell('панель', '238×48', panelSprite(238, 48)));
  cells.push(cell('кнопка', '158×42', buttonSprite('Мяу!', false)));
  cells.push(cell('кнопка нажата', '158×42', buttonSprite('Мяу!', true)));
  cells.push(cell('рамка шкалы', '238×18', barFrameSprite(238, 18)));
  for (const id of UPGRADE_IDS) {
    cells.push(cell(UPGRADE_NAMES[id] ?? id, 'улучшение', upgradeIconSprite(id)));
  }
  for (const kind of ABILITY_KINDS) {
    cells.push(cell(ABILITY_NAMES[kind] ?? kind, 'способность', abilityIconSprite(kind)));
  }

  return cells;
}

/** Комнаты: пол, мебель, декор и собранный кадр. */
function buildRoomCards(): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'rooms';
  for (const room of ROOM_IDS) {
    const card = document.createElement('div');
    card.className = 'room';

    const title = document.createElement('h3');
    title.textContent = ROOM_NAMES[room];
    card.append(title);

    for (const [name, sprite] of [
      ['пол', floorSprite(room)],
      ['мебель', furnitureSprite(room)],
      ['декор', decorSprite(room)],
      ['комната целиком', roomSprite(room, 270, 480)],
    ] as [string, PixelCanvas][]) {
      const box = document.createElement('div');
      box.className = 'roomLayer';
      const canvas = document.createElement('canvas');
      const zoom = name === 'комната целиком' ? 1 : 1;
      paint(canvas, sprite, zoom);
      const label = document.createElement('span');
      label.textContent = `${name} · ${sprite.width}×${sprite.height}`;
      box.append(canvas, label);
      card.append(box);
    }

    wrap.append(card);
  }
  return wrap;
}

/** Запускает страницу. */
function main(): void {
  const root = document.getElementById('root');
  if (!root) return;

  const intro = document.createElement('p');
  intro.className = 'lead';
  intro.textContent =
    'Все спрайты игры: кот, враги, предметы, обманки, комнаты, интерфейс и эффекты. ' +
    'Картинки нарисованы теми же функциями, что и в игре, поэтому здесь и в бою они совпадают пиксель в пиксель.';
  root.append(intro);

  const sections: [string, Cell[]][] = [];

  /** Кадры анимации по клеткам. */
  const frames = new Map<HTMLElement, PixelCanvas[]>();

  const cells = buildCells();
  sections.push(['Спрайты', cells]);

  for (const [title, list] of sections) {
    const section = document.createElement('section');
    const heading = document.createElement('h2');
    heading.textContent = title;
    section.append(heading);
    const grid = document.createElement('div');
    grid.className = 'grid';
    for (const item of list) {
      const box = document.createElement('figure');
      box.className = 'cell';
      const canvas = document.createElement('canvas');
      paint(canvas, item.sprite, ZOOM);
      const caption = document.createElement('figcaption');
      caption.textContent = `${item.title} — ${item.note}`;
      box.append(canvas, caption);
      if (item.frames) {
        box.classList.add('animated');
        frames.set(box, item.frames);
      }
      grid.append(box);
    }
    section.append(grid);
    root.append(section);
  }

  const roomSection = document.createElement('section');
  const roomHeading = document.createElement('h2');
  roomHeading.textContent = 'Комнаты';
  roomSection.append(roomHeading, buildRoomCards());
  root.append(roomSection);

  // Анимация: клетки с кадрами проигрывают их по очереди.
  let phase = 0;
  const tick = (): void => {
    phase = (phase + 1) % 2;
    for (const [box, list] of frames) {
      const canvas = box.querySelector('canvas');
      if (canvas) paint(canvas, list[phase], ZOOM);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

main();
