/**
 * Проигрыватель звуков игры через WebAudio.
 *
 * Файлов со звуком нет: сигнал собирается кодом (`renderSound`) и кладётся в
 * `AudioBuffer`. Контекст создаётся при первом `play` — браузеры не дают
 * запускать звук без действия пользователя, поэтому контекст нужен именно в
 * момент нажатия.
 */
import type { SoundId } from './sounds';
import { renderSound } from './sounds';

/** Проигрыватель звуков. */
export interface Player {
  /** Проигрывает звук с указанным идентификатором. */
  play(id: SoundId): void;
}

/** Создаёт проигрыватель: контекст и буферы появляются при первом звуке. */
export function createPlayer(): Player {
  let ctx: AudioContext | null = null;
  const buffers = new Map<SoundId, AudioBuffer>();

  return {
    play(id: SoundId): void {
      if (!ctx) ctx = new AudioContext();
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
      source.connect(ctx.destination);
      source.start();
    },
  };
}
