/**
 * Звуки игры: двенадцать коротких сигналов, синтезированных кодом.
 *
 * Файлов со звуком в проекте нет: каждый сигнал — короткая фигура из синусов,
 * пил, треугольников и детерминированного шума с огибающей. Модуль ничего не
 * импортирует и не обращается к браузерным API: `renderSound` — чистая функция
 * от `(id, sampleRate)` к массиву отсчётов в диапазоне −1…1.
 *
 * Все сигналы мягко начинаются и мягко заканчиваются: огибающая нарастает в
 * первые миллисекунды и гаснет в последние, поэтому щелчка на стыке нет.
 *
 * Шум детерминирован: зерно берётся из строки id, `Math.random` не
 * используется — один и тот же вызов всегда даёт один и тот же сигнал.
 *
 * Громкость у всех сигналов одна и та же: пик приводится к общему уровню, иначе
 * один сигнал играл бы тише другого и в миксе с волнами это было бы слышно.
 */

/** Идентификатор звука. */
export type SoundId =
  | 'pounce'
  | 'bite'
  | 'hurt'
  | 'buff'
  | 'poison'
  | 'waveEnd'
  | 'win'
  | 'lose'
  | 'throw'
  | 'yell'
  | 'laser'
  | 'pickup';

/** Все звуки по порядку: полный список. */
export const SOUND_IDS: readonly SoundId[] = [
  'pounce',
  'bite',
  'hurt',
  'buff',
  'poison',
  'waveEnd',
  'win',
  'lose',
  'throw',
  'yell',
  'laser',
  'pickup',
];

/** Форма волны тона. */
type Wave = 'sine' | 'triangle' | 'saw' | 'square';

/** Множитель громкости в момент t. */
type Envelope = (t: number) => number;

/** Частота тона в момент t, Гц. */
type Pitch = (t: number) => number;

/** Дополнительная обработка отсчёта: фильтр или искажение. */
type Filter = (value: number, t: number, rate: number) => number;

/** Часть сигнала: тон со своей частотой и огибающей. */
interface TonePart {
  wave: Wave;
  /** Частота в момент t, Гц. */
  pitch: Pitch;
  /** Огибающая части в момент t. */
  env: Envelope;
  /** Вес части в миксе. */
  gain: number;
  /** Дополнительная обработка отсчёта. */
  filter?: Filter;
}

/** Часть сигнала: шум. */
interface NoisePart {
  wave: 'noise';
  /** Огибающая части в момент t. */
  env: Envelope;
  /** Вес части в миксе. */
  gain: number;
  /** Дополнительная обработка отсчёта. */
  filter?: Filter;
}

/** Часть сигнала: тон или шум. */
type Part = TonePart | NoisePart;

/** Рецепт звука: собирает сигнал под заданную частоту дискретизации. */
type Recipe = (rate: number) => Float32Array;

/** Пиковая громкость любого звука: сигналы должны звучать сопоставимо. */
const PEAK = 0.7;

/** Нарастание в начале сигнала, с. */
const FADE_IN = 0.012;

/** Затухание в конце сигнала, с. */
const FADE_OUT = 0.06;

/** Ниже этой частоты дискретизации звук не собирается. */
const MIN_SAMPLE_RATE = 8000;

/** Плавное нарастание от 0 до 1 за `dur` секунд. */
function rampIn(t: number, dur: number): number {
  if (dur <= 0) return 1;
  if (t <= 0) return 0;
  if (t >= dur) return 1;
  return 0.5 * (1 - Math.cos((Math.PI * t) / dur));
}

/** Плавное затухание от 1 до 0 за `dur` секунд. */
function rampOut(t: number, dur: number): number {
  if (dur <= 0) return 0;
  if (t <= 0) return 1;
  if (t >= dur) return 0;
  return 0.5 * (1 + Math.cos((Math.PI * t) / dur));
}

/** Огибающая с мягкими краями: нарастание, тело, затухание. */
function softEnds(t: number, duration: number, attack: number, release: number): number {
  return rampIn(t, attack) * rampOut(t - (duration - release), release);
}

/** Колокол: громкость нарастает к середине и гаснет к краям. */
function bell(t: number, duration: number): number {
  const u = t / duration;
  if (u <= 0 || u >= 1) return 0;
  return Math.pow(Math.sin(Math.PI * u), 1.5);
}

/** Постоянная частота. */
function hold(freq: number): Pitch {
  return () => freq;
}

/** Плавный переход частоты: от одной к другой за всё время звука. */
function glide(duration: number, from: number, to: number): Pitch {
  return (t) => {
    const u = Math.min(1, Math.max(0, t / duration));
    return from * Math.pow(to / from, u);
  };
}

/** Частота: подъём до вершины и спуск к концу звука. */
function arch(duration: number, from: number, peak: number, to: number): Pitch {
  return (t) => {
    const u = Math.min(1, Math.max(0, t / duration));
    if (u === 0) return from;
    if (u === 1) return to;
    return u < 0.5
      ? from * Math.pow(peak / from, u * 2)
      : peak * Math.pow(to / peak, (u - 0.5) * 2);
  };
}

/** Огибающая ноты: ноль вне окна, внутри — нарастание и спад. */
function noteEnv(start: number, duration: number, attack: number, release: number): Envelope {
  return (t) => {
    const u = t - start;
    if (u < 0 || u > duration) return 0;
    return rampIn(u, attack) * rampOut(u - (duration - release), release);
  };
}

/** Нота заданной высоты в своём окне. */
function note(
  freq: number,
  start: number,
  duration: number,
  wave: Wave,
  gain: number,
): TonePart {
  return {
    wave,
    pitch: hold(freq),
    env: noteEnv(start, duration, 0.006, Math.min(0.16, duration * 0.85)),
    gain,
  };
}

/** Значение волны в фазе 0…1. */
function waveValue(wave: Wave, phase: number): number {
  switch (wave) {
    case 'sine':
      return Math.sin(2 * Math.PI * phase);
    case 'triangle':
      return 1 - 4 * Math.abs(phase - 0.5);
    case 'saw':
      return 2 * phase - 1;
    case 'square':
      return phase < 0.5 ? 1 : -1;
  }
}

/** Зерно шума по строке: тот же hash, что и в узорах пола. */
function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Детерминированный шум: mulberry32. Значение лежит в диапазоне −1…1.
 */
function makeNoise(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
  };
}

/**
 * Полосовой резонатор: центральная частота перестраивается на ходу.
 * Фильтр вполне устойчив, пока центр ниже четверти частоты дискретизации,
 * поэтому центр ограничивается.
 */
class Resonator {
  private low = 0;
  private band = 0;

  constructor(private readonly q: number) {}

  /** Пропускает отсчёт через фильтр с центром `freq`, Гц. */
  process(value: number, freq: number, rate: number): number {
    const center = Math.min(freq, rate * 0.2);
    const f = 2 * Math.sin((Math.PI * center) / rate);
    const high = value - this.low - this.band / this.q;
    this.band += f * high;
    this.low += f * this.band;
    return this.band;
  }
}

/** Смешивает части сигнала в один массив отсчётов. */
function mix(parts: readonly Part[], duration: number, rate: number, seed: number): Float32Array {
  const count = Math.max(1, Math.round(duration * rate));
  const out = new Float32Array(count);

  parts.forEach((part, index) => {
    let phase = 0;
    const noise =
      part.wave === 'noise' ? makeNoise((seed + index * 0x9e3779b9) >>> 0) : undefined;

    for (let i = 0; i < count; i++) {
      const t = i / rate;
      const env = part.env(t);
      let value = 0;

      if (part.wave === 'noise') {
        value = noise ? noise() : 0;
      } else {
        phase = (phase + part.pitch(t) / rate) % 1;
        value = waveValue(part.wave, phase);
      }

      if (part.filter) value = part.filter(value, t, rate);
      out[i] += value * env * part.gain;
    }
  });

  // Мягкие края: щелчка на стыке быть не должно.
  for (let i = 0; i < count; i++) {
    out[i] *= softEnds(i / rate, duration, FADE_IN, FADE_OUT);
  }

  return out;
}

/** Приводит пик сигнала к общему уровню: звуки должны быть соизмеримы. */
function normalize(samples: Float32Array): Float32Array {
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  if (peak === 0) return samples;
  const k = PEAK / peak;
  for (let i = 0; i < samples.length; i++) samples[i] *= k;
  return samples;
}

/**
 * Свист броска: шум через полосовой фильтр, центр идёт вверх и снова вниз,
 * поверх — тихий свистящий тон.
 */
function pounce(rate: number): Float32Array {
  const duration = 0.3;
  const center = arch(duration, 500, 2200, 600);
  const whoosh = new Resonator(4);
  const parts: Part[] = [
    {
      wave: 'noise',
      env: (t) => bell(t, duration),
      gain: 1.3,
      filter: (v, t, r) => whoosh.process(v, center(t), r),
    },
    {
      wave: 'sine',
      pitch: arch(duration, 620, 1500, 700),
      env: (t) => bell(t, duration),
      gain: 0.35,
    },
  ];
  return mix(parts, duration, rate, seedOf('pounce'));
}

/**
 * Хруст: короткий шумовой скол с зерном и глухой удар снизу.
 */
function bite(rate: number): Float32Array {
  const duration = 0.22;
  const grain = (t: number) => Math.pow(Math.abs(Math.sin(Math.PI * 55 * t)), 3);
  const crunch = new Resonator(2);
  const parts: Part[] = [
    {
      wave: 'noise',
      env: (t) => Math.exp(-t * 26) * grain(t),
      gain: 2.4,
      filter: (v, _t, r) => crunch.process(v, 2400, r),
    },
    {
      wave: 'sine',
      pitch: glide(duration, 180, 90),
      env: (t) => Math.exp(-t * 22),
      gain: 0.45,
    },
  ];
  return mix(parts, duration, rate, seedOf('bite'));
}

/**
 * Низкий удар: синус с быстрым падением частоты и короткий шумовой толчок.
 */
function hurt(rate: number): Float32Array {
  const duration = 0.35;
  const thump = new Resonator(1.2);
  const parts: Part[] = [
    {
      wave: 'sine',
      pitch: glide(duration, 210, 55),
      env: (t) => Math.exp(-t * 7),
      gain: 1,
    },
    {
      wave: 'sine',
      pitch: glide(duration, 420, 110),
      env: (t) => Math.exp(-t * 9),
      gain: 0.3,
    },
    {
      wave: 'noise',
      env: (t) => Math.exp(-t * 60),
      gain: 0.5,
      filter: (v, _t, r) => thump.process(v, 400, r),
    },
  ];
  return mix(parts, duration, rate, seedOf('hurt'));
}

/**
 * Восходящий перелив: плавный подъём тона с тихим верхним обертоном.
 */
function buff(rate: number): Float32Array {
  const duration = 0.62;
  const main = glide(duration, 420, 1150);
  const parts: Part[] = [
    {
      wave: 'triangle',
      pitch: main,
      env: (t) => softEnds(t, duration, 0.03, 0.2),
      gain: 1,
    },
    {
      wave: 'sine',
      pitch: (t) => main(t) * 2,
      env: (t) => softEnds(t, duration, 0.03, 0.1),
      gain: 0.25,
    },
  ];
  return mix(parts, duration, rate, seedOf('buff'));
}

/**
 * Нисходящее бульканье: бульбы с падающей высотой и низкий гул жидкости.
 */
function poison(rate: number): Float32Array {
  const duration = 0.6;
  const bases = [640, 540, 450, 370, 300, 240];
  const parts: Part[] = bases.map((freq, i) => {
    const start = i * 0.09;
    return {
      wave: 'triangle' as Wave,
      pitch: (t: number) => {
        const u = t - start;
        if (u < 0) return freq;
        return freq * (0.75 + 0.6 * Math.min(1, u / 0.05));
      },
      env: noteEnv(start, 0.13, 0.004, 0.1),
      gain: 1,
    };
  });
  parts.push({
    wave: 'sine',
    pitch: glide(duration, 190, 85),
    env: (t) => softEnds(t, duration, 0.03, 0.18),
    gain: 0.45,
  });
  return mix(parts, duration, rate, seedOf('poison'));
}

/**
 * Короткая фанфара: разбег вверх на трех долях с верхней нотой в конце.
 */
function waveEnd(rate: number): Float32Array {
  const duration = 0.45;
  const run: readonly [number, number, number][] = [
    [523.25, 0, 0.16],
    [659.25, 0.11, 0.28],
    [783.99, 0.22, 0.38],
    [1046.5, 0.33, 0.45],
  ];
  const parts: Part[] = [];
  for (const [freq, start, dur] of run) {
    parts.push(note(freq, start, dur, 'square', 0.45));
    parts.push(note(freq, start, dur, 'triangle', 0.55));
  }
  return mix(parts, duration, rate, seedOf('waveEnd'));
}

/**
 * Длинная фанфара: тот же разбег, но медленнее и с аккордом в конце.
 */
function win(rate: number): Float32Array {
  const duration = 1.15;
  const run: readonly [number, number, number][] = [
    [523.25, 0, 0.2],
    [659.25, 0.16, 0.36],
    [783.99, 0.32, 0.52],
    [1046.5, 0.48, 0.7],
  ];
  const parts: Part[] = [];
  for (const [freq, start, dur] of run) {
    parts.push(note(freq, start, dur, 'triangle', 0.8));
    parts.push(note(freq, start, dur, 'saw', 0.25));
  }
  // Финальный аккорд до-мажора с колокольным верхним тоном.
  for (const freq of [523.25, 659.25, 783.99]) {
    parts.push(note(freq, 0.7, 0.45, 'triangle', 0.7));
  }
  parts.push(note(1046.5, 0.7, 0.45, 'sine', 0.5));
  parts.push(note(2093, 0.7, 0.3, 'sine', 0.18));
  return mix(parts, duration, rate, seedOf('win'));
}

/**
 * Нисходящий грустный сигнал: четыре ноты вниз по минору с дрожью голоса.
 */
function lose(rate: number): Float32Array {
  const duration = 0.85;
  const fall: readonly [number, number, number][] = [
    [440, 0, 0.24],
    [349.23, 0.18, 0.44],
    [293.66, 0.38, 0.64],
    [220, 0.56, 0.85],
  ];
  const parts: Part[] = [];
  for (const [freq, start, dur] of fall) {
    parts.push({
      wave: 'triangle',
      pitch: (t) => freq * (1 + 0.012 * Math.sin(2 * Math.PI * 5 * t)),
      env: noteEnv(start, dur, 0.02, Math.min(0.3, dur * 0.9)),
      gain: 1,
    });
  }
  return mix(parts, duration, rate, seedOf('lose'));
}

/**
 * Свист клубка: короткий чистый тон, идущий вверх, с шорохом воздуха.
 */
function throwBall(rate: number): Float32Array {
  const duration = 0.25;
  const air = new Resonator(2);
  const parts: Part[] = [
    {
      wave: 'sine',
      pitch: arch(duration, 1300, 2300, 1900),
      env: (t) => bell(t, duration),
      gain: 1,
    },
    {
      wave: 'noise',
      env: (t) => bell(t, duration),
      gain: 0.25,
      filter: (v, _t, r) => air.process(v, 2600, r),
    },
  ];
  return mix(parts, duration, rate, seedOf('throw'));
}

/**
 * Мяуканье: пила с подъёмом голоса и двумя формантами.
 */
function yell(rate: number): Float32Array {
  const duration = 0.5;
  const f1 = new Resonator(9);
  const f2 = new Resonator(12);
  const voice = (t: number): number => {
    const u = t / duration;
    const base =
      u < 0.4
        ? 520 * Math.pow(900 / 520, u / 0.4)
        : 900 * Math.pow(470 / 900, (u - 0.4) / 0.6);
    const vibrato =
      Math.min(1, Math.max(0, (u - 0.15) / 0.25)) * 0.03 * Math.sin(2 * Math.PI * 6 * t);
    return base * (1 + vibrato);
  };
  const parts: Part[] = [
    {
      wave: 'saw',
      pitch: voice,
      env: (t) => softEnds(t, duration, 0.03, 0.16),
      gain: 1,
      filter: (v, _t, r) => f1.process(v, 750, r) + 0.6 * f2.process(v, 2100, r),
    },
  ];
  return mix(parts, duration, rate, seedOf('yell'));
}

/**
 * Тонкий высокий луч: узкий верхний тон с дрожью и коротким опаданием.
 */
function laser(rate: number): Float32Array {
  const duration = 0.3;
  const hiss = new Resonator(2.5);
  const parts: Part[] = [
    {
      wave: 'sine',
      pitch: (t) => 2900 - 400 * Math.min(1, t / duration),
      env: (t) =>
        softEnds(t, duration, 0.006, 0.1) * (0.75 + 0.25 * Math.sin(2 * Math.PI * 85 * t)),
      gain: 1,
    },
    {
      wave: 'noise',
      env: (t) => softEnds(t, duration, 0.01, 0.12),
      gain: 0.18,
      filter: (v, _t, r) => hiss.process(v, 3200, r),
    },
  ];
  return mix(parts, duration, rate, seedOf('laser'));
}

/**
 * Короткий звон: два чистых тона с быстрым спадом и искрой на начале.
 */
function pickup(rate: number): Float32Array {
  const duration = 0.28;
  const spark = new Resonator(3);
  const parts: Part[] = [
    {
      wave: 'sine',
      pitch: hold(1567.98),
      env: noteEnv(0, 0.24, 0.003, 0.2),
      gain: 1,
    },
    {
      wave: 'sine',
      pitch: hold(2349.32),
      env: noteEnv(0.01, 0.16, 0.002, 0.13),
      gain: 0.4,
    },
    {
      wave: 'noise',
      env: (t) => Math.exp(-t * 90),
      gain: 0.12,
      filter: (v, _t, r) => spark.process(v, 3200, r),
    },
  ];
  return mix(parts, duration, rate, seedOf('pickup'));
}

/** Рецепты звуков по идентификатору. */
const RECIPES: Record<SoundId, Recipe> = {
  pounce,
  bite,
  hurt,
  buff,
  poison,
  waveEnd,
  win,
  lose,
  throw: throwBall,
  yell,
  laser,
  pickup,
};

/**
 * Собирает сигнал звука: массив отсчётов в диапазоне −1…1.
 *
 * Частота дискретизации — от 8000 Гц: при более низкой сигнал не собрать,
 * верхние частоты не поместятся. Негодная частота — ошибка программиста, об
 * этом сообщает `RangeError`.
 */
export function renderSound(id: SoundId, sampleRate: number): Float32Array {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) {
    throw new RangeError(
      `renderSound: частота дискретизации должна быть конечным положительным числом, получено ${sampleRate}`,
    );
  }
  if (sampleRate < MIN_SAMPLE_RATE) {
    throw new RangeError(
      `renderSound: частота дискретизации должна быть не меньше ${MIN_SAMPLE_RATE} Гц, получено ${sampleRate}`,
    );
  }
  return normalize(RECIPES[id](sampleRate));
}
