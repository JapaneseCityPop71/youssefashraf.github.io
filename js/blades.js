/* Hero scene: two rows of blades that scatter into petals as the page scrolls.
   The scatter is a pure function of scroll position, so scrolling back restores the blades.
   Nothing is drawn while idle: frames run only for the entrance, scrolling and the pointer. */
(function () {
  "use strict";
  var canvas = document.getElementById("blades");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var hero = canvas.parentElement;
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");
  var TAU = Math.PI * 2, SW = 96, SH = 1200;
  var mask = sheet(SW, SH).getContext("2d");
  var W = 0, H = 0, dpr = 1, blades = [], petals = [], blade, petalImgs, C, G;
  var intro = still.matches ? 1 : 0, p = 0, time = 0, gust = 0, last = 0, raf = 0, t0 = 0, visible = true;
  var ptr = { x: -9999, y: -9999, push: 0 };

  var NIGHT = {
    sky: ["#0c0b13", "#14101f", "#2b1730"], floor: ["#2b1730", "#120e19", "#0c0b13"], halo: "255,150,180",
    flat: ["#7d8399", "#444659", "#4d3550"], edge: ["#ffffff", "#dfe3ec", "#f3c3d0"],
    spine: "#1a1924", petal: ["#ffd9e1", "#f4a7b4", "#d7647f"], far: .5, mirror: .2
  };
  var HAORI = {
    sky: ["#f4f5f8", "#eef0f5", "#f2dfe6"], floor: ["#f2dfe6", "#f1edf2", "#f4f5f8"], halo: "255,255,255",
    flat: ["#a9afbd", "#c9cdd8", "#cf9fb0"], edge: ["#eef1f6", "#e4e8f0", "#f3d3dd"],
    spine: "#5b6070", rim: "#8d93a3", petal: ["#e58aa2", "#cf4f76", "#a82c54"], far: .55, mirror: .16
  };

  function rng(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  function grad(c, x0, y0, x1, y1, cols) {
    var g = c.createLinearGradient(x0, y0, x1, y1);
    cols.forEach(function (k, i) { g.addColorStop(i / (cols.length - 1), k); });
    return g;
  }
  function sheet(w, h) { var s = document.createElement("canvas"); s.width = w; s.height = h; return s; }

  /* One blade, point up: broad flat, ridge line, bright cutting edge, slight curve. */
  function drawBlade() {
    var s = sheet(SW, SH), c = s.getContext("2d");
    var sori = function (y) { var t = 1 - y / SH; return 34 * t * t; };          // curve
    var spine = function (y) { return 16 + sori(y); };
    var edge = function (y) { return 56 + sori(y) - 11 * (1 - y / SH); };
    var ridge = function (y) { return spine(y) + (edge(y) - spine(y)) * .6; };
    var KI = 118, y;                                                              // start of the point
    function strip(a, b, tipA, tipB) {
      c.beginPath(); c.moveTo(tipA[0], tipA[1]);
      for (y = KI; y <= SH; y += 24) c.lineTo(a(y), y);
      c.lineTo(a(SH), SH); c.lineTo(b(SH), SH);
      for (y = SH; y >= KI; y -= 24) c.lineTo(b(y), y);
      c.lineTo(tipB[0], tipB[1]); c.closePath();
    }
    var tip = [spine(0) + 1, 2];
    strip(spine, edge, tip, tip); c.fillStyle = grad(c, 0, 0, 0, SH, C.flat); c.fill();
    strip(ridge, edge, tip, tip); c.fillStyle = grad(c, 0, 0, 0, SH, C.edge); c.fill();
    // temper line: a soft wave between the edge and the ridge
    c.beginPath(); c.moveTo(ridge(KI) + 3, KI);
    for (y = KI; y <= SH; y += 6) c.lineTo(ridge(y) + 8 + Math.sin(y * .045) * 2.6 + Math.sin(y * .017) * 2.4, y);
    c.lineTo(ridge(SH), SH);
    for (y = SH; y >= KI; y -= 24) c.lineTo(ridge(y), y);
    c.closePath(); c.fillStyle = C.flat[0]; c.globalAlpha = .55; c.fill(); c.globalAlpha = 1;
    c.beginPath(); c.moveTo(tip[0], tip[1]);
    for (y = KI; y <= SH; y += 24) c.lineTo(spine(y), y);
    c.strokeStyle = C.spine; c.lineWidth = 3; c.stroke();
    if (C.rim) {                                                                 // outline the edge on white
      c.beginPath(); c.moveTo(tip[0], tip[1]);
      for (y = KI; y <= SH; y += 24) c.lineTo(edge(y), y);
      c.strokeStyle = C.rim; c.lineWidth = 2; c.stroke();
    }
    c.beginPath(); c.moveTo(ridge(KI), KI); c.lineTo(edge(KI), KI - 12);
    c.strokeStyle = C.flat[0]; c.lineWidth = 1.5; c.stroke();
    return s;
  }
  function drawPetals() {
    return C.petal.map(function (col, i) {
      var s = sheet(48, 48), c = s.getContext("2d");
      c.translate(24, 24);
      c.beginPath(); c.moveTo(-21, 0);
      c.bezierCurveTo(-8, -13, 10, -11, 20, -3); c.lineTo(15, 0); c.lineTo(20, 4);
      c.bezierCurveTo(8, 10, -9, 9, -21, 0);
      c.fillStyle = grad(c, -20, 0, 20, 0, [col, C.petal[Math.max(0, i - 1)]]); c.fill();
      return s;
    });
  }

  function layout() {
    var phone = W < 720;
    // horizon, vanishing point, camera height, blade height, lanes; near = closest depth per row
    G = phone
      ? { vx: W * .5, hy: H * .8, cam: H * .2, bh: H * .46, lane: W * .5, near: [1.15, 1.15], n: 7, count: 150 }
      : { vx: W * .7, hy: H * .66, cam: H * .36, bh: H * 1.16, lane: Math.min(W * .32, 620), near: [1.62, 1], n: 9, count: 420 };
    var r = rng(6); blades = []; petals = [];
    [-1, 1].forEach(function (side, row) {
      for (var i = 0; i < G.n; i++) {
        var z = G.near[row] * Math.pow(1.3, i), s = 1 / z;
        blades.push({
          side: side, s: s, x: G.vx + side * G.lane * s, y: G.hy + G.cam * s, h: G.bh * s,
          off: i === 0 && row === 0 ? -.3 : i === 2 && row === 1 ? -.24 : r() * .42,
          rise: .5 * (i / G.n) + r() * .08
        });
      }
    });
    blades.sort(function (a, b) { return a.s - b.s; });
    var total = blades.reduce(function (t, b) { return t + Math.sqrt(b.s); }, 0);
    blades.forEach(function (b) {
      var n = Math.round(G.count * Math.sqrt(b.s) / total);
      for (var j = 0; j < n; j++) petals.push({
        b: b, u: (j + r()) / n, r1: r(), r2: r(), r3: r(), img: r() * 3 | 0, ox: 0, oy: 0
      });
    });
  }

  var SPAN = .5;
  function cut(b) { return clamp((p - b.off) / SPAN, 0, 1); }        // share of the blade gone, from the tip

  function drawScene() {
    var i, b;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = grad(ctx, 0, 0, 0, G.hy, C.sky); ctx.fillRect(0, 0, W, G.hy + 1);
    ctx.fillStyle = grad(ctx, 0, G.hy, 0, H, C.floor); ctx.fillRect(0, G.hy, W, H - G.hy);
    var R = Math.max(W, H) * .42, halo = ctx.createRadialGradient(G.vx, G.hy, 0, G.vx, G.hy, R);
    for (i = 0; i <= 10; i++) halo.addColorStop(i / 10, "rgba(" + C.halo + "," + (.5 * Math.pow(1 - i / 10, 3)).toFixed(3) + ")");
    ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);

    for (i = 0; i < blades.length; i++) {
      b = blades[i];
      var up = clamp((intro - b.rise) / .42, 0, 1); up = 1 - Math.pow(1 - up, 4);
      var d = cut(b), left = 1 - d;
      if (up <= 0 || left <= .002) continue;
      var w = b.h * SW / SH * 1.05, bottom = b.y + b.h * (1 - up);
      ctx.save();
      ctx.beginPath(); ctx.rect(b.x - w, -10, w * 2, b.y + 10); ctx.clip();
      ctx.translate(b.x, bottom); ctx.scale(b.side < 0 ? 1 : -1, 1);
      var a = C.far + (1 - C.far) * clamp(b.s * 1.5, 0, 1);
      // the break: the steel thins to nothing toward the cut
      var steel = blade, band = Math.min(.2, left), solid = left - (d > 0 ? band : 0);
      if (d > 0) {
        var m0 = SH * d, fade = mask.createLinearGradient(0, m0, 0, m0 + SH * band);
        fade.addColorStop(0, "rgba(0,0,0,0)"); fade.addColorStop(.5, "rgba(0,0,0,.3)"); fade.addColorStop(1, "#000");
        mask.globalCompositeOperation = "copy"; mask.drawImage(blade, 0, 0);
        mask.globalCompositeOperation = "destination-in"; mask.fillStyle = fade; mask.fillRect(0, 0, SW, SH);
        steel = mask.canvas;
      }
      ctx.globalAlpha = a;
      ctx.drawImage(steel, -w / 2, -b.h, w, b.h);
      ctx.restore();
      // reflection on the floor
      var m = Math.min(solid, .3) * up;
      if (m > .01) {
        ctx.save(); ctx.translate(b.x, b.y); ctx.scale(b.side < 0 ? 1 : -1, -1);
        ctx.globalAlpha = a * C.mirror;
        ctx.drawImage(blade, 0, SH * (1 - m), SW, SH * m, -w / 2, -b.h * m, w, b.h * m);
        ctx.restore();
      }
    }

    if (intro < .55) return;
    var appear = clamp((intro - .55) / .45, 0, 1);
    for (i = 0; i < petals.length; i++) {
      var q = petals[i]; b = q.b;
      var born = b.off + SPAN * q.u, age = (p - born) * 1.5;
      if (age <= 0) continue;
      var s = Math.sqrt(b.s), sw = time * (.5 + q.r1) + q.r2 * TAU;
      var x = b.x - age * W * (.22 + .5 * q.r1) + Math.sin(sw + age * 7) * 26 * s + q.ox;
      var y = b.y - b.h * (1 - q.u) + age * H * (.5 * q.r2 - .12) + age * age * H * .3 + Math.cos(sw * .8 + age * 5) * 16 * s + q.oy;
      if (x < -30 || y > H + 30) continue;
      q.x = x; q.y = y;
      var size = (9 + 17 * q.r3) * s * (1 + age * .9);
      var turn = q.r3 * TAU + age * 9 + time * (.4 + q.r2 * .6), flip = .35 + .65 * Math.abs(Math.cos(sw * .7 + age * 6));
      var cos = Math.cos(turn) * dpr, sin = Math.sin(turn) * dpr;
      ctx.setTransform(cos, sin, -sin * flip, cos * flip, x * dpr, y * dpr);
      ctx.globalAlpha = appear * clamp(age * 14, 0, 1) * clamp(1.7 - age, 0, 1) *
        (W < 720 ? clamp((y / H - .3) * 3, .25, 1) : clamp((x / W - .36) * 7, .28, 1));   // dimmer behind the text
      ctx.drawImage(petalImgs[q.img], -size / 2, -size / 2, size, size);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1;
  }

  /* 0 at the top of the page, 1 once most of the hero has scrolled away */
  function target() { return still.matches ? 0 : clamp(window.scrollY / (H * .8), 0, 1); }

  function frame(now) {
    raf = 0;
    var dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    if (intro < 1) { t0 = t0 || now; intro = Math.min(1, (now - t0) / 2000); gust = 1; }
    var t = target(), d = t - p;
    if (Math.abs(d) > .0005) { p += d * (1 - Math.exp(-dt * 9)); gust = Math.max(gust, .8); } else p = t;
    time += dt * gust; gust *= Math.exp(-dt * .9); ptr.push *= Math.exp(-dt * 5);
    for (var i = 0; i < petals.length; i++) {
      var q = petals[i];
      if (ptr.push > .02 && q.x !== undefined) {
        var dx = q.x - ptr.x, dy = q.y - ptr.y, l = Math.sqrt(dx * dx + dy * dy) || 1;
        if (l < 170) { var f = (1 - l / 170) * ptr.push * 620 * dt; q.ox += dx / l * f; q.oy += dy / l * f; }
      }
      q.ox *= Math.exp(-dt * .8); q.oy *= Math.exp(-dt * .8);
    }
    drawScene();
    if (visible && (intro < 1 || gust > .015 || p !== t)) wake();
  }
  function wake() { if (!raf && visible) { raf = requestAnimationFrame(frame); } }
  function start() { if (!raf) last = performance.now(); wake(); }

  function paint() {
    C = document.documentElement.getAttribute("data-theme") === "light" ? HAORI : NIGHT;
    blade = drawBlade(); petalImgs = drawPetals(); drawScene();
  }
  function resize() {
    var w = hero.clientWidth, h = hero.clientHeight;
    if (w === W && Math.abs(h - H) < 120) return;                    // phone address bar sliding away
    W = w; H = h; dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    layout(); p = target(); paint(); start();
  }

  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  if ("IntersectionObserver" in window) new IntersectionObserver(function (e) {
    visible = e[e.length - 1].isIntersecting; if (visible) start();
  }).observe(hero);
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", start, { passive: true });
  still.addEventListener("change", function () { intro = 1; start(); });
  hero.addEventListener("pointermove", function (e) {
    if (still.matches || e.pointerType === "touch") return;
    var r = hero.getBoundingClientRect();
    ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top;
    ptr.push = 1; gust = Math.max(gust, .5); start();
  });
  resize();
})();
