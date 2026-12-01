// Catalog glyphs, ported unchanged from the prototype. Each returns an inline SVG string.
function sigPath(x0: number, x1: number, y0: number, y1: number, mid: number, k: number, step?: number): string {
  var d = '', x: number;
  for (x = x0; x <= x1 + 0.01; x += (step || 3)) {
    var y = y1 - (y1 - y0) / (1 + Math.exp(-(x - mid) / k));
    d += (d ? ' L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
  }
  return d;
}
function tri(x: number, y: number, s: number, up: boolean): string { return up ? 'M' + x + ' ' + (y - s) + ' L' + (x + s) + ' ' + (y + s * .8) + ' L' + (x - s) + ' ' + (y + s * .8) + 'Z' : 'M' + x + ' ' + (y + s) + ' L' + (x + s) + ' ' + (y - s * .8) + ' L' + (x - s) + ' ' + (y - s * .8) + 'Z'; }
export function miniGlyph(kind: string): string {
  var s = '<svg viewBox="0 0 44 32" aria-hidden="true">', P = function (d: string, st: string) { s += '<path d="' + d + '" fill="none" style="' + st + '"/>'; };
  var C = function (x: number, y: number, r: number, f: string) { s += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" style="fill:' + f + '"/>'; };
  var pe = 'stroke:var(--petrol);stroke-width:1.8', st = 'stroke:var(--steel);stroke-width:1.4', ink = 'stroke:var(--ink-2);stroke-width:1.6';
  switch (kind) {
    case 'lines': [0, 1, 2].forEach(function (j) { P('M4 ' + (26 - j * 7) + ' L40 ' + (14 - j * 7), j === 1 ? pe : st); }); break;
    case 'shrink': [0, 1, 2].forEach(function (j) { P('M4 ' + (24 - j * 4) + ' L40 ' + (14 - j * 4), j === 1 ? pe : st); }); C(40, 3, 1.5, 'var(--ink-3)'); C(40, 25, 1.5, 'var(--ink-3)'); break;
    case 'corr': [0, 1, 2].forEach(function (j) { P('M4 ' + (26 - j * 7) + ' L40 ' + (14 - j * 7), j === 1 ? pe : st); }); P('M8 30 Q22 18 36 2', 'stroke:var(--ink-3);stroke-width:1;stroke-dasharray:2 2'); break;
    case 'path': [[26, 18], [24, 8], [20, 30], [18, 3], [16, 24]].forEach(function (a, j) { P('M4 16 L' + a[0] + ' 16 Q' + (a[0] + 6) + ' 16 40 ' + a[1], j === 1 ? pe : st); }); break;
    case 'pathdots': [[26, 20], [20, 6], [16, 28]].forEach(function (a, j) { P('M4 16 L' + a[0] + ' 16 Q' + (a[0] + 6) + ' 16 40 ' + a[1], j === 1 ? pe : st); }); C(9, 9, 1.8, 'var(--ink-3)'); C(13, 24, 1.8, 'var(--ink-3)'); break;
    case 'sig': [12, 18, 24].forEach(function (m, j) { P(sigPath(3, 41, 4, 28, m, 3.2, 2), j === 1 ? pe : st); }); break;
    case 'sigshrink': [16, 18, 20].forEach(function (m, j) { P(sigPath(3, 41, 4, 28, m, 3.2, 2), j === 1 ? pe : st); }); break;
    case 'cluster': P(sigPath(3, 41, 4, 28, 20, 3.2, 2), pe); [8, 13, 30, 35].forEach(function (x, j) { C(x, j % 2 ? 8 : 24, 2, 'var(--steel)'); }); break;
    case 'stages': P('M4 26h10v-8h10v-8h10v-6h6', ink); C(14, 26, 2, 'var(--petrol)'); C(24, 18, 2, 'var(--petrol)'); C(34, 10, 2, 'var(--petrol)'); break;
    case 'surv': P('M4 4h7v4h6v5h5v6h8v4h10', pe); P('M4 4h10v3h8v3h6v4h7v3h5', st); break;
    case 'survband': s += '<path d="M4 3h8v5h7v6h8v6h13v6H27v-6h-8v-6h-7V9H4Z" style="fill:var(--petrol-wash)"/>'; P('M4 4h8v5h7v6h8v6h13', pe); break;
    case 'survtv': P('M4 4h7v4h6v5h5v6h8v4h10', pe); P('M4 26 Q22 6 40 20', 'stroke:var(--ink-3);stroke-width:1.2;stroke-dasharray:2 2'); break;
    case 'bars': [0, 1, 2, 3, 4, 5].forEach(function (j) { s += '<rect x="' + (4 + j * 6.4) + '" y="' + (6 + j * 3.4) + '" width="4.6" height="' + (22 - j * 3.4) + '" rx="1" style="fill:' + (j === 2 ? 'var(--petrol)' : 'var(--steel)') + '"/>'; }); break;
    case 'stepwise': [0, 1, 2, 3].forEach(function (j) { s += '<rect x="' + (5 + j * 9) + '" y="' + (5 + (j % 2) * 4) + '" width="7" height="22" rx="1.5" style="fill:' + (j === 3 ? 'var(--paper)' : 'var(--steel)') + ';stroke:var(--ink-3);stroke-width:' + (j === 3 ? 1 : 0) + ';stroke-dasharray:2 1.5"/>'; }); break;
    case 'cif': P('M4 28 Q20 26 40 8', pe); P('M4 28 Q22 27 40 18', st); break;
    case 'cifstack': s += '<path d="M4 28 Q20 26 40 10 V28Z" style="fill:var(--petrol-wash)"/>'; P('M4 28 Q20 26 40 10', pe); P('M4 28 Q22 27 40 20', st); break;
    case 'oe': [[8, 14, 12], [18, 20, 24], [28, 10, 9]].forEach(function (b) { s += '<rect x="' + b[0] + '" y="' + (28 - b[1]) + '" width="4" height="' + b[1] + '" style="fill:none;stroke:var(--ink-2);stroke-dasharray:1.5 1"/><rect x="' + (b[0] + 5) + '" y="' + (28 - b[2]) + '" width="4" height="' + b[2] + '" style="fill:var(--steel)"/>'; }); break;
    case 'funnel': P('M4 6 Q14 15 40 14', 'stroke:var(--petrol);stroke-width:1.2'); P('M4 26 Q14 17 40 18', 'stroke:var(--petrol);stroke-width:1.2'); C(30, 16, 1.6, 'var(--steel)'); C(20, 15, 1.6, 'var(--steel)'); s += '<path d="' + tri(34, 8, 3, true) + '" style="fill:var(--copper)"/>'; break;
    case 'bell': P('M4 28 C14 28 16 4 22 4 S30 28 40 28', pe); [8, 13, 18, 23, 28, 33].forEach(function (x, j) { var h = [3, 9, 18, 19, 10, 4][j]; s += '<rect x="' + x + '" y="' + (28 - h) + '" width="4" height="' + h + '" style="fill:var(--steel);opacity:.55"/>'; }); break;
    case 'scatter': [[8, 22], [12, 18], [16, 20], [20, 14], [24, 15], [28, 10], [32, 11], [36, 6]].forEach(function (p) { C(p[0], p[1], 1.8, 'var(--steel)'); }); P('M6 24 L38 6', pe); break;
    case 'caterpillar': [0, 1, 2, 3, 4, 5, 6].forEach(function (j) { var y = 6 + j * 3.3, c = 8 + j * 4.2, w = 3 + (j % 3) * 2; P('M' + (c - w) + ' ' + y + ' H' + (c + w), st); C(c, y, 1.4, j === 6 ? 'var(--copper)' : 'var(--ink-2)'); }); break;
  }
  return s + '</svg>';
}
