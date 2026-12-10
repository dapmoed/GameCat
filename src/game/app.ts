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
import { startWave } from '../core/waves';
import { chooseRoomUpgrade } from '../core/rooms';
import { requestTarget } from '../core/lunge';
import { applyItem } from '../core/items';
import { useBall, useYell } from '../core/abilities';
import { upgradeDef } from '../core/upgrades';
import type { UpgradeDef } from '../config/upgrades';
import { setDifficulty } from '../core/difficulty';
import { SCREEN } from '../config/screen';
import { ROOM_NAMES } from '../config/rooms';
import { fitCanvas, fitScreen } from '../render/canvas';
import { hitTest, pointerToLogical } from './input';
import { drawFrame } from './render';
import { hudModel, drawHud } from './hud';
import type { HudModel } from './hud';
import { drawHelpCard, helpCard, helpCardCovers, HELP_TIME } from './help';
import type { HelpCard } from './help';
import { drawScreen, screenHit, screenModel, screenButtonRect, screenCardRect } from './screens';
import type { ScreenModel } from './screens';
import type { Box } from './screens';
import { settingsScreen, screenOptionRect, screenOptionRectById } from './screens';
import type { ScoreResult } from './screens';
import type { GameSettings } from './settings';
import { loadSettings, saveSettings } from './settings';
import { clearRecord, loadRecord, saveRecord } from './record';
import { scoreBreakdown } from '../core/score';
import { menuOptionId, settingsAfterOption } from './menu';
import { addEffect, pickupText, pruneEffects } from './effects';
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
  private readonly seed: number | undefined;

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

  /** Настройки игрока: сложность и звук. Читаются из хранилища при запуске. */
  settings: GameSettings = loadSettings();

  /**
   * Рекорд: лучший результат за все партии.
   *
   * Читается из хранилища при запуске и обновляется, когда партия закончилась
   * результатом лучше прежнего. Новая партия рекорд не трогает: обнулить его
   * можно только явным действием игрока.
   */
  record: number = loadRecord();

  /**
   * Итог закончившейся партии: рекорд и отметка о новом рекорде.
   *
   * `null`, пока партия идёт: экрана итога ещё нет.
   */
  private result: ScoreResult | null = null;

  /**
   * Рекорд на момент окончания партии.
   *
   * По нему видно, побила ли партия рекорд: сравнение идёт с тем, что было до
   * партии, а не с текущим рекордом, который партия уже обновила.
   */
  private recordAtEnd = 0;

  /** Партия закончилась: итог уже посчитан. */
  private runEnded = false;

  /**
   * Рекорд сброшен игроком вручную.
   *
   * Пока флаг стоит, рекорд не обновляется сам: следующая партия снова
   * обнулит его, если результат окажется лучше.
   */
  private recordLocked = false;

  /**
   * Открыт ли экран настроек.
   *
   * Первый экран игры — меню настроек. В него же ведёт кнопка паузы: там
   * партию можно продолжить, сменить сложность на ходу и выключить звук.
   * После победы или поражения игра сразу начинает новую партию с теми же
   * настройками, а в меню настроек возвращаются только осознанно — через пункт
   * «Настройки» на финальном экране.
   */
  private settingsOpen = true;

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

  /** Модель экрана: что сейчас показано поверх поля. */
  screen: ScreenModel = {
    id: 'none',
    title: '',
    subtitle: '',
    cards: [],
    options: [],
    button: '',
    visible: false,
    score: null,
  };

  private scale = 1;
  private accumulator = 0;
  private lastFrame = 0;
  private running = false;

  constructor(deps: AppDeps) {
    this.seed = deps.seed;
    this.canvas = deps.canvas;
    this.overlay = deps.overlay;
    this.state = createGameState(deps.seed ?? 1, this.settings.difficulty);
    // Выключенный звук действует сразу: партия начинается молча.
    this.sound.setEnabled(this.settings.sound);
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

  /**
   * Подгоняет холст под окно.
   *
   * Буфер холста всегда ровно 540×960 логических пикселя (умноженных на
   * плотность экрана), а размер в CSS подбирается под окно. Поэтому картинка
   * рисуется всегда в одном и том же размере и не мыется: браузер растягивает
   * готовую картинку сам, а `image-rendering: pixelated` запрещает сглаживание.
   *
   * Дробный масштаб внутри холста был бы ошибкой: один пиксель сетки попадал
   * на полпикселя экрана, и края спрайтов становились полупрозрачными.
   */
  resize(): void {
    const fit = fitScreen(window.innerWidth, window.innerHeight);
    this.scale = fit.scale;

    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.round(SCREEN.width * dpr);
    this.canvas.height = Math.round(SCREEN.height * dpr);
    this.canvas.style.width = `${fit.cssWidth}px`;
    this.canvas.style.height = `${fit.cssHeight}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;

    this.draw(0);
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

    if (state.enemies.some((enemy) => enemy.kind === WAVES.boss.kind) &&
        !this.seenEnemies.has(WAVES.boss.kind) && !this.helpQueue.includes(WAVES.boss.kind)) {
      this.helpQueue.push(WAVES.boss.kind);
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
    return kinds;
  }

  /**
   * Играет сигнал и считает его.
   *
   * Считаются только реально сыгранные сигналы: при выключенном звуке их нет,
   * и по счётчику видно, что звук действительно заглушён, а не просто не
   * слышно в наушниках.
   */
  private play(id: GameEvent): void {
    if (this.sound.play(id)) this.soundsPlayed += 1;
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
    // Модель экрана считается до отрисовки: экран должен быть виден в том же
    // кадре, в котором изменилось состояние.
    this.updateScreen();

    const ctx = this.ctx;
    ctx.save();

    const highlighted = this.state.hintItemId;
    drawFrame(ctx, this.state, this.state.time, this.effects, highlighted);

    // Шкалы принадлежат партии, а партии ещё нет: до старта показывать
    // «Волна 1» и «Убито 0 из 3» значит показывать то, чего не было. Пока
    // открыто меню, шкалы скрыты и во время партии: меню — модальное окно.
    if (!this.settingsOpen) drawHud(ctx, hudModel(this.state));

    // Справка не рисуется поверх меню: окно настроек — модальное, и карточка
    // из-под него выглядит как обрывок.
    if (this.helpCard && !this.settingsOpen) {
      const left = this.helpUntil - this.state.time;
      drawHelpCard(ctx, this.helpCard, Math.min(1, left / 0.5), this.state.time);
    }

    drawScreen(ctx, this.screen);

    ctx.restore();
  }

  /** Нажатие в логических координатах. */
  tap(x: number, y: number): void {
    const state = this.state;

    // Экран закрывает поле: нажатия идут в панель. Объявление волны — не
    // экран в полном смысле: под ним поле остаётся живым.
    if (this.screen.visible && this.screen.id !== 'wave') {
      const hit = screenHit(this.screen, x, y);
      if (hit?.type === 'button') {
        this.newGame();
        return;
      }
      if (hit?.type === 'card') {
        this.chooseUpgrade(hit.id);
        return;
      }
      if (hit?.type === 'option') {
        this.applyOption(hit.id);
        return;
      }
      return;
    }

    if (this.paused) return;
    if (state.phase === 'menu' || state.phase === 'won' || state.phase === 'lost') return;

    const hit = hitTest(state, x, y);

    // Пауза открывает меню настроек: там партия ждёт, пока игрок вернётся.
    if (hit.type === 'pause' && (state.phase === 'fight' || state.phase === 'intro')) {
      this.openPauseMenu();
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
      if (this.itemCovered(x, y)) return;
      const item = state.items.find((entry) => entry.id === hit.itemId);
      if (!item) return;
      const { hunger, health } = state.cat;
      const before = takeSnapshot(state);
      const previousAge = state.cat.age;
      const reward = applyItem(state, item.id);
      if (!reward) {
        addEffect(this.effects, 'miss', state.time, { x: item.x, y: item.y });
        return;
      }
      if (state.cat.age !== previousAge) addEffect(this.effects, 'age', state.time, { text: AGE_TEXT[state.cat.age] });
      this.play(reward.buff ? 'buff' : 'pickup');
      for (const event of detectEvents(before, state)) {
        if (event === 'waveEnd' || event === 'win') this.play(event);
      }
      if (state.phase !== 'fight') this.updateScreen();
      addEffect(this.effects, reward.buff ? 'itemBuff' : 'pickup', state.time, {
        x: item.x,
        y: item.y,
        text: pickupText(reward, Math.round(state.cat.hunger - hunger), Math.round(state.cat.health - health)),
      });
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

  private itemCovered(x: number, y: number): boolean {
    return this.helpCard !== null && helpCardCovers(x, y);
  }

  /**
   * Прямоугольник главной кнопки текущего экрана, логические px.
   *
   * Экран рисуется на холсте, поэтому нажать можно только по нарисованной
   * кнопке. Проверки в браузере берут её координаты отсюда — из того же кода,
   * который рисует экран, — и потому не расходятся с картинкой.
   */
  screenButtonRect(): Box | null {
    return screenButtonRect(this.screen);
  }

  /** Прямоугольник карточки улучшения по номеру, логические px. */
  screenCardRect(index: number): Box | null {
    return screenCardRect(this.screen, index);
  }

  /**
   * Прямоугольник пункта меню по его номеру, логические px.
   *
   * Проверки в браузере берут координаты отсюда — из того же кода, который
   * рисует пункт, — и потому не расходятся с картинкой.
   */
  screenOptionRect(index: number): Box | null {
    return screenOptionRect(this.screen, index);
  }

  /**
   * Прямоугольник пункта меню по его идентификатору, логические px.
   *
   * Нужен проверкам в браузере: пункт ищется по имени (`start`, `difficulty`,
   * `sound`), а не по номеру — иначе добавление пункта ломало бы скрипты.
   *
   * @param id идентификатор пункта
   */
  screenOptionRectById(id: string): Box | null {
    return screenOptionRectById(this.screen, id);
  }

  /**
   * Модель шкал: что сейчас показано в интерфейсе.
   *
   * Нужно проверкам в браузере: по ней видно, что в бою на шкалах есть счёт
   * партии и что он растёт.
   */
  hudModel(): HudModel {
    return hudModel(this.state);
  }

  /**
   * Применяет пункт меню.
   *
   * Пункты экрана настроек: «Старт» начинает партию, «Вернуться» снимает
   * партию с паузы, «Сложность» переключается по кругу, «Звук» включается и
   * выключается. Пункт «Настройки» на финальном экране возвращает в меню
   * настроек.
   *
   * @param id идентификатор пункта
   */
  private applyOption(id: string): void {
    switch (menuOptionId(id)) {
      case 'start':
        this.newGame();
        return;
      case 'resume':
        this.closeSettings();
        return;
      case 'difficulty': {
        const next = settingsAfterOption(this.settings, id);
        this.settings = next;
        // Сложность, сменённая во время партии, действует на неё сразу:
        // партия пересчитывает свои числа под новую сложность.
        if (this.runInProgress()) setDifficulty(this.state, next.difficulty);
        saveSettings(next);
        return;
      }
      case 'sound': {
        // Настройки меняются в одном месте: так «Сложность» и «Звук» ведут
        // себя одинаково и не расходятся между собой.
        const next = settingsAfterOption(this.settings, id);
        this.settings = next;
        this.sound.setEnabled(next.sound);
        saveSettings(next);
        return;
      }
      case 'settings':
        this.openSettings();
        return;
      case 'resetRecord':
        // Рекорд обнуляется только по явному действию игрока. Пока партия не
        // началась заново, счёт не затирает его обнуление.
        clearRecord();
        this.record = 0;
        this.recordLocked = true;
        this.result = this.result ? { ...this.result, record: 0, isNewRecord: false } : null;
        return;
      default:
        return;
    }
  }

  /**
   * Открывает меню настроек.
   *
   * Меню настроек — первый экран игры; в него возвращаются осознанно, с
   * финального экрана. Партия при этом остаётся на своём месте: её состояние
   * не трогается, пока игрок не нажмёт «Старт».
   */
  openSettings(): void {
    this.settingsOpen = true;
  }

  /**
   * Открывает меню настроек вместо партии.
   *
   * Кнопка паузы ведёт в меню: там можно вернуться в партию, сменить
   * сложность на ходу и выключить звук. Сама партия при этом стоит.
   */
  private openPauseMenu(): void {
    this.paused = true;
    this.settingsOpen = true;
  }

  /** Закрывает меню настроек и снимает партию с паузы. */
  private closeSettings(): void {
    this.settingsOpen = false;
    this.paused = false;
  }

  /**
   * Идёт ли партия.
   *
   * Пока партия идёт, меню настроек показывает «Вернуться» вместо «Старт»:
   * вернуться есть куда, и настройки применяются к идущей партии.
   */
  private runInProgress(): boolean {
    const phase = this.state.phase;
    return phase === 'intro' || phase === 'fight' || phase === 'upgrade';
  }

  /**
   * Завершает партию: считает счёт и обновляет рекорд.
   *
   * Счёт считается из состояния партии: одна и та же партия с одним зерном
   * всегда даёт один и тот же итог. Рекорд обновляется, только если результат
   * лучше прежнего, и показывается на экране итога рядом с текущим счётом.
   */
  private finishRunIfNeeded(state: GameState): void {
    const finished = state.phase === 'won' || state.phase === 'lost';

    // Партия кончилась только что: запоминаем рекорд, который был до неё.
    if (finished && !this.runEnded) {
      this.runEnded = true;
      this.recordAtEnd = this.record;
    }
    // Партия снова идёт: прошлый итог больше не показывается.
    if (!finished && this.runEnded) {
      this.runEnded = false;
      this.result = null;
    }
    if (!finished) return;

    const total = scoreBreakdown(state).total;

    // Новый рекорд — результат лучше того, что было до партии. После
    // обнуления рекорда игроком отметки о новом рекорде нет.
    const isNewRecord = !this.recordLocked && total > this.recordAtEnd;
    if (!this.recordLocked && total > this.record) {
      this.record = total;
      saveRecord(this.record);
    }
    this.result = { record: this.record, isNewRecord };
  }

  /**
   * Начинает новую партию с текущими настройками.
   *
   * Сложность выбрана до старта и действует всю партию: партия создаётся с
   * ней, а улучшения и волны её не меняют.
   */
  newGame(): void {
    this.state = createGameState(
      (this.seed ?? (Math.floor(Date.now() % 100000) + 1)) >>> 0,
      this.settings.difficulty,
    );
    this.effects = [];
    this.paused = false;
    this.offer = [];
    this.seenEnemies = new Set<EnemyKind>();
    this.helpQueue = [];
    this.helpCard = null;
    this.helpWave = 0;
    this.settingsOpen = false;
    // Итог прошлой партии не показывается в новой: счёт считается заново, а
    // новый рекорд сравнивается с тем, что было до этой партии.
    this.result = null;
    this.runEnded = false;
    this.recordLocked = false;
    startWave(this.state, 1);
  }

  /** Применяет улучшение и начинает следующую волну. */
  chooseUpgrade(id: string): void {
    if (this.state.phase !== 'upgrade' || !this.offer.some((upgrade) => upgrade.id === id)) return;
    if (!chooseRoomUpgrade(this.state, id)) return;
    this.offer = [];
    this.effects = [];
    this.helpCard = null;
    this.helpQueue = [];
    this.updateScreen();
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
    window.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      // Esc открывает меню настроек и закрывает его обратно в партию.
      if (this.settingsOpen) {
        if (this.runInProgress()) this.closeSettings();
        return;
      }
      if (this.runInProgress()) this.openPauseMenu();
    });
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
      this.offer = state.roomOffer.map(upgradeDef).filter((entry): entry is UpgradeDef => entry !== undefined);
    }
    if (state.phase !== 'upgrade') this.offer = [];

    // Партия закончилась: считаем счёт один раз и обновляем рекорд.
    this.finishRunIfNeeded(state);

    // Меню настроек — первый экран игры, туда же ведёт кнопка паузы.
    const model = this.settingsOpen
      ? settingsScreen(this.settings, this.runInProgress())
      : screenModel(state, this.offer, this.result ?? undefined);
    // Модель нужна и для отрисовки, и для нажатий: без неё экран не рисуется
    // и нажатие не попадает в кнопку.
    this.screen = model;
    this.applyScreen(model);
  }

  /**
   * Переносит модель экрана в разметку.
   *
   * Экран рисуется на холсте пиксельными спрайтами, поэтому DOM-панель нужна
   * только как запасной вариант для программ без холста — и она скрыта.
   */
  private applyScreen(model: ScreenModel): void {
    const screen = this.overlay.querySelector('.screen') as HTMLElement;
    const title = this.overlay.querySelector('.screen-title') as HTMLElement;
    const subtitle = this.overlay.querySelector('.screen-subtitle') as HTMLElement;
    const cards = this.overlay.querySelector('.cards') as HTMLElement;
    const button = this.overlay.querySelector('.screen-button') as HTMLButtonElement;

    // Экран рисуется на холсте: DOM-панель не показывается.
    screen.hidden = true;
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
      if (model.id === 'won' || model.id === 'lost') this.newGame();
    };
  }
}
