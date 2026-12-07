/**
 * Вписывание холста в окно: логический экран и лист образцов.
 *
 * Размер холста в CSS-пикселях и плотность пикселей — разные вещи: буфер
 * холста равен размеру в CSS, умноженному на плотность, а рисование идёт в
 * CSS-пикселях. Поэтому `fitCanvas` ставит преобразование `dpr`, а вызывающий
 * код решает, в каких координатах рисовать.
 */
import { SCREEN } from '../config/screen';

/** Результат вписывания: размер в CSS-пикселях и коэффициент масштаба. */
export interface Fit {
  /** Ширина в CSS-пикселях, целое число. */
  cssWidth: number;
  /** Высота в CSS-пикселях, целое число. */
  cssHeight: number;
  /** Во сколько раз логический размер больше размера в CSS. */
  scale: number;
}

/** Холст, которым можно управлять из кода. */
export interface CanvasTarget {
  width: number;
  height: number;
  style: { width: string; height: string };
  getContext(id: '2d'): CanvasRenderingContext2D | null;
}

/** Минимальный размер: меньше одного пикселя холст не бывает. */
const MIN_CSS = 1;

/**
 * Вписывает логический экран 540×960 в окно с сохранением пропорций.
 * Размеры в CSS-пикселях округляются до целых.
 */
export function fitScreen(windowWidth: number, windowHeight: number): Fit {
  const w = Number.isFinite(windowWidth) ? Math.max(MIN_CSS, windowWidth) : MIN_CSS;
  const h = Number.isFinite(windowHeight) ? Math.max(MIN_CSS, windowHeight) : MIN_CSS;
  const scale = Math.min(w / SCREEN.width, h / SCREEN.height);
  return {
    cssWidth: Math.max(MIN_CSS, Math.round(SCREEN.width * scale)),
    cssHeight: Math.max(MIN_CSS, Math.round(SCREEN.height * scale)),
    scale,
  };
}

/**
 * Ставит холсту размер буфера `css × dpr`, размер в CSS-пикселях и
 * преобразование `dpr`. Возвращает контекст для рисования.
 */
export function fitCanvas(
  canvas: CanvasTarget,
  cssWidth: number,
  cssHeight: number,
  dpr: number,
): CanvasRenderingContext2D {
  const ratio = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  canvas.width = Math.max(MIN_CSS, Math.round(cssWidth * ratio));
  canvas.height = Math.max(MIN_CSS, Math.round(cssHeight * ratio));
  canvas.style.width = `${Math.round(cssWidth)}px`;
  canvas.style.height = `${Math.round(cssHeight)}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('fitCanvas: контекст 2d недоступен');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return ctx;
}
