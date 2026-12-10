/**
 * Пакет редизайна и игра должны говорить на одном языке.
 *
 * Проверяем, что для каждого игрового ID (возраст кота, поза, вид врага,
 * состояние, вид предмета, комната) в пакете есть свой файл, что все файлы
 * манифеста попадают в сборку и что пакет прошёл свою проверку.
 */
import { describe, it, expect } from 'vitest';
import verification from '../../art/redesign/verification.json';
import {
  MANIFEST,
  EXTRAS,
  assetPaths,
  assetPivot,
  assetSize,
  catFramePath,
  decoyCount,
  decoyPath,
  enemyFramePath,
  furnitureItemPath,
  itemPath,
  roomPath,
  roomPropsPath,
} from '../../src/redesign/manifest';
import { packFiles } from '../../src/redesign/loader';
import { STAGE_ORDER } from '../../src/config/cat';
import { CAT_POSES } from '../../src/art/sprites';
import { ENEMY_KINDS } from '../../src/config/enemies';
import { ITEMS, ITEM_SPOTS } from '../../src/config/items';
import { ROOM_IDS } from '../../src/config/rooms';

/** Результат проверки файлов пакета. */
interface Verification {
  assets: number;
  characterFrames: number;
  results: { png: string; bytes: number; checks_passed: boolean }[];
}

const CHECKS = verification as Verification;

describe('пакет редизайна', () => {
  it('сетка пакета совпадает с игровой', () => {
    expect(MANIFEST.logicalSize).toEqual([270, 480]);
    expect(MANIFEST.filter).toBe('nearest');
  });

  it('для каждого возраста и позы кота есть свой файл', () => {
    for (const age of STAGE_ORDER) {
      for (const pose of CAT_POSES) {
        expect(catFramePath(age, pose), `${age}/${pose}`).toBeTruthy();
      }
    }
  });

  it('для каждого врага есть активный и оглушённый кадр', () => {
    for (const kind of ENEMY_KINDS) {
      for (const state of ['active', 'stunned'] as const) {
        expect(enemyFramePath(kind, state), `${kind}/${state}`).toBeTruthy();
      }
    }
  });

  it('для каждого предмета есть файл в каждой его комнате', () => {
    for (const item of ITEMS) {
      for (const room of item.rooms) {
        expect(itemPath(item.kind, room), `${item.kind}/${room}`).toBeTruthy();
      }
    }
  });

  it('для каждой вещи из раскладки есть спрайт и контур с одной привязкой', () => {
    const sprites = new Set(Object.values(ITEM_SPOTS).flatMap((spots) => spots.flatMap(({ sprites }) => sprites)));
    expect(MANIFEST.furnitureItems.map(({ id }) => id).sort()).toEqual([...sprites].sort());
    for (const sprite of sprites) {
      const base = furnitureItemPath(sprite);
      const outline = furnitureItemPath(sprite, true);
      expect(base).toBeTruthy();
      expect(outline).toBeTruthy();
      expect(assetSize(base!)).toEqual([24, 24]);
      expect(assetSize(outline!)).toEqual([24, 24]);
      expect(assetPivot(outline!)).toEqual(assetPivot(base!));
    }
  });

  it('у каждой комнаты есть фон и три обманки', () => {
    for (const room of ROOM_IDS) {
      expect(roomPath(room), room).toBeTruthy();
      expect(decoyCount(room), room).toBe(3);
      for (let variant = 0; variant < decoyCount(room); variant++) {
        expect(decoyPath(room, variant), `${room}/${variant}`).toBeTruthy();
      }
    }
  });

  it('у каждой комнаты есть слой мебели по периметру', () => {
    for (const room of ROOM_IDS) {
      const path = roomPropsPath(room);
      expect(path, room).toBeTruthy();
      const [width, height] = assetSize(path!);
      expect([width, height], room).toEqual([270, 480]);
    }
  });

  it('есть мелочь: клубок, блик и звёзды оглушения', () => {
    for (const file of Object.values(EXTRAS)) {
      expect(file).toBeTruthy();
    }
  });

  it('все файлы манифеста попадают в сборку', () => {
    const files = new Set(packFiles());
    for (const file of assetPaths()) {
      expect(files.has(file), file).toBe(true);
    }
  });

  it('пакет прошёл свою проверку: каждый файл на месте и без нареканий', () => {
    const passed = new Map(CHECKS.results.map((entry) => [entry.png, entry.checks_passed]));
    expect(CHECKS.assets).toBe(CHECKS.results.length);
    for (const file of assetPaths()) {
      expect(passed.has(file), file).toBe(true);
      expect(passed.get(file), file).toBe(true);
    }
  });

  it('у каждого файла есть размер и опорная точка', () => {
    for (const file of assetPaths()) {
      const [width, height] = assetSize(file);
      expect(width, file).toBeGreaterThan(0);
      expect(height, file).toBeGreaterThan(0);
      const [px, py] = assetPivot(file);
      expect(px, file).toBeGreaterThanOrEqual(0);
      expect(py, file).toBeGreaterThanOrEqual(0);
      expect(px, file).toBeLessThanOrEqual(width);
      expect(py, file).toBeLessThanOrEqual(height);
    }
  });

  it('в манифесте нет лишних игровых ID', () => {
    expect(MANIFEST.cats.map((cat) => cat.id).sort()).toEqual([...STAGE_ORDER].sort());
    expect(MANIFEST.enemies.map((enemy) => enemy.id).sort()).toEqual([...ENEMY_KINDS].sort());
    expect(MANIFEST.items.map((item) => item.id).sort()).toEqual(
      ITEMS.map((item) => item.kind).sort(),
    );
    expect(MANIFEST.rooms.map((room) => room.id).sort()).toEqual([...ROOM_IDS].sort());
  });
});
