/**
 * Игра: цикл, ввод, экраны. Связывает ядро правил с браузером.
 *
 * Ядро остаётся независимым: приложение только читает состояние, рисует его и
 * переводит нажатия в действия правил. Шаг симуляции фиксированный (1/60 с),
 * а кадр браузера копит время и делает целое число шагов.
 */
import type { GameState } from '../core/state';
import { createGameState } from '../core/state';
import type { EnemyKind } from '../config/enemies';
import { WAVES } from '../config/waves';
import { step, STEP } from '../core/step';
import { startWave, startNextWave } from '../core/waves';
import { requestTarget } from '../core/lunge';
import { applyItem } from '../core/items';
import { useBall, useYell } from '../core/abilities';
import { applyUpgrade, offerUpgrades } from '../core/upgrades';
import type { UpgradeDef } from '../config/upgrades';
import { SCREEN } from '../config/screen';
import { ROOM_NAMES } from '../config/rooms';
import { fitCanvas, fitScreen } from '../render/canvas';
import { hitTest, pointerToLogical } from './input';
import { drawFrame } from './render';
import { hudModel, drawHud } from './hud';
import { drawHelpCard, helpCard, HELP_TIME } from './help';
import type { HelpCard } from './help';
import { screenModel } from './screens';
import type { ScreenModel } from './screens';
import { addEffect, pruneEffects } from './effects';
import type { EffectList } from './effects';
import { detectEvents, eatenPlace, takeSnapshot } from './events';
import type { GameEvent, Snapshot } from './events';
import { createPlayer } from '../audio/player';
import type { Player } from '../audio/player';

/** Названия возрастов для объявления. */
const AGE_TEXT = {
  kitten: 'Котёнок',
  teen: 'Подросток — теперь можно кидать клубок!',
  adult: 'Взрослый кот — теперь можно кричать!',
  senior: 'Пожилой кот — лазерные глаза!',
} as const;

/** Полоса вокруг поля, где нажатие ещё считается нажатием на игру, px. */
const EDGE_BAND = 14;

/** Ограничивает число отрезком. */
function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

/** Что нужно приложению снаружи. */
export interface AppDeps {
  /** Холст игры. */
  canvas: HTMLCanvasElement;
  /** Слой для экранов. */
  overlay: HTMLElement;
  /** Зерно партии. */
  seed?: number;
}

/** Игра в браузере. */
export class App {
  private readonly canvas: HTMLCanvasElement;
  private readonly overlay: HTMLElement;
  private readonly ctx: CanvasRenderingContext2D;

  /** Состояние партии — ядро. */
  state: GameState;
  /** Игровые эффекты: то, что видно, но не считается в правилах. */
  effects: EffectList = [];
  /** Партия на паузе. */
  paused = false;
  /** Предложенные улучшения — пока открыт экран выбора. */
  offer: UpgradeDef[] = [];

  /** Проигрыватель звуков: сигналы на события партии. */
  private readonly sound: Player = createPlayer();

  /** Сколько сигналов сыграно: проверка в браузере. */
  soundsPlayed = 0;

  /** Состав карточек улучшений: по нему видно, что карточки изменились. */
  private cardSignature = '';

  /** Каких врагов игрок уже видел: справка показывается только в первый раз. */
  private seenEnemies = new Set<EnemyKind>();
  /** Очередь справок: новые враги этой волны. */
  private helpQueue: EnemyKind[] = [];
  /** Показываемая сейчас справка. */
  private helpCard: HelpCard | null = null;
  /** До какого времени висит текущая справка. */
  private helpUntil = 0;
  /** Для какой волны собрана очередь справок. */
  private helpWave = 0;

  private scale = 1;
  private accumulator = 0;
  private lastFrame = 0;
  private running = false;

  constructor(deps: AppDeps) {
    this.canvas = deps.canvas;
    this.overlay = deps.overlay;
    this.state = createGameState(deps.seed ?? 1);
    this.ctx = fitCanvas(this.canvas, SCREEN.width, SCREEN.height, 1);
    this.buildOverlay();
    this.resize();
    this.bindInput();
  }

  /** Запускает цикл кадров. */
  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastFrame = 0;
    requestAnimationFrame((time) => this.frame(time));
  }

  /** Подгоняет холст под окно. */
  resize(): void {
    const fit = fitScreen(window.innerWidth, window.innerHeight);
    this.scale = fit.scale;
    fitCanvas(this.canvas, fit.cssWidth, fit.cssHeight, window.devicePixelRatio || 1);
    this.ctx.setTransform(window.devicePixelRatio || 1, 0, 0, window.devicePixelRatio || 1, 0, 0);
    this.ctx.save();
    this.ctx.scale(this.scale, this.scale);
    this.draw(0);
    this.ctx.restore();
  }

  /** Один кадр: считаем время, делаем шаги ядра и рисуем. */
  frame(now: number): void {
    if (!this.running) return;
    if (this.lastFrame === 0) this.lastFrame = now;
    const elapsed = Math.min(0.25, (now - this.lastFrame) / 1000);
    this.lastFrame = now;

    this.accumulator += elapsed;
    while (this.accumulator >= STEP) {
      this.advance(STEP);
      this.accumulator -= STEP;
    }

    this.draw(elapsed);
    requestAnimationFrame((time) => this.frame(time));
  }

  /** Один шаг ядра со слелением за событиями. */
  advance(dt: number): void {
    const state = this.state;
    // Идёт бой — правила считаются. В меню, на паузе и при выборе улучшения
    // партия стоит: кот не голодает, пока игрок думает.
    if (this.paused) return;
    if (state.phase !== 'intro' && state.phase !== 'fight') return;

    this.updateHelp(state);

    const before = takeSnapshot(state);
    const age = state.cat.age;
    const room = state.wave.room;

    step(state, dt);

    for (const event of detectEvents(before, state)) {
      this.play(event);
      this.showEvent(event, before, state);
    }

    if (state.cat.age !== age) {
      addEffect(this.effects, 'age', state.time, { text: AGE_TEXT[state.cat.age] });
    }
    if (state.wave.room !== room) {
      addEffect(this.effects, 'room', state.time, { text: ROOM_NAMES[state.wave.room] });
    }

    pruneEffects(this.effects, state.time);
  }

  /**
   * Справка о новых врагах: карточка появляется в начале волны.
   *
   * Справка не останавливает бой и не задерживает волну: карточка просто
   * висит поверх поля, пока её читают. Раньше объявление волны продлевалось
   * до конца справки, и после нажатия «Играть» поле было пустым несколько
   * секунд — игра выглядела мёртвой.
   */
  private updateHelp(state: GameState): void {
    if (state.wave.number !== this.helpWave) {
      this.helpWave = state.wave.number;
      this.helpQueue = this.newEnemiesOfWave(state);
    }

    if (this.helpCard && state.time >= this.helpUntil) this.helpCard = null;

    if (!this.helpCard) {
      const kind = this.helpQueue.shift();
      if (kind) {
        this.helpCard = helpCard(kind);
        this.helpUntil = state.time + HELP_TIME;
        this.seenEnemies.add(kind);
      }
    }
  }

  /** Новые для этой партии враги волны: в порядке их появления. */
  private newEnemiesOfWave(state: GameState): EnemyKind[] {
    const kinds: EnemyKind[] = [];
    for (const kind of state.wave.composition) {
      if (this.seenEnemies.has(kind)) continue;
      if (!kinds.includes(kind)) kinds.push(kind);
    }
    // Крыса-босс приходит вне состава волны — справка о ней тоже нужна.
    if (state.wave.number === WAVES.boss.wave && !this.seenEnemies.has(WAVES.boss.kind)) {
      kinds.push(WAVES.boss.kind);
    }
    return kinds;
  }

  /** Играет сигнал и считает его. */
  private play(id: GameEvent): void {
    this.soundsPlayed += 1;
    this.sound.play(id);
  }

  /** Показывает эффект по событию партии. */
  private showEvent(event: GameEvent, before: Snapshot, state: GameState): void {
    switch (event) {
      case 'bite': {
        const place = eatenPlace(before, state);
        addEffect(this.effects, 'bite', state.time, place ?? { x: state.cat.x, y: state.cat.y });
        return;
      }
      case 'hurt':
        addEffect(this.effects, 'hurt', state.time, { x: state.cat.x, y: state.cat.y });
        return;
      case 'poison':
        addEffect(this.effects, 'poison', state.time);
        return;
      case 'laser':
        if (state.cat.laserTarget) {
          addEffect(this.effects, 'laser', state.time, {
            x: state.cat.laserTarget.x,
            y: state.cat.laserTarget.y,
          });
        }
        return;
      default:
        return;
    }
  }

  /** Рисует кадр: поле, кот, шкалы и экран поверх. */
  draw(_elapsed: number): void {
    const ctx = this.ctx;
    ctx.save();
    // Логические пиксели игры переводятся в пиксели окна.
    ctx.scale(this.scale, this.scale);

    drawFrame(ctx, this.state, this.state.time, this.effects);
    drawHud(ctx, hudModel(this.state));

    if (this.helpCard) {
      const left = this.helpUntil - this.state.time;
      drawHelpCard(ctx, this.helpCard, Math.min(1, left / 0.5), this.state.time);
    }

    ctx.restore();
    this.updateScreen();
  }

  /** Нажатие в логических координатах. */
  tap(x: number, y: number): void {
    const state = this.state;
    if (this.paused) return;
    if (state.phase === 'menu' || state.phase === 'won' || state.phase === 'lost') return;

    const hit = hitTest(state, x, y);

    // Пауза снимается и снимает себя даже тогда, когда партия стоит.
    if (hit.type === 'pause' && (state.phase === 'fight' || state.phase === 'intro')) {
      this.togglePause();
      return;
    }
    if (this.paused) return;
    // Объявление волны и выбор улучшения: партия стоит, поле не трогаем.
    if (state.phase === 'intro' || state.phase === 'upgrade') return;

    if (hit.type === 'yell' || hit.type === 'cat') {
      if (useYell(state)) {
        this.play('yell');
        addEffect(this.effects, 'yell', state.time, { x: state.cat.x, y: state.cat.y });
      }
      return;
    }
    if (hit.type === 'item') {
      const item = state.items.find((entry) => entry.id === hit.itemId);
      if (item) {
        applyItem(state, item);
        this.play('pickup');
      }
      return;
    }
    if (hit.type === 'enemy') {
      const enemy = state.enemies.find((entry) => entry.id === hit.enemyId);
      if (!enemy) return;
      // Далёкая цель — бросок клубка, близкая — бросок кота.
      if (useBall(state, enemy.id)) {
        this.play('throw');
        return;
      }
      requestTarget(state, enemy.id);
      return;
    }
    addEffect(this.effects, 'miss', state.time, { x, y });
  }

  /** Ставит игру на паузу и снимает с неё. */
  togglePause(): void {
    if (this.state.phase === 'menu' || this.state.phase === 'won' || this.state.phase === 'lost') {
      return;
    }
    this.paused = !this.paused;
  }

  /** Начинает новую партию. */
  newGame(): void {
    this.state = createGameState((Math.floor(Date.now() % 100000) + 1) >>> 0);
    this.effects = [];
    this.paused = false;
    this.offer = [];
    this.seenEnemies = new Set<EnemyKind>();
    this.helpQueue = [];
    this.helpCard = null;
    this.helpWave = 0;
    startWave(this.state, 1);
  }

  /** Применяет улучшение и начинает следующую волну. */
  chooseUpgrade(id: string): void {
    if (this.state.phase !== 'upgrade') return;
    applyUpgrade(this.state, id);
    this.offer = [];
    startNextWave(this.state);
  }

  /**
   * Читает нажатие указателя и переводит его в логические координаты.
   *
   * Слушаем окно, а не холст: враг появляется ровно на краю поля, и нажатие
   * в крайний пиксель уходило мимо холста — игрок думал, что игра не
   * реагирует. Поэтому ловим нажатие в полосе вокруг поля и прижимаем
   * координаты к границам экрана.
   */
  private bindInput(): void {
    const onPointer = (event: PointerEvent): void => {
      const rect = this.canvas.getBoundingClientRect();
      const band = EDGE_BAND;
      if (
        event.clientX < rect.left - band ||
        event.clientX > rect.right + band ||
        event.clientY < rect.top - band ||
        event.clientY > rect.bottom + band
      ) {
        return;
      }
      const point = pointerToLogical(event.clientX, event.clientY, rect, this.scale);
      this.tap(
        clamp(point.x, 0, SCREEN.width),
        clamp(point.y, 0, SCREEN.height),
      );
    };
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('resize', () => this.resize());
  }

  /** Создаёт слой экранов. */
  private buildOverlay(): void {
    this.overlay.innerHTML = `
      <div class="screen" hidden>
        <h1 class="screen-title"></h1>
        <p class="screen-subtitle"></p>
        <div class="cards"></div>
        <button class="screen-button" type="button"></button>
      </div>`;
  }

  /** Показывает нужный экран. */
  private updateScreen(): void {
    const state = this.state;
    if (state.phase === 'upgrade' && this.offer.length === 0) {
      this.offer = offerUpgrades(state);
    }
    if (state.phase !== 'upgrade') this.offer = [];

    const model = screenModel(state, this.paused, this.offer);
    this.applyScreen(model);
  }

  /** Переносит модель экрана в разметку. */
  private applyScreen(model: ScreenModel): void {
    const screen = this.overlay.querySelector('.screen') as HTMLElement;
    const title = this.overlay.querySelector('.screen-title') as HTMLElement;
    const subtitle = this.overlay.querySelector('.screen-subtitle') as HTMLElement;
    const cards = this.overlay.querySelector('.cards') as HTMLElement;
    const button = this.overlay.querySelector('.screen-button') as HTMLButtonElement;

    screen.hidden = !model.visible;
    screen.className = `screen screen--${model.id}`;
    title.textContent = model.title;
    subtitle.textContent = model.subtitle;

    // Карточки пересоздаются только когда их состав изменился: если пересоздавать
    // их каждый кадр, нажатие не успевает завершиться — элемент исчезает из
    // документа между нажатием и отпусканием, и браузер не шлёт событие click.
    const signature = model.cards.map((card) => `${card.id}:${card.level}`).join('|');
    if (signature !== this.cardSignature) {
      this.cardSignature = signature;
      cards.innerHTML = '';
      for (const card of model.cards) {
        const element = document.createElement('button');
        element.type = 'button';
        element.className = 'card';
        element.innerHTML = `
        <span class="card-name"></span>
        <span class="card-desc"></span>
        <span class="card-level"></span>`;
        (element.querySelector('.card-name') as HTMLElement).textContent = card.name;
        (element.querySelector('.card-desc') as HTMLElement).textContent = card.description;
        (element.querySelector('.card-level') as HTMLElement).textContent =
          `уровень ${card.level} из ${card.maxLevel}`;
        element.addEventListener('click', () => this.chooseUpgrade(card.id));
        cards.appendChild(element);
      }
    }

    button.textContent = model.button;
    button.hidden = model.button === '';
    button.onclick = (): void => {
      if (model.id === 'menu') this.newGame();
      else if (model.id === 'pause') this.paused = false;
      else if (model.id === 'won' || model.id === 'lost') this.newGame();
    };

    // В меню партия начинается и по нажатию на панель: если нажатие на кнопку
    // потерялось, игрок всё равно может начать игру.
    screen.onclick = (event: MouseEvent): void => {
      if (model.id !== 'menu') return;
      const target = event.target as HTMLElement | null;
      if (target && target.closest('.screen-button')) return;
      this.newGame();
    };
  }
}
