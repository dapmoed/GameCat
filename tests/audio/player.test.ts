/**
 * Выключатель звука. Бэклог B3.
 */
import { describe, it, expect } from 'vitest';
import { createPlayer } from '../../src/audio/player';

describe('выключатель звука', () => {
  it('звук включён по умолчанию', () => {
    expect(createPlayer().enabled()).toBe(true);
  });

  it('выключатель меняет состояние проигрывателя', () => {
    const player = createPlayer();
    player.setEnabled(false);
    expect(player.enabled()).toBe(false);
    player.setEnabled(true);
    expect(player.enabled()).toBe(true);
  });

  it('выключенный звук не ломает игру: сигнал не играет и не падает', () => {
    const player = createPlayer();
    player.setEnabled(false);
    expect(() => player.play('bite')).not.toThrow();
    expect(() => player.play('win')).not.toThrow();
  });

  it('выключенный звук сообщает, что сигнала не было', () => {
    const player = createPlayer();
    player.setEnabled(false);
    expect(player.play('bite')).toBe(false);
  });

  it('без WebAudio проигрыватель молчит, но не падает', () => {
    const player = createPlayer();
    expect(() => player.play('bite')).not.toThrow();
  });

  it('без WebAudio проигрыватель сообщает, что сигнала не было', () => {
    // В тестовой среде WebAudio нет: сигнал сыграть нечем.
    expect(createPlayer().play('bite')).toBe(false);
  });
});
