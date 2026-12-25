// The title city: traffic, a drone and data running between buildings, a lens that shows the hidden network.
(() => {
  const C = window.CITY, still = matchMedia('(prefers-reduced-motion: reduce)'), top = document.querySelector('.title-screen'), box = document.querySelector('.day .city');
  const cars = document.getElementById('cars'), net = document.getElementById('net'), a = cars.getContext('2d'), b = net.getContext('2d'), mask = new Image(); mask.src = 'assets/city-mask.webp';
  let W = 0, H = 0, D = 1, shown = true, raf = 0, last = 0, time = 0;
  const P = (x, y, z = 0) => [(C.origin[0] + x * (C.ux[0] - C.origin[0]) + y * (C.uy[0] - C.origin[0]) + z * (C.uz[0] - C.origin[0])) * W, (C.origin[1] + x * (C.ux[1] - C.origin[1]) + y * (C.uy[1] - C.origin[1]) + z * (C.uz[1] - C.origin[1])) * H];
  const PAINT = ['#ff3f8e', '#ffd91f', '#19c8e6', '#fff6e6', '#ff7a2f', '#7a43d6'];
  // Roads run along x and y; each car keeps to its own lane
  const fleet = []; for (const x of [-4.4, 1.2, 6.4]) for (let i = 0; i < 4; i++) fleet.push({ along: 'y', at: x, dir: i % 2 ? 1 : -1, s: Math.random() * 20 - 10, v: 1.5 + Math.random() * 1.3, c: PAINT[fleet.length % 6] });
  for (const y of [-6.6, -.9, 4.8]) for (let i = 0; i < 4; i++) fleet.push({ along: 'x', at: y, dir: i % 2 ? 1 : -1, s: Math.random() * 15 - 5, v: 1.5 + Math.random() * 1.3, c: PAINT[fleet.length % 6] });
  const shadeOf = (hex, f) => 'rgb(' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * f)).join() + ')';
  function prism(c, x, y, z, l, w, h, col, ink) { // a box seen from the +x, -y side
    const p = (i, j, k) => P(x + i * l / 2, y + j * w / 2, z + k * h), face = (f, ...q) => { c.fillStyle = f; c.beginPath(); q.forEach((r, i) => c[i ? 'lineTo' : 'moveTo'](r[0], r[1])); c.closePath(); c.fill(); if (ink) c.stroke(); };
    face(shadeOf(col, .72), p(1, -1, 0), p(1, 1, 0), p(1, 1, 1), p(1, -1, 1)); face(shadeOf(col, .88), p(-1, -1, 0), p(1, -1, 0), p(1, -1, 1), p(-1, -1, 1)); face(col, p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1));
  }
  function drive(dt) {
    a.setTransform(D, 0, 0, D, 0, 0); a.clearRect(0, 0, W, H); a.strokeStyle = '#17131f'; a.lineWidth = Math.max(.7, W / 1300); a.lineJoin = 'round';
    for (const c of fleet) { const lo = c.along === 'y' ? -9.6 : -4.9; c.s += c.dir * c.v * dt; if (c.s > 9.6) c.s = lo; if (c.s < lo) c.s = 9.6; }
    fleet.map(c => c.along === 'y' ? [c.at + c.dir * .26, c.s, c] : [c.s, c.at - c.dir * .26, c]).sort((p, q) => (p[0] - p[1]) - (q[0] - q[1])).forEach(([x, y, c]) => { const l = c.along === 'x'; prism(a, x, y, .06, l ? .62 : .3, l ? .3 : .62, .16, c.c, 1); prism(a, x, y, .22, l ? .32 : .25, l ? .25 : .32, .13, '#2f5fd0', 1); });
    if (mask.complete && mask.naturalWidth) { a.globalCompositeOperation = 'destination-out'; a.drawImage(mask, 0, 0, W, H); a.globalCompositeOperation = 'source-over'; }
    // the drone circles over everything
    const t = time * .32, x = 1 + Math.cos(t) * 6.5, y = Math.sin(t * 1.3) * 5.5, z = 7.6 + Math.sin(time * 1.7) * .25; prism(a, x, y, z, .55, .55, .16, '#17131f'); prism(a, x, y, z + .16, .3, .3, .1, '#ff3f8e', 1);
    for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const q = P(x + i * .5, y + j * .5, z + .24); a.fillStyle = 'rgb(255 255 255 / .8)'; a.beginPath(); a.ellipse(q[0], q[1], W * .0125, W * .006 * (.7 + .3 * Math.abs(Math.sin(time * 30 + i))), 0, 0, 7); a.fill(); a.stroke(); }
  }
  const M = C.marks, LINKS = [['contact', 'experience'], ['contact', 'projects'], ['experience', 'about'], ['about', 'projects'], ['projects', 'workbench'], ['projects', 'writeups'], ['about', 'writeups'], ['workbench', 'skills'], ['workbench', 'certificates'], ['writeups', 'certificates'], ['certificates', 'skills']];
  function wires() {
    b.setTransform(D, 0, 0, D, 0, 0); b.clearRect(0, 0, W, H);
    LINKS.forEach(([m, n], i) => {
      const p = M[m], q = M[n], x1 = p[0] * W, y1 = p[1] * H, x2 = q[0] * W, y2 = q[1] * H, mx = (x1 + x2) / 2, my = Math.min(y1, y2) - H * .06; b.strokeStyle = 'rgb(255 63 142 / .9)'; b.lineWidth = 2; b.beginPath(); b.moveTo(x1, y1); b.quadraticCurveTo(mx, my, x2, y2); b.stroke();
      for (let k = 0; k < 3; k++) { const u = (time * .28 + i * .37 + k / 3) % 1, v = 1 - u; b.fillStyle = '#ffe11f'; b.fillRect(v * v * x1 + 2 * u * v * mx + u * u * x2 - 3, v * v * y1 + 2 * u * v * my + u * u * y2 - 3, 6, 6); }
    });
    for (const k in M) { const s = 7 + 2 * Math.sin(time * 3 + M[k][0] * 20); b.fillStyle = '#ffe11f'; b.strokeStyle = '#fff'; b.save(); b.translate(M[k][0] * W, M[k][1] * H); b.rotate(.785); b.fillRect(-s, -s, 2 * s, 2 * s); b.restore(); }
  }
  function size() { W = box.clientWidth; H = box.clientHeight; D = Math.min(devicePixelRatio || 1, 2); for (const c of [cars, net]) { c.width = W * D; c.height = H * D; } drive(0); wires(); }
  function frame(now) { raf = 0; const dt = Math.min(.05, (now - last) / 1000); last = now; time += dt; drive(dt); if (top.matches('.peek') || document.body.classList.contains('listen')) wires(); run(); }
  function run() { if (!raf && shown && !document.hidden && !still.matches) raf = requestAnimationFrame(frame); }
  new IntersectionObserver(([e]) => { shown = e.isIntersecting; last = performance.now(); run(); }).observe(top); document.addEventListener('visibilitychange', () => { last = performance.now(); run(); }); addEventListener('resize', size); mask.onload = size; size();
  // The lens follows the mouse and shows the network underneath
  top.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = top.getBoundingClientRect(); top.style.setProperty('--mx', e.clientX - r.left + 'px'); top.style.setProperty('--my', e.clientY - r.top + 'px'); top.classList.add('peek'); });
  top.addEventListener('pointerleave', () => top.classList.remove('peek'));
  const clock = document.getElementById('clock'), tick = () => { clock.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' }); }; tick(); setInterval(tick, 10000);
})();
