/** Минимальный контекст рисования: всё, что нужно спрайтам. Раздел дизайна 9. */
type CanvasBase = Pick<
  CanvasRenderingContext2D,
  | 'save'
  | 'restore'
  | 'translate'
  | 'rotate'
  | 'scale'
  | 'beginPath'
  | 'closePath'
  | 'moveTo'
  | 'lineTo'
  | 'quadraticCurveTo'
  | 'bezierCurveTo'
  | 'arc'
  | 'ellipse'
  | 'rect'
  | 'roundRect'
  | 'fill'
  | 'stroke'
  | 'fillRect'
  | 'strokeRect'
  | 'clearRect'
  | 'clip'
  | 'fillText'
  | 'strokeText'
  | 'measureText'
  | 'setLineDash'
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'lineCap'
  | 'lineJoin'
  | 'lineDashOffset'
  | 'globalAlpha'
  | 'globalCompositeOperation'
  | 'font'
  | 'textAlign'
  | 'textBaseline'
  | 'shadowColor'
  | 'shadowBlur'
  | 'shadowOffsetX'
  | 'shadowOffsetY'
>;

/**
 * Контекст рисования игры.
 *
 * Помимо примитивов холста умеет рисовать картинку целиком: этого требует
 * новый арт, где объекты приходят готовыми PNG, а не набором пикселей.
 */
export interface DrawCtx extends CanvasBase {
  /** Рисует картинку в прямоугольник. */
  drawImage(image: CanvasImageSource, dx: number, dy: number, dw: number, dh: number): void;
  /** Сглаживание: у пиксель-арта оно всегда выключено. */
  imageSmoothingEnabled: boolean;
}

/** Полный оборот в радианах. */
export const TAU = Math.PI * 2;
