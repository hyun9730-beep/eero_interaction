(function () {
  'use strict';
  var VARS = [
    { key: 'A', name: 'Orange', hex: '#F39B4A' },
    { key: 'B', name: 'Blue',   hex: '#5FBDFF' },
    { key: 'C', name: 'Lime',   hex: '#D2F05E' },
    { key: 'D', name: 'Teal',   hex: '#4FD0CC' },
    { key: 'E', name: 'Violet', hex: '#B98CFF' }
  ];
  var GRADS = [
    { c: '#F4504F', m: '#F39B4A', b: '#FCC75E' },
    { c: '#8C9BFF', m: '#5FBDFF', b: '#C3E3FF' },
    { c: '#A5DA32', m: '#DDF56E', b: '#F8F53D' },
    { c: '#1FC8C9', m: '#A6E4DE', b: '#A9E9C6' },
    { c: '#A27BFF', m: '#D9A6FF', b: '#D3BCFF' }
  ];
  var DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
  var N = 5, MAXC = MODEL.MAXC, TAU = Math.PI * 2, NBMAX = 1024, MAXL = 112, GW = 2560;
  var SHAPE_OF = [0, 0, 0, 0, 0];
  var PATTERNS = {
    weekday: { shift: 0, spread: 1, gain: 1, base: 0.06 }, weekend: { shift: 2.2, spread: 1.25, gain: 0.9, base: 0.08 },
    quiet: { shift: 0, spread: 1, gain: 0.42, base: 0.04 }, surge: { shift: -0.8, spread: 1.35, gain: 1.45, base: 0.10 }
  };
  var UI = { lvl: [60, 60, 60, 60, 60], on: [true, true, true, true, true], merge: 10, soft: 40, size: 50, contrast: 70, dens: 12, warp: 60, thick: 60, tiltS: 30,
             speed: 40, grad: true, spin: true, seed: 0, seedPrev: 0 };
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function $(id) { return document.getElementById(id); }
  function mapMerge(v) { return 2.0 + 4.0 * v / 100; }
  function mapSize(v) { return 0.6 + 0.8 * v / 100; }
  function perDay(v) { return Math.round(6 + 10 * v / 100); }
  function hexRGB(hex) { var n = parseInt(hex.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
  function hexToLab(hex) {
    var c = hexRGB(hex);
    function lin(x) { return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }
    var r = lin(c[0]), g = lin(c[1]), b = lin(c[2]);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }

  /* ---------- Springs ---------- */
  function sp(x, eps, k, z) { return { x: x, v: 0, t: x, eps: eps || 1e-4, k: k || 1, z: z || 0 }; }
  var P = { shift: sp(0), spread: sp(1), gain: sp(1), base: sp(0.06), lvl: UI.lvl.map(function (v) { return sp(v / 60); }),
            merge: sp(mapMerge(UI.merge), 1e-3), soft: sp(UI.soft / 100), size: sp(mapSize(UI.size)), contrast: sp(UI.contrast / 100),
            dens: sp(perDay(UI.dens), 1e-3), warp: sp(UI.warp / 100), seedMix: sp(1, 1e-3, 0.8), thick: sp(UI.thick / 100), tilt: sp(0.55, 1e-3, 0.7, 1) };
  var springs = [P.shift, P.spread, P.gain, P.base, P.merge, P.soft, P.size, P.contrast, P.dens, P.warp, P.seedMix, P.thick, P.tilt].concat(P.lvl);
  function simulate(dt) {
    var w = 9 * (reduced ? 1.8 : 1), n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, moving = false;
    for (var q = 0; q < springs.length; q++) {
      var s = springs[q];
      if (s.x === s.t && s.v === 0) continue;
      var wi = w * s.k, z = s.z || (reduced ? 1 : 0.74);
      for (var j = 0; j < n; j++) { var a = -wi * wi * (s.x - s.t) - 2 * z * wi * s.v; s.v += a * h; s.x += s.v * h; }
      if (Math.abs(s.x - s.t) < s.eps && Math.abs(s.v) < s.eps * 10) { s.x = s.t; s.v = 0; } else moving = true;
    }
    return moving;
  }

  /* ---------- Controls ---------- */
  var stage = $('stage'), canvas = $('cv'), axisCv = $('axis'), actx = axisCv.getContext('2d');
  var dirty = true;
  function fill(input) { input.style.setProperty('--pct', ((input.value - input.min) / (input.max - input.min) * 100) + '%'); }
  VARS.forEach(function (v, k) {
    var row = document.createElement('div');
    row.className = 'ctl'; row.style.setProperty('--c', v.hex);
    row.innerHTML = '<div class="row"><input type="checkbox" class="chk" id="c' + k + '" checked aria-label="Show ' + v.name + '">' +
      '<span style="width:10px;height:10px;border-radius:50%;flex:none;background:radial-gradient(circle at 50% 30%,' + GRADS[k].c + ',' + GRADS[k].m + ' 55%,' + GRADS[k].b + ')"></span>' +
      '<label for="v' + k + '"><span class="k">' + v.key + '</span>' + v.name + '</label><output id="o' + k + '" for="v' + k + '">60</output></div>' +
      '<input type="range" id="v' + k + '" min="0" max="100" step="1" value="60">';
    $('rows').appendChild(row);
    var inp = row.querySelector('input[type=range]'), out = row.querySelector('output'), cb = row.querySelector('.chk');
    fill(inp);
    inp.addEventListener('input', function () { UI.lvl[k] = +inp.value; P.lvl[k].t = UI.lvl[k] / 60; out.textContent = inp.value; fill(inp); dirty = true; });
    cb.addEventListener('change', function () { UI.on[k] = cb.checked; row.classList.toggle('off', !cb.checked); dirty = true; });
  });
  function addSlider(id, label, val, onChange, fmt) {
    var d = document.createElement('div');
    d.className = 'ctl'; d.style.setProperty('--c', '#6A55D6');
    d.innerHTML = '<div class="row"><label for="' + id + '">' + label + '</label><output id="o' + id + '" for="' + id + '">' + val + '</output></div><input type="range" id="' + id + '" min="0" max="100" step="1" value="' + val + '">';
    $('sliders').appendChild(d);
    var inp = $(id), out = $('o' + id);
    function show() { out.textContent = fmt ? fmt(+inp.value) : inp.value; fill(inp); }
    inp.addEventListener('input', function () { onChange(+inp.value); show(); dirty = true; });
    show();
  }
  addSlider('merge', 'Merge Strength', UI.merge, function (v) { UI.merge = v; P.merge.t = mapMerge(v); });
  addSlider('soft', 'Edge Softness', UI.soft, function (v) { UI.soft = v; P.soft.t = v / 100; });
  addSlider('size', 'Blob Size', UI.size, function (v) { UI.size = v; P.size.t = mapSize(v); });
  addSlider('contrast', 'Size Contrast', UI.contrast, function (v) { UI.contrast = v; P.contrast.t = v / 100; });
  addSlider('thick', 'Ring Thickness', UI.thick, function (v) { UI.thick = v; P.thick.t = v / 100; });
  addSlider('tilt', 'Tilt', UI.tiltS, function (v) { UI.tiltS = v; P.tilt.t = 0.25 + 1.0 * v / 100; }, function (v) { return Math.round(0.25 * 57.3 + 57.3 * v / 100); });
  addSlider('dens', 'Blobs per Day', UI.dens, function (v) { UI.dens = v; P.dens.t = perDay(v); }, function (v) { return perDay(v); });
  addSlider('warp', 'Compact Spacing', UI.warp, function (v) { UI.warp = v; P.warp.t = v / 100; });
  addSlider('speed', 'Spin Speed', UI.speed, function (v) { UI.speed = v; });
  P.tilt.t = P.tilt.x = 0.25 + 1.0 * UI.tiltS / 100;

  Array.prototype.forEach.call(document.querySelectorAll('[data-pattern]'), function (b, _, all) {
    b.addEventListener('click', function () {
      var p = PATTERNS[b.getAttribute('data-pattern')];
      P.shift.t = p.shift; P.spread.t = p.spread; P.gain.t = p.gain; P.base.t = p.base;
      Array.prototype.forEach.call(all, function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      dirty = true;
    });
  });
  function pair(onId, offId, set) {
    $(onId).addEventListener('click', function () { set(true); $(onId).setAttribute('aria-pressed', 'true'); $(offId).setAttribute('aria-pressed', 'false'); dirty = true; });
    $(offId).addEventListener('click', function () { set(false); $(onId).setAttribute('aria-pressed', 'false'); $(offId).setAttribute('aria-pressed', 'true'); dirty = true; });
  }
  pair('spinOn', 'spinOff', function (v) { UI.spin = v; });
  pair('cGrad', 'cSolid', function (v) { UI.grad = v; });
  $('shuffle').addEventListener('click', function () { UI.seedPrev = UI.seed; UI.seed += 1; P.seedMix.x = 0; P.seedMix.v = 0; P.seedMix.t = 1; dirty = true; });

  /* ---------- Background ---------- */
  var BG_PRESETS = [['White', '#FFFFFF'], ['Cream', '#FBF6E6'], ['Mist', '#E8F0FD'], ['Blush', '#FDE9E6'], ['Slate', '#262624'], ['Plum', '#2D0919'], ['Navy', '#0D1B38'], ['Black', '#000000']];
  var bgRGB = [1, 1, 1], AX = { text: '#8A8B97', tick: 'rgba(22,22,29,0.22)', dark: false }, swBtns = [];
  function applyBg(hex, from) {
    hex = hex.toUpperCase(); bgRGB = hexRGB(hex);
    var lum = 0.299 * bgRGB[0] + 0.587 * bgRGB[1] + 0.114 * bgRGB[2];
    AX = lum > 0.55 ? { text: '#8A8B97', tick: 'rgba(22,22,29,0.22)', dark: false } : { text: 'rgba(235,235,245,0.72)', tick: 'rgba(235,235,245,0.32)', dark: true };
    stage.style.background = hex; stage.parentNode.style.background = hex;
    if (from !== 'pick') $('bgPick').value = hex.toLowerCase();
    if (from !== 'hex') $('bgHex').value = hex;
    swBtns.forEach(function (s) { s.setAttribute('aria-pressed', s.getAttribute('data-c') === hex ? 'true' : 'false'); });
    dirty = true;
  }
  BG_PRESETS.forEach(function (p) {
    var s = document.createElement('button');
    s.type = 'button'; s.className = 'sw'; s.style.background = p[1]; s.title = p[0]; s.setAttribute('data-c', p[1]); s.setAttribute('aria-label', p[0] + ' background'); s.setAttribute('aria-pressed', 'false');
    s.addEventListener('click', function () { applyBg(p[1]); });
    $('swatches').appendChild(s); swBtns.push(s);
  });
  $('bgPick').addEventListener('input', function () { applyBg($('bgPick').value, 'pick'); });
  $('bgHex').addEventListener('input', function () { var v = $('bgHex').value.trim(); if (v[0] !== '#') v = '#' + v; if (/^#[0-9a-fA-F]{6}$/.test(v)) applyBg(v, 'hex'); });

  /* ---------- WebGL 2 ---------- */
  var VERT = '#version 300 es\nin vec2 aPos;\nvoid main() { gl_Position = vec4(aPos, 0.0, 1.0); }\n';
  var FRAG = [
    '#version 300 es', 'precision highp float;', 'precision highp int;', 'precision highp sampler2D;',
    'uniform sampler2D uB;', 'uniform sampler2D uL;', 'uniform vec2 uRes;', 'uniform float uDpr;', 'uniform float uCS;', 'uniform int uGX;', 'uniform int uGY;',
    'uniform float uK;', 'uniform float uAA;', 'uniform vec3 uLab[5];', 'uniform vec3 uGC[5];', 'uniform vec3 uGM[5];', 'uniform vec3 uGB[5];',
    'uniform float uGrad;', 'uniform vec3 uBg;', 'uniform float uSoftG;',
    'const int MAXL = ' + MAXL + ';', 'out vec4 outColor;', 'const float EPS = 0.001;', 'const vec2 LIGHT = vec2(-0.5547, -0.8321);',
    'vec3 labToLinear(vec3 c) {',
    '  float l_ = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;', '  float m_ = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;', '  float s_ = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;',
    '  float l = l_ * l_ * l_; float m = m_ * m_ * m_; float s = s_ * s_ * s_;',
    '  return vec3(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s);',
    '}',
    'vec3 toSRGB(vec3 c) { c = clamp(c, 0.0, 1.0); vec3 lo = c * 12.92; vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055; return mix(hi, lo, step(c, vec3(0.0031308))); }',
    'void main() {',
    '  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;',
    '  vec4 bg = vec4(0.0);',
    '  int cx = clamp(int(p.x / uCS), 0, uGX - 1);', '  int cy = clamp(int(p.y / uCS), 0, uGY - 1);', '  int cell = cy * uGX + cx;',
    '  float Wr = 1.0 - 1.0 / (uK * uK); Wr *= Wr;',
    '  float F = 0.0; vec2 G = vec2(0.0); vec3 labSum = vec3(0.0); float chromaSum = 0.0; float wSum = 0.0; float rSum = 0.0;',
    '  for (int l = 0; l < MAXL; l++) {',
    '    float fid = texelFetch(uL, ivec2(cell, l), 0).r;',
    '    if (fid < -0.5) break;',
    '    int id = int(fid + 0.5);',
    '    vec4 d = texelFetch(uB, ivec2(id, 0), 0);',
    '    float r = d.z; int k = int(d.w + 0.5);',
    '    vec2 v = p - d.xy;',
    '    float d2 = dot(v, v) + EPS;',
    '    float Rc = r * uK;',
    '    float q = 1.0 - d2 / (Rc * Rc);',
    '    if (q <= 0.0) continue;',
    '    float f = (r * r / d2) * q * q / Wr;',
    '    F += f;',
    '    G -= ((r * r / Wr) * (2.0 * q * q / (d2 * d2) + 4.0 * q / (d2 * Rc * Rc))) * v;',
    '    float w = pow(f, 1.6) * exp(clamp(0.09 * (d.y - p.y), -8.0, 8.0));',
    '    float t = dot(v, LIGHT) / (r * 1.2 + 0.5);',
    '    float kk = 0.5 - 0.5 * t / (1.0 + abs(t));',
    '    vec3 lab = uLab[k]; lab.x -= 0.06 * kk; lab.yz *= 1.0 + 0.14 * kk;',
    '    if (uGrad > 0.5) {',
    '      vec2 u = v / r;',
    '      float yb = smoothstep(-0.1, 0.95, u.y);',
    '      vec3 g = mix(uGM[k], uGB[k], yb);',
    '      vec2 hq = (u - vec2(0.0, -0.5)) * vec2(0.78, 1.0);',
    '      float hs = 1.0 - smoothstep(0.0, 0.95, length(hq));',
    '      g = mix(g, uGC[k], hs * hs * (3.0 - 2.0 * hs));',
    '      lab = g;',
    '    }',
    '    labSum += w * lab; chromaSum += w * length(lab.yz); wSum += w; rSum += w * r;',
    '  }',
    '  if (wSum <= 0.0) { outColor = bg; return; }',
    '  vec3 labOut = labSum / wSum;',
    '  float c0 = length(labOut.yz); float cT = chromaSum / wSum;',
    '  if (c0 > 0.0001) { labOut.yz *= mix(1.0, clamp(cT / c0, 1.0, 1.8), 0.7); }',
    '  vec3 rgb = toSRGB(labToLinear(labOut));',
    '  float Fs = max(F, 0.00000001); float h = inversesqrt(Fs);',
    '  float gh = 0.5 * length(G) / (Fs * sqrt(Fs));',
    '  float sdIn = (1.0 - h) / max(gh, 0.0001);',
    '  float sdOut = (F - 1.0) / max(length(G), 0.0001);',
    '  float sd = mix(sdOut, sdIn, step(1.0, F));',
    '  float aaE = uGrad > 0.5 ? max(uAA, uSoftG * rSum / wSum) : uAA;',
    '  float a = smoothstep(-aaE, aaE, sd);',
    '  if (uGrad > 0.5) a = a * a * (3.0 - 2.0 * a);',
    '  outColor = vec4(rgb * a, a);',
    '}'
  ].join('\n');
  var gl = null, prog = null, loc = {}, texB, texL;
  var Tb = new Float32Array(NBMAX * 4), Tl = new Float32Array(GW * MAXL);
  var labBuf = new Float32Array(15), gcBuf = new Float32Array(15), gmBuf = new Float32Array(15), gbBuf = new Float32Array(15);
  VARS.forEach(function (v, q) { labBuf.set(hexToLab(v.hex), q * 3); gcBuf.set(hexToLab(GRADS[q].c), q * 3); gmBuf.set(hexToLab(GRADS[q].m), q * 3); gbBuf.set(hexToLab(GRADS[q].b), q * 3); });
  function compile(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); throw new Error('Shader compile failed'); }
    return s;
  }
  function mkTex(w, h, ifmt, fmt) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, gl.FLOAT, null);
    return t;
  }
  function initGL() {
    gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) return false;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return false; }
    } catch (e) { return false; }
    gl.useProgram(prog);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var a = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ['uB', 'uL', 'uRes', 'uDpr', 'uCS', 'uGX', 'uGY', 'uK', 'uAA', 'uLab', 'uGC', 'uGM', 'uGB', 'uGrad', 'uBg', 'uSoftG'].forEach(function (n) { loc[n] = gl.getUniformLocation(prog, n); });
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.activeTexture(gl.TEXTURE0); texB = mkTex(NBMAX, 1, gl.RGBA32F, gl.RGBA);
    gl.activeTexture(gl.TEXTURE1); texL = mkTex(GW, MAXL, gl.R32F, gl.RED);
    gl.uniform1i(loc.uB, 0); gl.uniform1i(loc.uL, 1);
    gl.uniform3fv(loc.uLab, labBuf); gl.uniform3fv(loc.uGC, gcBuf); gl.uniform3fv(loc.uGM, gmBuf); gl.uniform3fv(loc.uGB, gbBuf);
    return true;
  }

  /* ---------- Model state ---------- */
  var cw = 0, ch = 0, dpr = 1;
  var UNIT = 10, DAYW = 18 * UNIT, WEEK = 7 * DAYW;
  var L = { x0: 0, plotW: WEEK, u: UNIT, g: 1, yC: 60, axisTop: 114 };
  var S = { shift: 0, spread: 1, gain: 1, base: 0.06, lvl: [1, 1, 1, 1, 1], size: 1, dens: 71, drift: 0, t0: 0, scatter: 1, warp: 0.6, contrast: 0.7,
            seed: 0, seedPrev: 0, seedMix: 1, span: 168, ring: true, week: true };
  var data = new Float32Array(MAXC * N * 3), curB = null, sig = '';
  function model() {
    var s = [P.shift.x, P.spread.x, P.gain.x, P.base.x, P.contrast.x, P.size.x, P.dens.x, P.warp.x, P.seedMix.x, UI.seed, UI.seedPrev].concat(P.lvl.map(function (q) { return q.x; })).join(',');
    if (s === sig && curB) return curB;
    sig = s;
    S.shift = P.shift.x; S.spread = P.spread.x; S.gain = P.gain.x; S.base = P.base.x;
    for (var k = 0; k < N; k++) S.lvl[k] = P.lvl[k].x;
    S.size = P.size.x; S.dens = Math.round(Math.max(P.dens.x, 4) * 7) + 1; S.warp = clamp(P.warp.x, 0, 1); S.contrast = clamp(P.contrast.x, 0, 1);
    S.seed = UI.seed; S.seedPrev = UI.seedPrev; S.seedMix = clamp(P.seedMix.x, 0, 1);
    curB = MODEL.build(S, L, SHAPE_OF, data);
    return curB;
  }

  /* ---------- View ---------- */
  var VIEW = { spin: -1.1, vel: 0, roll: -0.22 }, drag = null;
  canvas.addEventListener('pointerdown', function (e) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), dx: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} canvas.classList.add('drag'); VIEW.vel = 0; });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now(), dt = Math.max(1, now - drag.t);
    VIEW.spin += dx * 0.008; drag.dx = drag.dx * 0.6 + (dx * 0.008 / (dt / 1000)) * 0.4;
    P.tilt.x = clamp(P.tilt.x - dy * 0.006, 0.2, 1.35); P.tilt.t = P.tilt.x; P.tilt.v = 0;
    var ts = $('tilt'); ts.value = Math.round((P.tilt.x - 0.25) * 100); fill(ts); $('otilt').textContent = Math.round(57.3 * P.tilt.x); UI.tiltS = +ts.value;
    drag.x = e.clientX; drag.y = e.clientY; drag.t = now; dirty = true;
  });
  function endDrag(e) { if (!drag || e.pointerId !== drag.id) return; VIEW.vel = clamp(drag.dx, -6, 6) * 0.85; drag = null; canvas.classList.remove('drag'); try { canvas.releasePointerCapture(e.pointerId); } catch (_) {} }
  canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
  $('resetView').addEventListener('click', function () { VIEW.spin = -1.1; VIEW.vel = 0; P.tilt.t = 0.55; var ts = $('tilt'); ts.value = 30; fill(ts); $('otilt').textContent = Math.round(57.3 * 0.55); UI.tiltS = 30; dirty = true; });

  /* ---------- Draw ---------- */
  function resize() {
    cw = canvas.clientWidth; ch = canvas.clientHeight;
    if (!cw || !ch) return;
    dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (cw * ch))));
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    axisCv.width = Math.round(cw * dpr); axisCv.height = Math.round(ch * dpr);
    draw(); dirty = false;
  }
  var orbs = [];
  function draw() {
    if (!cw) return;
    var b = model();
    var elev = clamp(P.tilt.x, 0.15, 1.4), sinE = Math.sin(elev), cosE = Math.cos(elev), sinR = Math.sin(VIEW.roll), cosR = Math.cos(VIEW.roll);
    var thick = clamp(P.thick.x, 0.2, 1.6), R0 = WEEK / TAU, PERSP = 0.30 / R0;
    var extent = R0 + 46 * thick + 24;
    var sc = Math.min(cw * 0.49 / (extent * 1.1), ch * 0.46 / (extent * sinE * 1.12 + 26));
    var cx = cw / 2, cy = ch / 2;
    function proj(theta, rho) {
      var X = rho * Math.cos(theta), Z = rho * Math.sin(theta), sy = Z * sinE, dep = Z * cosE;
      var xr = X * cosR - sy * sinR, yr = X * sinR + sy * cosR, pf = 1 / (1 - dep * PERSP);
      return [cx + xr * pf * sc, cy + yr * pf * sc, pf, dep];
    }
    // project every blob onto the screen
    orbs.length = 0;
    for (var k = 0; k < N; k++) {
      if (!UI.on[k]) continue;
      for (var j = 0; j < b.nc; j++) {
        var ts = (b.s0 + j) * b.step;
        if (ts < -1e-6 || ts >= S.span - 1e-6) continue;
        var idx = (k * MAXC + j) * 3, r = data[idx + 1];
        if (r < 0.4 || orbs.length >= NBMAX) continue;
        var x = b.px[k * MAXC + j], y = data[idx];
        var p = proj(TAU * x / WEEK + VIEW.spin, R0 + (y - L.yC) * thick);
        orbs.push([p[0], p[1], r * sc * p[2], k]);
      }
    }
    // (Feel your Time 과 동일) 큰 입자 안쪽·바로 옆의 작은 입자는 그 뒤에 가려진 것으로 보고 숨김
    (function () {
      var keep = [], n = orbs.length, a, c;
      for (a = 0; a < n; a++) {
        var oa = orbs[a], hid = false;
        for (c = 0; c < n && !hid; c++) {
          var ob = orbs[c];
          if (c === a || ob[2] < 2.6 * oa[2]) continue;
          var ex = ob[0] - oa[0], ey = ob[1] - oa[1], rr = 1.7 * ob[2];
          if (ex * ex + ey * ey < rr * rr) hid = true;
        }
        if (!hid) keep.push(oa);
      }
      orbs.length = 0; for (a = 0; a < keep.length; a++) orbs.push(keep[a]);
    })();
    var K = Math.max(P.merge.x, 1.6);
    if (gl && !gl.isContextLost()) {
      var cs = Math.max(24, Math.ceil(Math.sqrt(cw * ch / 1900))), GX = Math.ceil(cw / cs), GY = Math.ceil(ch / cs);
      var cnt = new Int32Array(GX * GY);
      Tl.fill(-1);
      for (var i = 0; i < orbs.length; i++) {
        var o = orbs[i];
        Tb[i * 4] = o[0]; Tb[i * 4 + 1] = o[1]; Tb[i * 4 + 2] = o[2]; Tb[i * 4 + 3] = o[3];
        var Rc = o[2] * K + 1, gx0 = clamp(Math.floor((o[0] - Rc) / cs), 0, GX - 1), gx1 = clamp(Math.floor((o[0] + Rc) / cs), 0, GX - 1);
        var gy0 = clamp(Math.floor((o[1] - Rc) / cs), 0, GY - 1), gy1 = clamp(Math.floor((o[1] + Rc) / cs), 0, GY - 1);
        if (o[0] + Rc < 0 || o[0] - Rc > cw || o[1] + Rc < 0 || o[1] - Rc > ch) continue;
        for (var gy = gy0; gy <= gy1; gy++) for (var gx = gx0; gx <= gx1; gx++) {
          var cell = gy * GX + gx;
          if (cell < GW && cnt[cell] < MAXL) { Tl[cnt[cell] * GW + cell] = i; cnt[cell]++; }
        }
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texB); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NBMAX, 1, gl.RGBA, gl.FLOAT, Tb);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texL); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GW, MAXL, gl.RED, gl.FLOAT, Tl);
      gl.uniform2f(loc.uRes, canvas.width, canvas.height); gl.uniform1f(loc.uDpr, dpr);
      gl.uniform1f(loc.uCS, cs); gl.uniform1i(loc.uGX, GX); gl.uniform1i(loc.uGY, GY); gl.uniform1f(loc.uK, K);
      gl.uniform1f(loc.uGrad, UI.grad ? 1 : 0); gl.uniform3f(loc.uBg, bgRGB[0], bgRGB[1], bgRGB[2]);
      var soft = clamp(P.soft.x, 0, 1), u2 = UNIT * sc;
      gl.uniform1f(loc.uSoftG, UI.grad ? 0.06 + 0.9 * Math.pow(soft, 1.3) : 0);
      gl.uniform1f(loc.uAA, Math.max(0.8, u2 * (0.02 + 0.28 * Math.pow(soft, 1.5))));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // day labels on the overlay
    actx.setTransform(dpr, 0, 0, dpr, 0, 0); actx.clearRect(0, 0, cw, ch);
    actx.font = '500 11px "articulat-cf", "Instrument Sans", system-ui, sans-serif'; actx.textAlign = 'center'; actx.textBaseline = 'middle';
    var depthMax = R0 * cosE || 1;
    for (var d = 0; d < 7; d++) {
      var t0 = TAU * d / 7 + VIEW.spin, a0 = proj(t0, R0 - 46 * thick - 8), a1 = proj(t0, R0 + 46 * thick + 8);
      actx.strokeStyle = AX.dark ? 'rgba(255,255,255,0.16)' : 'rgba(22,22,29,0.14)'; actx.lineWidth = 1;
      actx.beginPath(); actx.moveTo(a0[0], a0[1]); actx.lineTo(a1[0], a1[1]); actx.stroke();
      var pl = proj(TAU * (d + 0.5) / 7 + VIEW.spin, R0 + (44 + 16) * thick + 10);
      actx.globalAlpha = clamp(0.45 + 0.55 * (pl[3] / depthMax * 0.5 + 0.5), 0.35, 1);
      actx.fillStyle = AX.text; actx.fillText(DAYS[d], pl[0], pl[1]);
    }
    actx.globalAlpha = 0.9; actx.font = '500 12px "articulat-cf", "Instrument Sans", system-ui, sans-serif';
    var front = ((Math.PI / 2 - VIEW.spin) / TAU % 1 + 1) % 1, di = Math.floor(front * 7) % 7, cc = proj(0, 0);
    actx.fillText(DAYS[di], cc[0], cc[1]); actx.globalAlpha = 1;
  }

  var last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min((now - last) / 1000, 1 / 20); last = now;
    var moving = dt > 0 ? simulate(dt) : false, spinning = false;
    if (!drag) {
      if (Math.abs(VIEW.vel) > 0.02) { VIEW.spin += VIEW.vel * dt; VIEW.vel *= Math.pow(0.04, dt); spinning = true; }
      else if (UI.spin && !reduced) { VIEW.spin += (0.06 + 0.5 * UI.speed / 100) * 0.35 * dt; spinning = true; }
    }
    if (moving || dirty || spinning) { draw(); dirty = false; }
  }
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', function () { if (initGL()) { dirty = true; draw(); } });
  applyBg('#FFFFFF');
  if (!initGL()) { $('nogl').hidden = false; canvas.style.display = 'none'; return; }
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
})();
