// Small numeric and formatting helpers shared by the figures.
export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
/** A fixed number of decimals, with a true minus sign. */
export const fixed = (x: number, digits: number) => x.toFixed(digits).replace('-', '\u2212');
/** An integer with thousands separators. */
export const grouped = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** A byte count in decimal units. */
export function bytes(b: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let i = 0;
  while (b >= 1000 && i < units.length - 1) { b /= 1000; i++; }
  return `${b >= 100 ? b.toFixed(0) : b >= 10 ? b.toFixed(1) : b.toFixed(2)} ${units[i]}`;
}
/** An SVG path through points. */
export const path = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
