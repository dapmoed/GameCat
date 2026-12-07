/**
 * Цвета в тестах рисования.
 *
 * Пиксельные спрайты выводятся на холст строками `rgb(r, g, b)`, поэтому
 * ожидаемые цвета из палитры приводятся к тому же виду.
 */

/** '#rrggbb' → 'rgb(r, g, b)'. */
export function rgb(hex: string): string {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgb(${r}, ${g}, ${b})`;
}

/** Наибольшая разница двух цветов по каналам R, G, B. */
export function colorDistance(a: string, b: string): number {
  const parse = (color: string): number[] => {
    const value = color.startsWith('#') ? color.replace('#', '') : color;
    const numbers = value.match(/\d+/g) ?? ['0', '0', '0'];
    return numbers.slice(0, 3).map((part) => parseInt(part, 10));
  };
  const pa = parse(a);
  const pb = parse(b);
  return Math.max(
    Math.abs(pa[0] - pb[0]),
    Math.abs(pa[1] - pb[1]),
    Math.abs(pa[2] - pb[2]),
  );
}
