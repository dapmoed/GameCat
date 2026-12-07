/**
 * Клей страницы листа образцов: холст, подгонка под окно, цикл кадров и
 * кнопки звуков.
 *
 * Рисует лист модуль `src/sheet.ts` — он чистый и ничего не знает о DOM.
 * Здесь только то, что связано со страницей: холст, кнопки и время.
 *
 * Подписи звуков набраны в `SOUND_NAMES` с типом `Record<SoundId, string>`,
 * поэтому компилятор не даст забыть подпись нового звука: `SOUND_IDS` без
 * соответствующей подписи не соберётся.
 */
import { drawSheet, fitSheet } from './sheet';
import { fitCanvas } from './render/canvas';
import { createPlayer } from './audio/player';
import { SOUND_IDS } from './audio/sounds';
import type { SoundId } from './audio/sounds';
import { loadRedesignAssets } from './redesign/loader';

/** Русские названия звуков для кнопок. */
const SOUND_NAMES: Record<SoundId, string> = {
  pounce: 'Прыжок кота',
  bite: 'Укус',
  hurt: 'Боль кота',
  buff: 'Бафф',
  poison: 'Яд',
  waveEnd: 'Конец волны',
  win: 'Победа',
  lose: 'Поражение',
  throw: 'Бросок',
  yell: 'Мяу',
  laser: 'Лазер',
  pickup: 'Подбор предмета',
};

/** Идентификатор холста листа на странице. */
const CANVAS_ID = 'sheet';

/** Идентификатор блока кнопок звуков на странице. */
const SOUNDS_ID = 'sounds';

/** Холст листа: без него страница не имеет смысла. */
function findCanvas(): HTMLCanvasElement {
  const element = document.getElementById(CANVAS_ID);
  if (!(element instanceof HTMLCanvasElement)) {
    throw new Error('лист образцов: холст не найден');
  }
  return element;
}

/** Блок, куда кладутся кнопки звуков. */
function findSounds(): HTMLElement {
  const element = document.getElementById(SOUNDS_ID);
  if (!element) throw new Error('лист образцов: блок звуков не найден');
  return element;
}

/**
 * Ширина, доступная листу. Берётся меньшая из ширины окна и ширины
 * документа: в мобильном браузере окно расширяется под холст, который в него
 * не влез, и лист посчитал бы себя шириной во всё окно.
 */
function viewportWidth(): number {
  const doc = document.documentElement.clientWidth;
  return Math.min(window.innerWidth, doc) || window.innerWidth;
}

/** Кладёт кнопки звуков: по одной на каждый звук игры. */
function addSoundButtons(box: HTMLElement): void {
  const player = createPlayer();
  for (const id of SOUND_IDS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = SOUND_NAMES[id];
    button.addEventListener('click', () => player.play(id));
    box.appendChild(button);
  }
}

/**
 * Лист на странице: холст, подгонка и цикл кадров.
 *
 * Буфер холста пересоздаётся только когда размер изменился: присваивание
 * `canvas.width` очищает холст, поэтому в каждом кадре это делать нельзя.
 */
class SheetPage {
  /** Холст листа. */
  private readonly canvas: HTMLCanvasElement;

  /** Контекст холста: пересоздаётся вместе с буфером. */
  private ctx: CanvasRenderingContext2D | null = null;

  /** Масштаб листа относительно логического размера. */
  private scale = 1;

  /** Размер буфера, под который настроен контекст. */
  private appliedWidth = 0;

  /** Высота буфера, под которую настроен контекст. */
  private appliedHeight = 0;

  /** Плотность пикселей, под которую настроен контекст. */
  private appliedRatio = 0;

  /** Момент листа в секундах: фиксированный или бегущий. */
  private readonly frozen: boolean;

  /** Фиксированный момент листа, если он задан адресом. */
  private readonly fixed: number;

  /** Когда началась страница: отсчёт бегущего времени. */
  private readonly started = performance.now();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const fixed = SheetPage.fixedTime();
    this.frozen = fixed !== null;
    this.fixed = fixed ?? 0;
  }

  /** Фиксированный момент листа из адреса страницы. */
  private static fixedTime(): number | null {
    const param = new URLSearchParams(location.search).get('t');
    if (param === null) return null;
    const value = Number(param);
    return Number.isFinite(value) ? value : null;
  }

  /** Текущий момент листа в секундах. */
  private now(): number {
    return (performance.now() - this.started) / 1000;
  }

  /** Подгоняет лист под ширину окна; буфер трогается только при изменении. */
  private fit(): void {
    const fit = fitSheet(viewportWidth());
    const ratio = window.devicePixelRatio || 1;
    this.scale = fit.scale;

    const changed =
      fit.cssWidth !== this.appliedWidth ||
      fit.cssHeight !== this.appliedHeight ||
      ratio !== this.appliedRatio;
    if (!changed && this.ctx) return;

    this.ctx = fitCanvas(this.canvas, fit.cssWidth, fit.cssHeight, ratio);
    this.appliedWidth = fit.cssWidth;
    this.appliedHeight = fit.cssHeight;
    this.appliedRatio = ratio;
  }

  /** Рисует лист в момент `t`. */
  private render(t: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.save();
    ctx.scale(this.scale, this.scale);
    drawSheet(ctx, t);
    ctx.restore();
  }

  /** Запускает лист: подгонка, первый кадр и цикл. */
  start(): void {
    this.fit();
    this.render(this.frozen ? this.fixed : this.now());

    window.addEventListener('resize', () => {
      this.fit();
      this.render(this.frozen ? this.fixed : this.now());
    });

    if (this.frozen) return;

    const loop = () => {
      this.render(this.now());
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

/** Собирает страницу: кнопки звуков и лист. */
async function start(): Promise<void> {
  addSoundButtons(findSounds());
  // Лист показывает тот же арт, что и игра: сначала грузятся картинки пакета.
  await loadRedesignAssets();
  new SheetPage(findCanvas()).start();
}

void start();
