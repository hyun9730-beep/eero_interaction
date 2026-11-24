/* ---------- Model: five daily curves sampled over time, no DOM ---------- */
var TL = (function () {
  'use strict';
  var MAXC = 80;
  var TAU = 6.283185307;
  // Peaks per variable as [hour, width in hours, amplitude].
  var PROFILES = [
    [[7.5, 2.2, 0.85], [21.5, 2.6, 0.90]],
    [[5.5, 1.8, 0.70], [11.5, 2.0, 0.95], [19.5, 2.2, 0.55]],
    [[9.0, 2.4, 0.80], [12.5, 1.6, 0.50], [22.0, 2.0, 0.75]],
    [[5.0, 1.6, 0.90], [8.5, 1.5, 0.85], [21.0, 1.6, 0.90]],
    [[10.5, 2.8, 0.55], [15.0, 2.0, 0.40], [23.0, 1.8, 0.60]]
  ];
  var PHASE = [0.13, 0.41, 0.67, 0.29, 0.83];

  function circDiff(t, mu) {
    var d = (t - mu) % 24;
    if (d > 12) d -= 24;
    if (d < -12) d += 24;
    return d;
  }
  // Smooth in time but fast enough that neighbouring samples differ in size.
  function noiseF(k, t) {
    var f = PHASE[k];
    var n = 0.5 + 0.25 * Math.sin(TAU * (t * 0.91 + f)) +
                  0.15 * Math.sin(TAU * (t * 1.73 + 2.1 * f)) +
                  0.10 * Math.sin(TAU * (t * 2.9 + 3.3 * f));
    return 0.55 + 0.9 * n;
  }
  // S: shift, spread, gain, base, lvl[5]. Returns a value from 0 to 100.
  function value(k, t, S) {
    var pk = PROFILES[k], prof = S.base;
    for (var i = 0; i < pk.length; i++) {
      var d = circDiff(t, pk[i][0] + S.shift) / (pk[i][1] * S.spread);
      prof += pk[i][2] * Math.exp(-0.5 * d * d);
    }
    var v = S.gain * prof * noiseF(k, t) * S.lvl[k];
    return 100 * Math.pow(Math.max(0, Math.min(1, v)), 1.45);
  }
  // Area grows with the value, as in the Lab.
  // c = 0 keeps the original gentle mapping. As c rises, values are pushed toward
  // the two extremes by an S curve and the size range widens, so small stays small
  // and large stays large.
  function radiusOf(v, L, c) {
    c = c || 0;
    var x = Math.max(0, Math.min(1, v / 100));
    var a0 = 0.09 * L.u, b0 = 0.62 * L.u;
    var r0 = Math.sqrt(a0 * a0 + (b0 * b0 - a0 * a0) * x);
    var k = 1 + 2.4 * c;
    var xs = Math.pow(x, k) / (Math.pow(x, k) + Math.pow(1 - x, k));
    var a1 = (0.09 - 0.03 * c) * L.u, b1 = (0.62 + 0.2 * c) * L.u;
    var r1 = a1 + (b1 - a1) * xs;
    return r0 + (r1 - r0) * c;
  }
  // Each time column gets its own random order of the 9 grid rows. The first five
  // entries go to the five variables, so rows never repeat within one column.
  var ROWS = 9;
  function slotPerm(idx) {
    var a = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    var h = (Math.imul(idx | 0, 2654435761) ^ 0x9E3779B9) >>> 0;
    for (var i = ROWS - 1; i > 0; i--) {
      h = (Math.imul(h ^ (h >>> 15), 2246822519) + 3266489917) >>> 0;
      h ^= h >>> 13;
      var j = (h >>> 0) % (i + 1);
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }
  // sc = 0 keeps one lane per variable, sc = 1 puts each blob on its column's random row.
  function laneY(k, t, S, L, slot) {
    var sc = S.scatter || 0;
    var wob = S.drift * (
      0.6 * Math.sin(TAU * (t / 10.5 + PHASE[k])) +
      0.4 * Math.sin(TAU * (t / 4.6 + 1.7 * PHASE[k])));
    return L.yC + (1 - sc) * (k - 2) * L.g + sc * (slot - 4) * (L.rg || L.g) + wob * (1 - 0.85 * sc);
  }
  // Writes (y, r, value, 0) per blob into out[(lane * MAXC + column) * 4].
  // S also holds dens, size, drift (px), t0 (hours), pStr, pX, pY.
  // L holds x0, plotW, u, g, yC.
  function build(S, L, out) {
    var step = 24 / (S.dens - 1);
    var dx = L.plotW * step / 24;
    var s0 = Math.floor(S.t0 / step) - 1;
    var xFirst = L.x0 + (s0 * step - S.t0) / 24 * L.plotW;
    var x1 = L.x0 + L.plotW;
    var nc = Math.min(MAXC, Math.ceil((x1 + dx - xFirst) / dx) + 1);
    var sg = 2.2 * L.u, inv = 1 / (2 * sg * sg);
    var maxR = 0;
    for (var j = 0; j < nc; j++) {
      var ts = (s0 + j) * step;
      var perm = slotPerm(s0 + j);
      var x = xFirst + j * dx;
      var outside = Math.max(L.x0 - x, x - x1, 0);
      var tt = Math.min(1, outside / (0.9 * dx));
      var taper = 1 - tt * tt * (3 - 2 * tt);
      for (var k = 0; k < 5; k++) {
        var v = value(k, ts, S);
        var y = laneY(k, ts, S, L, perm[k]);
        var r = radiusOf(v, L, S.contrast) * S.size * taper;
        if (S.pStr > 0.001) {
          var ex = x - S.pX, ey = y - S.pY;
          r *= 1 + 0.75 * S.pStr * Math.exp(-(ex * ex + ey * ey) * inv);
        }
        var idx = (k * MAXC + j) * 4;
        out[idx] = y; out[idx + 1] = r; out[idx + 2] = v; out[idx + 3] = 0;
        if (r > maxR) maxR = r;
      }
    }
    return { nc: nc, xFirst: xFirst, dx: dx, step: step, maxR: maxR };
  }
  return { MAXC: MAXC, value: value, build: build, radiusOf: radiusOf, laneY: laneY };
})();
