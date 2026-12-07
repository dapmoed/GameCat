/**
 * Проигрыватель звуков игры через WebAudio.
 *
 * Файлов со звуком нет: сигнал собирается кодом (`renderSound`) и кладётся в
 * `AudioBuffer`. Контекст создаётся при первом `play` — браузеры не дают
 * запускать звук без действия пользователя, поэтому контекст нужен именно в
 * момент нажатия.
 *
 * Все источники идут через общий регулятор громкости: звук нормализован к
 * пику 0,7, и два наложившихся звука дали бы 1,4 — обрезку. Регулятор режет
 * сумму до 0,5, и перегрузки не происходит.
 *
 * Если WebAudio в браузере нет, `play` ничего не делает: звук — не повод
 * ломать игру.
 */
import type { SoundId } from './sounds';
import { renderSound } from './sounds';

/** Проигрыватель звуков. */
export interface Player {
  /** Проигрывает звук с указанным идентификатором. */
  play(id: SoundId): void;
}

/** Громкость общей шины: сумма звуков не должна обрезаться. */
const MASTER_GAIN = 0.5;

/** Создаёт проигрыватель: контекст и буферы появляются при первом звуке. */
export function createPlayer(): Player {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  const buffers = new Map<SoundId, AudioBuffer>();

  return {
    play(id: SoundId): void {
      // WebAudio может отсутствовать: тогда звук просто не играет.
      if (typeof AudioContext === 'undefined') return;
      if (!ctx) {
        try {
          ctx = new AudioContext();
        } catch {
          ctx = null;
          return;
        }
        master = ctx.createGain();
        master.gain.value = MASTER_GAIN;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') void ctx.resume();

      let buffer = buffers.get(id);
      if (!buffer) {
        const samples = renderSound(id, ctx.sampleRate);
        buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
        // Буфер создаётся с чистым ArrayBuffer, поэтому копия подходит.
        buffer.copyToChannel(new Float32Array(samples), 0);
        buffers.set(id, buffer);
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(master ?? ctx.destination);
      source.start();
    },
  };
}
