(function () {
  'use strict';

  var VARS = [
    { key: 'A', name: 'Orange', hex: '#F39B4A' },
    { key: 'B', name: 'Blue',   hex: '#5FBDFF' },
    { key: 'C', name: 'Lime',   hex: '#D2F05E' },
    { key: 'D', name: 'Teal',   hex: '#4FD0CC' },
    { key: 'E', name: 'Violet', hex: '#B98CFF' }
  ];
  var N = 5, MAXC = TL.MAXC;
  var PATTERNS = {
    weekday: { shift: 0,    spread: 1,    gain: 1,    base: 0.06 },
    weekend: { shift: 2.2,  spread: 1.25, gain: 0.9,  base: 0.08 },
    quiet:   { shift: 0,    spread: 1,    gain: 0.42, base: 0.04 },
    surge:   { shift: -0.8, spread: 1.35, gain: 1.45, base: 0.10 }
  };
  var UI = { grad: true, lvl: [60, 60, 60, 60, 60], merge: 10, soft: 40, size: 50, dens: 30, scatter: 100, contrast: 70, drift: 45, speed: 55, pattern: 'weekday', on: [true, true, true, true, true], mode: 'merged', expanded: true };
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function mapMerge(v) { return 2.0 + 4.0 * v / 100; }     // reach of a blob's influence, in radii
  function mapSize(v)  { return 0.6 + 0.8 * v / 100; }
  function mapDens(v)  { return 13 + 60 * v / 100; }       // samples across the 24 hours
  function omegaOf(v)  { return 4 + 18 * Math.pow(v / 100, 1.2); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- Colors in OKLab ---------- */
  function hexToLab(hex) {
    var n = parseInt(hex.slice(1), 16);
    function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    var r = lin((n >> 16) & 255), g = lin((n >> 8) & 255), b = lin(n & 255);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    ];
  }

  /* ---------- Springs ---------- */
  function sp(x, eps, k) { return { x: x, v: 0, t: x, eps: eps || 1e-4, k: k || 1 }; }
  var P = {
    shift: sp(0), spread: sp(1), gain: sp(1), base: sp(0.06),
    lvl: UI.lvl.map(function (v) { return sp(v / 60); }),
    merge: sp(mapMerge(UI.merge), 1e-3),
    soft: sp(UI.soft / 100),
    size: sp(mapSize(UI.size)),
    dens: sp(mapDens(UI.dens), 1e-3),
    drift: sp(UI.drift / 100 * 0.8), scatter: sp(UI.scatter / 100), contrast: sp(UI.contrast / 100),
    pS: sp(0, 1e-3, 1.6), pX: sp(0, 0.05, 1.6), pY: sp(0, 0.05, 1.6),
    t0: sp(0, 1e-4)
  };
  var springs = [P.shift, P.spread, P.gain, P.base, P.merge, P.soft, P.size, P.dens, P.drift, P.scatter, P.contrast, P.pS, P.pX, P.pY, P.t0].concat(P.lvl);

  function simulate(dt) {
    var w = omegaOf(UI.speed) * (reduced ? 1.8 : 1);
    var z = reduced ? 1 : 0.74;
    var n = Math.max(1, Math.ceil(dt * 120));
    var h = dt / n, moving = false;
    for (var q = 0; q < springs.length; q++) {
      var s = springs[q];
      if (s.x === s.t && s.v === 0) continue;
      var wi = w * s.k;
      for (var j = 0; j < n; j++) {
        var a = -wi * wi * (s.x - s.t) - 2 * z * wi * s.v;
        s.v += a * h;
        s.x += s.v * h;
      }
      if (Math.abs(s.x - s.t) < s.eps && Math.abs(s.v) < s.eps * 10) { s.x = s.t; s.v = 0; }
      else moving = true;
    }
    return moving;
  }

  /* ---------- DOM ---------- */
  function $(id) { return document.getElementById(id); }
  var stage = $('stage'), canvas = $('gl'), axisCv = $('axis'), tip = $('tip');
  var actx = axisCv.getContext('2d');
  var dirty = true, flowing = false;

  function fill(input) {
    input.style.setProperty('--pct', ((input.value - input.min) / (input.max - input.min) * 100) + '%');
  }
  var lvlIn = [], lvlOut = [];
  for (var i = 0; i < N; i++) { lvlIn.push($('v' + i)); lvlOut.push($('o' + i)); }
  lvlIn.forEach(function (inp, k) {
    inp.addEventListener('input', function () {
      UI.lvl[k] = +inp.value; P.lvl[k].t = UI.lvl[k] / 60;
      lvlOut[k].textContent = inp.value; fill(inp); dirty = true;
    });
  });
  function bind(id, outId, onChange, fmt) {
    var inp = $(id), out = $(outId);
    function apply() { onChange(+inp.value); out.textContent = fmt ? fmt(+inp.value) : inp.value; fill(inp); dirty = true; }
    inp.addEventListener('input', apply);
    fill(inp);
    out.textContent = fmt ? fmt(+inp.value) : inp.value;
  }
  bind('merge', 'omerge', function (v) { UI.merge = v; P.merge.t = mapMerge(v); });
  bind('soft', 'osoft', function (v) { UI.soft = v; P.soft.t = v / 100; });
  bind('size', 'osize', function (v) { UI.size = v; P.size.t = mapSize(v); });
  bind('dens', 'odens', function (v) { UI.dens = v; P.dens.t = mapDens(v); }, function (v) { return Math.round(mapDens(v)); });
  bind('contrast', 'ocontrast', function (v) { UI.contrast = v; P.contrast.t = v / 100; });
  bind('scatter', 'oscatter', function (v) { UI.scatter = v; P.scatter.t = v / 100; });
  bind('drift', 'odrift', function (v) { UI.drift = v; P.drift.t = v / 100 * 0.8; });
  bind('speed', 'ospeed', function (v) { UI.speed = v; });
  lvlIn.forEach(fill);

  var patBtns = Array.prototype.slice.call(document.querySelectorAll('[data-pattern]'));
  patBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var p = PATTERNS[b.getAttribute('data-pattern')];
      P.shift.t = p.shift; P.spread.t = p.spread; P.gain.t = p.gain; P.base.t = p.base;
      UI.pattern = b.getAttribute('data-pattern');
      patBtns.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      dirty = true;
    });
  });
  var flowBtn = $('flow');
  flowBtn.addEventListener('click', function () {
    flowing = !flowing;
    flowBtn.setAttribute('aria-pressed', flowing ? 'true' : 'false');
    if (!flowing) { P.t0.t = P.t0.x; P.t0.v = 0; }
    dirty = true;
  });
  $('dayview').addEventListener('click', function () {
    flowing = false;
    flowBtn.setAttribute('aria-pressed', 'false');
    P.t0.t = Math.round(P.t0.x / 24) * 24;
    dirty = true;
  });

  /* ---------- WebGL 2 ---------- */
  var VERT = '#version 300 es\nin vec2 aPos;\nvoid main() { gl_Position = vec4(aPos, 0.0, 1.0); }\n';
  var FRAG = [
    '#version 300 es',
    'precision highp float;',
    'precision highp int;',
    'precision highp sampler2D;',
    'uniform sampler2D uData;',
    'uniform vec2 uRes;',
    'uniform float uDpr;',
    'uniform float uXFirst;',
    'uniform float uDx;',
    'uniform int uNC;',
    'uniform int uW;',
    'uniform float uK;',
    'uniform float uAA;',
    'uniform vec2 uBand;',
    'uniform vec3 uLab[5];',
    'uniform vec3 uGC[5];',
    'uniform vec3 uGM[5];',
    'uniform vec3 uGB[5];',
    'uniform float uGrad;',
    'uniform vec3 uBg;',
    'uniform float uSoftG;',
    'uniform float uOn[5];',
    'uniform float uYOff[5];',
    'uniform float uTrans;',
    'out vec4 outColor;',
    'const float EPS = 0.001;',
    'const vec2 LIGHT = vec2(-0.5547, -0.8321);',
    'vec3 labToLinear(vec3 c) {',
    '  float l_ = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;',
    '  float m_ = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;',
    '  float s_ = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;',
    '  float l = l_ * l_ * l_;',
    '  float m = m_ * m_ * m_;',
    '  float s = s_ * s_ * s_;',
    '  return vec3(',
    '     4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,',
    '    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,',
    '    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);',
    '}',
    'vec3 toSRGB(vec3 c) {',
    '  c = clamp(c, 0.0, 1.0);',
    '  vec3 lo = c * 12.92;',
    '  vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;',
    '  return mix(hi, lo, step(c, vec3(0.0031308)));',
    '}',
    'void main() {',
    '  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;',
    '  vec4 bg = vec4(uBg * (1.0 - uTrans), 1.0 - uTrans);',
    '  if (p.y < uBand.x || p.y > uBand.y) { outColor = bg; return; }',
    '  int jc = int(floor((p.x - uXFirst) / uDx));',
    '  float Wr = 1.0 - 1.0 / (uK * uK);',
    '  Wr *= Wr;',
    '  float F = 0.0;',
    '  vec2 G = vec2(0.0);',
    '  vec3 labSum = vec3(0.0);',
    '  float chromaSum = 0.0;',
    '  float wSum = 0.0;',
    '  float rSum = 0.0;',
    '  for (int k = 0; k < 5; k++) {',
    '    if (uOn[k] < 0.5) continue;',
    '    vec3 lab0 = uLab[k];',
    '    for (int dj = -uW; dj <= uW; dj++) {',
    '      int j = jc + dj;',
    '      if (j < 0 || j >= uNC) continue;',
    '      vec4 d = texelFetch(uData, ivec2(j, k), 0);',
    '      float r = d.y;',
    '      if (r < 0.05) continue;',
    '      vec2 v = p - vec2(uXFirst + float(j) * uDx, d.x + uYOff[k]);',
    '      float d2 = dot(v, v) + EPS;',
    '      float Rc = r * uK;',
    '      float q = 1.0 - d2 / (Rc * Rc);',
    '      if (q <= 0.0) continue;',
    '      float f = (r * r / d2) * q * q / Wr;',
    '      F += f;',
    '      G -= ((r * r / Wr) * (2.0 * q * q / (d2 * d2) + 4.0 * q / (d2 * Rc * Rc))) * v;',
    '      float w = pow(f, 0.7);',
    '      float t = dot(v, LIGHT) / (r * 1.2 + 0.5);',
    '      float kk = 0.5 - 0.5 * t / (1.0 + abs(t));',
    '      vec3 lab = lab0;',
    '      lab.x -= 0.06 * kk;',
    '      lab.yz *= 1.0 + 0.14 * kk;',
    '      if (uGrad > 0.5) {',
    '        vec2 u = v / r;',
    '        float yb = smoothstep(-0.1, 0.95, u.y);',
    '        vec3 g = mix(uGM[k], uGB[k], yb);',
    '        vec2 hq = (u - vec2(0.0, -0.5)) * vec2(0.78, 1.0);',
    '        float hs = 1.0 - smoothstep(0.0, 0.95, length(hq));',
    '        g = mix(g, uGC[k], hs * hs * (3.0 - 2.0 * hs));',
    '        lab = g;',
    '      }',
    '      labSum += w * lab;',
    '      chromaSum += w * length(lab.yz);',
    '      wSum += w;',
    '      rSum += w * r;',
    '    }',
    '  }',
    '  if (wSum <= 0.0) { outColor = bg; return; }',
    '  vec3 labOut = labSum / wSum;',
    '  float c0 = length(labOut.yz);',
    '  float cT = chromaSum / wSum;',
    '  if (c0 > 0.0001) { labOut.yz *= mix(1.0, clamp(cT / c0, 1.0, 1.8), 0.7); }',
    '  vec3 rgb = toSRGB(labToLinear(labOut));',
    '  float Fs = max(F, 0.00000001);',
    '  float h = inversesqrt(Fs);',
    '  float gh = 0.5 * length(G) / (Fs * sqrt(Fs));',
    '  float sdIn = (1.0 - h) / max(gh, 0.0001);',
    '  float sdOut = (F - 1.0) / max(length(G), 0.0001);',
    '  float sd = mix(sdOut, sdIn, step(1.0, F));',
    '  float aaE = uGrad > 0.5 ? max(uAA, uSoftG * rSum / wSum) : uAA;',
    '  float a = smoothstep(-aaE, aaE, sd);',
    '  if (uGrad > 0.5) a = a * a * (3.0 - 2.0 * a);',
    '  outColor = uTrans > 0.5 ? vec4(rgb * a, a) : vec4(mix(uBg, rgb, a), 1.0);',
    '}'
  ].join('\n');

  var gl = null, prog = null, tex = null, loc = {};
  var labBuf = new Float32Array(N * 3);
  for (i = 0; i < N; i++) {
    var lab = hexToLab(VARS[i].hex);
    labBuf[i * 3] = lab[0]; labBuf[i * 3 + 1] = lab[1]; labBuf[i * 3 + 2] = lab[2];
  }
  // Gradient stops per variable: hot core near the top, body, and a lighter lower tone.
  var GRADS = [
    { c: '#F4504F', m: '#F39B4A', b: '#FCC75E' },
    { c: '#8C9BFF', m: '#5FBDFF', b: '#C3E3FF' },
    { c: '#A5DA32', m: '#DDF56E', b: '#F8F53D' },
    { c: '#1FC8C9', m: '#A6E4DE', b: '#A9E9C6' },
    { c: '#A27BFF', m: '#D9A6FF', b: '#D3BCFF' }
  ];
  var gcBuf = new Float32Array(N * 3), gmBuf = new Float32Array(N * 3), gbBuf = new Float32Array(N * 3);
  GRADS.forEach(function (g, q) {
    gcBuf.set(hexToLab(g.c), q * 3); gmBuf.set(hexToLab(g.m), q * 3); gbBuf.set(hexToLab(g.b), q * 3);
  });
  var data = new Float32Array(MAXC * N * 4);
  var drawMask = new Float32Array(N), drawOff = new Float32Array(N);

  function compile(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
      throw new Error('Shader compile failed');
    }
    return s;
  }
  function initGL() {
    gl = canvas.getContext('webgl2', { antialias: false, alpha: true, powerPreference: 'high-performance' });
    if (!gl) return false;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return false; }
    } catch (e) { return false; }
    gl.useProgram(prog);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var a = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ['uData', 'uRes', 'uDpr', 'uXFirst', 'uDx', 'uNC', 'uW', 'uK', 'uAA', 'uBand', 'uLab', 'uGC', 'uGM', 'uGB', 'uGrad', 'uSoftG', 'uBg', 'uOn', 'uYOff', 'uTrans'].forEach(function (n) {
      loc[n] = gl.getUniformLocation(prog, n);
    });
    tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, MAXC, N, 0, gl.RGBA, gl.FLOAT, data);
    gl.uniform1i(loc.uData, 0);
    gl.uniform3fv(loc.uLab, labBuf);
    gl.uniform3fv(loc.uGC, gcBuf); gl.uniform3fv(loc.uGM, gmBuf); gl.uniform3fv(loc.uGB, gbBuf);
    return true;
  }

  /* ---------- Layout ---------- */
  var cw = 0, ch = 0, dpr = 1;
  var L = { x0: 0, plotW: 1, u: 1, g: 1, yC: 0, axisTop: 0 };
  var S = { shift: 0, spread: 1, gain: 1, base: 0.06, lvl: [1, 1, 1, 1, 1], size: 1, dens: 37, drift: 0, scatter: 0, contrast: 0, t0: 0, pStr: 0, pX: 0, pY: 0 };
  var hover = { on: false, x: 0, y: 0 };

  function layout() {
    var padX = Math.max(30, Math.min(64, cw * 0.04));
    L.x0 = padX;
    L.plotW = cw - 2 * padX;
    L.u = L.plotW / 42;
    L.axisTop = ch - 54;
    L.g = Math.max(8, Math.min(1.3 * L.u, (L.axisTop - 36 - 2.8 * L.u) / 4));
    L.yC = L.axisTop * 0.5 - 4;
    L.rg = Math.min(0.92 * L.u, (L.axisTop - 36 - 2.4 * L.u) / 8);
  }
  function resize() {
    cw = canvas.clientWidth; ch = canvas.clientHeight;
    if (!cw || !ch) return;
    dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4.0e6 / (cw * ch))));
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    axisCv.width = Math.round(cw * dpr); axisCv.height = Math.round(ch * dpr);
    layout();
    layoutPlanes();
    draw();
    dirty = false;
  }

  /* ---------- Draw ---------- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtTime(ts) {
    var mins = Math.round((((ts % 24) + 24) % 24) * 60) % 1440;
    return pad2(Math.floor(mins / 60)) + ':' + pad2(mins % 60);
  }

  function draw() {
    if (!cw) return;
    S.shift = P.shift.x; S.spread = P.spread.x; S.gain = P.gain.x; S.base = P.base.x;
    for (var k = 0; k < N; k++) S.lvl[k] = P.lvl[k].x;
    S.size = P.size.x; S.dens = Math.max(P.dens.x, 2); S.drift = P.drift.x * L.u;
    S.scatter = clamp(P.scatter.x, 0, 1);
    S.contrast = clamp(P.contrast.x, 0, 1);
    syncPlaneH();
    S.t0 = P.t0.x; S.pStr = UI.mode === 'layers' ? 0 : P.pS.x; S.pX = P.pX.x; S.pY = P.pY.x;
    var b = TL.build(S, L, data);

    if (gl && !gl.isContextLost()) {
      var K = Math.max(P.merge.x, 1.6);
      var W = clamp(Math.ceil(K * b.maxR / b.dx) + 1, 1, 10);
      var pad = b.maxR * 1.8 + S.drift + 6;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAXC, N, gl.RGBA, gl.FLOAT, data);
      gl.uniform2f(loc.uRes, canvas.width, canvas.height);
      gl.uniform1f(loc.uDpr, dpr);
      gl.uniform1f(loc.uXFirst, b.xFirst);
      gl.uniform1f(loc.uDx, b.dx);
      gl.uniform1i(loc.uNC, b.nc);
      gl.uniform1i(loc.uW, W);
      gl.uniform1f(loc.uK, K);
      gl.uniform1f(loc.uGrad, UI.grad ? 1 : 0);
      gl.uniform3f(loc.uBg, bgRGB[0], bgRGB[1], bgRGB[2]);
      gl.uniform1f(loc.uSoftG, UI.grad ? 0.06 + 0.9 * Math.pow(clamp(P.soft.x, 0, 1), 1.3) : 0);
      gl.uniform1f(loc.uAA, Math.max(0.8, L.u * (0.02 + 0.28 * Math.pow(clamp(P.soft.x, 0, 1), 1.5))));
      if (UI.mode === 'layers') {
        var lh = Math.max(1, Math.round(planeH * dpr));
        var srcY = clamp(Math.round((L.yC - planeH / 2) * dpr), 0, Math.max(0, canvas.height - lh));
        gl.uniform1f(loc.uTrans, 1);
        gl.uniform2f(loc.uBand, L.yC - planeH / 2, L.yC + planeH / 2);
        for (var q = 0; q < N; q++) {
          if (!UI.on[q]) continue;
          drawMask.fill(0); drawMask[q] = 1;
          drawOff.fill(0); drawOff[q] = -(1 - S.scatter) * (q - 2) * L.g;
          gl.uniform1fv(loc.uOn, drawMask);
          gl.uniform1fv(loc.uYOff, drawOff);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          var c2 = lctx[q];
          c2.setTransform(1, 0, 0, 1, 0, 0);
          c2.clearRect(0, 0, c2.canvas.width, c2.canvas.height);
          c2.drawImage(canvas, 0, srcY, canvas.width, lh, 0, 0, c2.canvas.width, c2.canvas.height);
          planeTicks(c2);
        }
      } else {
        for (var q2 = 0; q2 < N; q2++) drawMask[q2] = UI.on[q2] ? 1 : 0;
        drawOff.fill(0);
        gl.uniform1fv(loc.uOn, drawMask);
        gl.uniform1fv(loc.uYOff, drawOff);
        gl.uniform1f(loc.uTrans, 1); // transparent: the About page gradient shows through
        var hb = Math.max(2 * L.g, 4 * L.rg);
        gl.uniform2f(loc.uBand, L.yC - hb - pad, L.yC + hb + pad);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }
    drawAxis(b);
    updateTip(b);
  }

  function drawAxis(b) {
    var t0 = S.t0;
    actx.setTransform(dpr, 0, 0, dpr, 0, 0);
    actx.clearRect(0, 0, cw, ch);
    var staticDay = Math.abs(t0 - Math.round(t0 / 24) * 24) < 0.01;
    var x1 = L.x0 + L.plotW;

    if (hover.on) {
      var sIdx = nearestSample(b);
      var xs = L.x0 + (sIdx * b.step - t0) / 24 * L.plotW;
      actx.strokeStyle = AX.cross;
      actx.lineWidth = 1;
      actx.beginPath();
      actx.moveTo(Math.round(xs) + 0.5, L.yC - 2 * L.g - 54);
      actx.lineTo(Math.round(xs) + 0.5, L.axisTop);
      actx.stroke();
    }

    actx.font = '500 11px "articulat-cf", "Instrument Sans", system-ui, sans-serif';
    actx.textAlign = 'center';
    actx.textBaseline = 'top';
    for (var tau = Math.ceil((t0 - 1e-6) / 2) * 2; tau <= t0 + 24 + 1e-6; tau += 2) {
      var x = L.x0 + (tau - t0) / 24 * L.plotW;
      var edge = Math.min(x - L.x0, x1 - x);
      var al = clamp(edge / 24 + 1, 0, 1);
      if (al <= 0) continue;
      actx.globalAlpha = al;
      actx.strokeStyle = '#D5D7DE';
      actx.lineWidth = 1;
      actx.beginPath();
      actx.strokeStyle = AX.tick;
      actx.moveTo(Math.round(x) + 0.5, L.axisTop);
      actx.lineTo(Math.round(x) + 0.5, L.axisTop + 16);
      actx.stroke();
      var h = ((tau % 24) + 24) % 24;
      if (staticDay && tau > t0 + 23.99) h = 24;
      actx.fillStyle = '#8A8B97';
      actx.fillStyle = AX.text;
      actx.fillText(pad2(h) + ':00', x, L.axisTop + 26);
    }
    actx.globalAlpha = 1;

    // Lane keys in the left margin.
    actx.textAlign = 'left';
    actx.textBaseline = 'middle';
    actx.font = '500 10px "articulat-cf", "Instrument Sans", system-ui, sans-serif';
    for (var k = 0; k < N; k++) {
      var ky = L.yC + (k - 2) * L.g;
      actx.globalAlpha = 0; // lane labels (dot + A–E) hidden on the About page
      actx.fillStyle = VARS[k].hex;
      actx.beginPath();
      actx.arc(12, ky, 3.5, 0, 6.2832);
      actx.fill();
      actx.fillStyle = '#8A8B97';
      actx.fillStyle = AX.text;
      actx.fillText(VARS[k].key, 20, ky + 0.5);
      actx.globalAlpha = 1;
    }
  }

  function nearestSample(b) {
    var t = S.t0 + (hover.x - L.x0) / L.plotW * 24;
    var lo = Math.ceil((S.t0 - 1e-6) / b.step), hi = Math.floor((S.t0 + 24 + 1e-6) / b.step);
    return clamp(Math.round(t / b.step), lo, hi);
  }

  var tipCache = '';
  function updateTip(b) {
    if (!hover.on) { tip.classList.remove('show'); return; }
    var sIdx = nearestSample(b), ts = sIdx * b.step;
    var html = '<h3>' + fmtTime(ts) + '</h3>';
    for (var k = 0; k < N; k++) {
      html += '<div class="r"><i style="background:' + VARS[k].hex + '"></i><span>' + VARS[k].key + ' ' + VARS[k].name +
              '</span><b>' + Math.round(TL.value(k, ts, S)) + '</b></div>';
    }
    if (html !== tipCache) { tip.innerHTML = html; tipCache = html; }
    var w = tip.offsetWidth || 170, hgt = tip.offsetHeight || 140;
    var left = hover.x + 18;
    if (left + w > cw - 8) left = hover.x - 18 - w;
    var top = clamp(hover.y - hgt / 2, 8, Math.max(8, ch - hgt - 8));
    tip.style.transform = 'translate(' + left.toFixed(1) + 'px,' + top.toFixed(1) + 'px)';
    tip.classList.add('show');
  }

  /* ---------- Pointer ---------- */
  function onMove(e) {
    if (UI.mode === 'layers') return;
    var r = canvas.getBoundingClientRect();
    var x = e.clientX - r.left, y = e.clientY - r.top;
    if (!hover.on) { P.pX.x = x; P.pY.x = y; }
    hover.on = true; hover.x = x; hover.y = y;
    P.pX.t = x; P.pY.t = y; P.pS.t = 1;
    dirty = true;
  }
  function onLeave() { hover.on = false; P.pS.t = 0; dirty = true; }
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerdown', onMove);
  stage.addEventListener('pointerleave', onLeave);
  stage.addEventListener('pointercancel', onLeave);

  /* ---------- Layers ---------- */
  var stackEl = $('stack'), hint = $('hint');
  var planes = [], lctx = [], planeH = 120;
  VARS.forEach(function (v) {
    var pl = document.createElement('div');
    pl.className = 'plane';
    pl.style.setProperty('--c', v.hex);
    var cv = document.createElement('canvas');
    pl.appendChild(cv);
    stackEl.appendChild(pl);
    planes.push(pl); lctx.push(cv.getContext('2d'));
  });

  function setFocus(k) {
    if (UI.mode !== 'layers') k = -1;
    if (k < 0) delete stackEl.dataset.focus; else stackEl.dataset.focus = String(k);
    planes.forEach(function (pl, j) { pl.classList.toggle('focus', j === k); });
  }
  planes.forEach(function (pl, k) { pl.addEventListener('pointerenter', function () { setFocus(k); }); });
  stackEl.addEventListener('pointerleave', function () { setFocus(-1); });

  function wantPlaneH() {
    var sc = clamp(P.scatter.x, 0, 1);
    return Math.round(clamp(5.8 * L.u * (1 - sc) + (8 * L.rg + 3.0 * L.u) * sc, 60, ch * 0.5));
  }
  function syncPlaneH() {
    if (planes.length && wantPlaneH() !== planeH) layoutPlanes();
  }
  function layoutPlanes() {
    planeH = wantPlaneH();
    var lw = canvas.width, lh = Math.max(1, Math.round(planeH * dpr));
    planes.forEach(function (pl) {
      var cv = pl.firstChild;
      pl.style.width = cw + 'px';
      pl.style.height = planeH + 'px';
      pl.style.top = (L.yC - planeH / 2) + 'px';
      if (cv.width !== lw || cv.height !== lh) { cv.width = lw; cv.height = lh; }
    });
    applyPlanes();
  }
  function applyPlanes() {
    var on = UI.mode === 'layers';
    var gz = clamp(ch * 0.14, 46, 120), gc = gz * 0.3;
    var s = clamp((0.9 * ch - 3.39 * gz) / (0.2486 * cw + 0.2 * planeH), 0.32, 0.95);
    planes.forEach(function (pl, k) {
      pl.classList.toggle('off', !UI.on[k]);
      pl.style.setProperty('--rx', on ? '58deg' : '0deg');
      pl.style.setProperty('--rz', on ? '-28deg' : '0deg');
      pl.style.setProperty('--z', (on ? (2 - k) * (UI.expanded ? gz : gc) : 0).toFixed(1) + 'px');
      pl.style.setProperty('--s', on ? s.toFixed(3) : '1');
      pl.style.setProperty('--ty', on ? '20px' : '0px');
    });
  }
  function planeTicks(c2) {
    c2.setTransform(dpr, 0, 0, dpr, 0, 0);
    var t0 = S.t0, x1 = L.x0 + L.plotW, hy = planeH;
    c2.font = '500 11px "articulat-cf", "Instrument Sans", system-ui, sans-serif';
    c2.textAlign = 'center';
    c2.textBaseline = 'alphabetic';
    c2.strokeStyle = '#9A9BA7';
    c2.fillStyle = '#8A8B97';
    c2.lineWidth = 1;
    for (var tau = Math.ceil((t0 - 1e-6) / 2) * 2; tau <= t0 + 24 + 1e-6; tau += 2) {
      var x = L.x0 + (tau - t0) / 24 * L.plotW;
      var al = clamp(Math.min(x - L.x0, x1 - x) / 24 + 1, 0, 1);
      if (al <= 0) continue;
      var h = ((tau % 24) + 24) % 24, big = h % 6 === 0;
      c2.globalAlpha = al * (big ? 0.85 : 0.45);
      c2.beginPath();
      c2.strokeStyle = AX.plane; c2.fillStyle = AX.plane;
      c2.moveTo(Math.round(x) + 0.5, hy - 1);
      c2.lineTo(Math.round(x) + 0.5, hy - (big ? 9 : 5));
      c2.stroke();
      if (big) c2.fillText(pad2(h) + ':00', x, hy - 14);
    }
    c2.globalAlpha = 1;
  }

  function setMode(m) {
    UI.mode = m;
    stage.classList.toggle('layers', m === 'layers');
    $('mMerged').setAttribute('aria-pressed', m === 'merged' ? 'true' : 'false');
    $('mLayers').setAttribute('aria-pressed', m === 'layers' ? 'true' : 'false');
    $('expand').disabled = m !== 'layers';
    hint.textContent = m === 'layers'
      ? 'Each color is its own field, so blobs only merge within a layer. Hover a layer to isolate it.'
      : 'Sample data. Move the pointer over the field to swell nearby blobs.';
    if (m === 'layers') onLeave();
    setFocus(-1);
    applyPlanes();
    dirty = true;
  }
  $('mMerged').addEventListener('click', function () { setMode('merged'); });
  function setGrad(on) {
    UI.grad = on;
    $('cGrad').setAttribute('aria-pressed', on ? 'true' : 'false');
    $('cSolid').setAttribute('aria-pressed', on ? 'false' : 'true');
    dirty = true;
  }
  $('cGrad').addEventListener('click', function () { setGrad(true); });
  $('cSolid').addEventListener('click', function () { setGrad(false); });

  /* ---------- Background color ---------- */
  var AX = { text: '#8A8B97', tick: '#D5D7DE', cross: 'rgba(22,22,29,0.12)', plane: '#9A9BA7' };
  var bgRGB = [1, 1, 1];
  var BG_PRESETS = [['White', '#FFFFFF'], ['Cream', '#FBF4E8'], ['Mist', '#E9EBF1'], ['Sky', '#D9E9FB'], ['Blush', '#FBE1E5'], ['Plum', '#2D0919'], ['Navy', '#0E1A3A'], ['Forest', '#0F2A22'], ['Ink', '#101018']];
  var swBtns = [];
  function applyBg(hex) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return false;
    hex = hex.toUpperCase();
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    bgRGB = [r / 255, g / 255, b / 255];
    var dark = 0.299 * r + 0.587 * g + 0.114 * b < 120;
    AX = dark
      ? { text: '#B9BAC8', tick: 'rgba(255,255,255,0.28)', cross: 'rgba(255,255,255,0.24)', plane: 'rgba(255,255,255,0.55)' }
      : { text: '#8A8B97', tick: '#D5D7DE', cross: 'rgba(22,22,29,0.12)', plane: '#9A9BA7' };
    stage.parentNode.style.background = hex;
    stage.style.background = hex;
    stage.style.setProperty('--axis', AX.text);
    $('bgPick').value = hex.toLowerCase();
    $('bgHex').value = hex;
    swBtns.forEach(function (s) { s.setAttribute('aria-pressed', s.getAttribute('data-hex') === hex ? 'true' : 'false'); });
    dirty = true;
    return true;
  }
  BG_PRESETS.forEach(function (p) {
    var s = document.createElement('button');
    s.type = 'button'; s.className = 'sw';
    s.style.background = p[1];
    s.setAttribute('data-hex', p[1]);
    s.setAttribute('aria-pressed', p[1] === '#FFFFFF' ? 'true' : 'false');
    s.setAttribute('aria-label', p[0] + ' background');
    s.title = p[0];
    s.addEventListener('click', function () { applyBg(p[1]); });
    $('swatches').appendChild(s); swBtns.push(s);
  });
  $('bgPick').addEventListener('input', function () { applyBg(this.value); });
  $('bgHex').addEventListener('input', function () {
    var v = this.value.trim();
    if (v.charAt(0) !== '#') v = '#' + v;
    if (v.length === 7) applyBg(v);
  });
  $('mLayers').addEventListener('click', function () { setMode('layers'); });
  $('expand').addEventListener('click', function () {
    UI.expanded = !UI.expanded;
    $('expand').textContent = UI.expanded ? 'Collapse layers' : 'Expand layers';
    applyPlanes();
  });
  Array.prototype.slice.call(document.querySelectorAll('.ctl[data-i]')).forEach(function (row, k) {
    var cb = $('c' + k);
    cb.addEventListener('change', function () {
      UI.on[k] = cb.checked;
      row.classList.toggle('off', !cb.checked);
      applyPlanes();
      dirty = true;
    });
    row.addEventListener('pointerenter', function () { setFocus(k); });
    row.addEventListener('pointerleave', function () { setFocus(-1); });
  });

  /* ---------- Loop ---------- */
  var last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    if (flowing && dt > 0) {
      P.t0.x += (0.25 + 1.15 * UI.speed / 100) * dt;
      P.t0.t = P.t0.x; P.t0.v = 0;
    }
    var moving = dt > 0 ? simulate(dt) : false;
    if (moving || flowing || dirty) { draw(); dirty = false; }
  }

  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', function () { if (initGL()) { dirty = true; draw(); } });

  if (!initGL()) {
    $('nogl').hidden = false;
    canvas.style.display = 'none';
    return;
  }
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(stage);
  else window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
})();
