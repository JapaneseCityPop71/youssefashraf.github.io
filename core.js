const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* Title menu: up and down arrows move between entries */
const menu = $$('.menu a');
$('.menu').addEventListener('keydown', e => {
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  menu[(menu.indexOf(document.activeElement) + step + menu.length) % menu.length].focus();
});

/* Backpack: turns the project articles into tabs */
const items = $$('.item');
const slots = items.map((item, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'slot'; b.id = 'slot-' + i;
  b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', item.id);
  const name = document.createElement('span'); name.textContent = item.dataset.name; b.style.setProperty('--i', i); b.append(item.querySelector('.icon').cloneNode(true), name);
  item.setAttribute('role', 'tabpanel'); item.setAttribute('aria-labelledby', b.id);
  b.addEventListener('click', () => pick(i));
  return b;
});
function pick(n, focus) {
  slots.forEach((b, i) => { b.setAttribute('aria-selected', i === n); b.tabIndex = i === n ? 0 : -1; items[i].hidden = i !== n; });
  $('.pack').style.setProperty('--n', n); document.dispatchEvent(new CustomEvent('pick', { detail: { n, item: items[n] } }));
  if (focus) slots[n].focus();
}
$('#slots').setAttribute('role', 'tablist');
$('#slots').setAttribute('aria-label', 'Projects');
$('#slots').append(...slots);
$('#slots').addEventListener('keydown', e => {
  const n = slots.indexOf(document.activeElement);
  const cols = getComputedStyle($('#slots')).gridTemplateColumns.split(' ').length;
  const to = { ArrowRight: n + 1, ArrowLeft: n - 1, ArrowDown: n + cols, ArrowUp: n - cols, Home: 0, End: slots.length - 1 }[e.key];
  if (to === undefined || n < 0) return;
  e.preventDefault();
  pick((to + slots.length) % slots.length, true);
});
pick(0);

/* Workbench
   Plant from the report: G(s) = 942.69 / (s^4 + 67s^3 + 4489s^2), controller Kd s + Kp, unity feedback.
   Simulated with fourth-order Runge-Kutta. */
const GAIN = 942.69, A3 = 67, A2 = 4489, SPAN = 8, DT = 0.002, EVERY = 5;
function simulate(kp, kd) {
  const a0 = GAIN * kp, a1 = GAIN * kd;
  const f = x => [x[1], x[2], x[3], 1 - a0 * x[0] - a1 * x[1] - A2 * x[2] - A3 * x[3]];
  const add = (x, k, h) => x.map((v, i) => v + k[i] * h);
  let x = [0, 0, 0, 0], peak = 0, settled = 0;
  const y = [], N = Math.round(SPAN / DT);
  for (let n = 0; n <= N; n++) {
    const out = GAIN * (kp * x[0] + kd * x[1]);
    peak = Math.max(peak, out);
    if (Math.abs(out - 1) > .05) settled = n * DT;
    if (n % EVERY === 0) y.push(out);
    const k1 = f(x), k2 = f(add(x, k1, DT / 2)), k3 = f(add(x, k2, DT / 2)), k4 = f(add(x, k3, DT));
    x = x.map((v, i) => v + DT / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  }
  // Routh-Hurwitz conditions for the closed loop
  const stable = a1 > 0 && A3 * A2 > a1 && a1 * (A3 * A2 - a1) > A3 * A3 * a0;
  return { y, stable, overshoot: Math.max(0, (peak - 1) * 100), settle: settled >= SPAN - DT ? null : settled };
}

const kp = $('#kp'), kd = $('#kd'), plot = $('#plot'), beam = $('#beam');
let run = simulate(+kp.value, +kd.value);

/* The rig, drawn in a 640 x 384 box. The beam turns about PIVOT; 200 units along it are one metre in the model. */
const PX = 320, PY = 214, ZERO = 120, UNIT = 200, R = 20, LOW = -.1, HIGH = 2.1, SEAT = -30;
const SERVO = { x: 466, y: 320, horn: 48, arm: 194 };
const pins = (x, y, n) => Array.from({ length: n }, (_, i) => `M${x + i * 8} ${y}h4`).join('');
beam.innerHTML = `
  <path d="M30 371h580" stroke="var(--line)" stroke-width="3"/>
  <path d="M320 214 298 370h44z" fill="var(--panel-2)" stroke="var(--line)" stroke-width="2"/>
  <path class="wire" id="wireIn"/><path class="wire" d="M238 344C290 344 300 356 350 356S400 346 434 346"/>
  <g class="board"><rect x="96" y="290" width="142" height="80" rx="5" fill="var(--board)"/>
    <rect x="86" y="302" width="30" height="24" fill="var(--metal)"/><rect x="90" y="340" width="26" height="20" fill="var(--line)"/>
    <path d="${pins(132, 298, 12)}${pins(148, 362, 10)}" stroke="var(--ground)" stroke-width="8"/>
    <rect x="152" y="330" width="66" height="16" rx="1" fill="var(--ground)"/><path d="M156 327h60M156 349h60" stroke="var(--metal)" stroke-width="3" stroke-dasharray="3 4"/>
    <circle cx="136" cy="322" r="5" fill="var(--ground)"/><circle id="led" cx="136" cy="322" r="4" fill="var(--amber)"/></g>
  <g class="servo"><path d="M424 336h84v8h-84z" fill="var(--servo)"/><rect x="434" y="306" width="64" height="64" rx="4" fill="var(--servo)"/><circle cx="466" cy="320" r="13" fill="var(--panel-2)"/></g>
  <path id="rod" stroke="var(--metal)" stroke-width="4" stroke-linecap="round"/><path id="horn" stroke="var(--bone)" stroke-width="10" stroke-linecap="round"/>
  <circle cx="466" cy="320" r="4" fill="var(--ground)"/>
  <g id="tilt"><rect x="-260" y="-10" width="520" height="10" fill="var(--lichen)"/><path d="M260-36v26" stroke="var(--lichen)" stroke-width="5"/>
    <circle r="6" fill="var(--bone)"/><circle cx="194" cy="-3" r="4" fill="var(--ground)"/><path d="m0-66-9-14h18z" fill="var(--good)"/>
    <path id="ping" fill="none" stroke="var(--good)" stroke-width="3" stroke-linecap="round"/>
    <rect x="-280" y="-64" width="6" height="56" fill="var(--board)"/><rect x="-274" y="-60" width="18" height="22" rx="2" fill="var(--metal)"/><rect x="-274" y="-34" width="18" height="22" rx="2" fill="var(--metal)"/>
    <path d="M-257-58v18M-257-32v18" stroke="var(--ground)" stroke-width="3" stroke-dasharray="2 2"/></g>
  <path id="shade" stroke="var(--ground)" stroke-width="5" stroke-linecap="round"/>
  <g id="ball" role="slider" tabindex="0" aria-label="Ball position, target 1. Left and right roll it, up lifts it, down lowers it, Enter lets go." aria-valuemin="-0.1" aria-valuemax="2.1"><circle class="reach" r="56"/><circle class="halo" r="28"/><circle class="body" r="20"/><path class="spin" d="M-12 0h24"/></g>`;
const ball = $('#ball'), tilt = $('#tilt'), spin = $('.spin');

/* Live state. s: metres along the beam, v: its speed, th and w: servo angle and rate from the same G(s),
   split as 0.21/s^2 for the ball and 4489/(s^2 + 67s + 4489) for the servo.
   In the air the ball has its own position and speed in drawing units, falling at 9.81 m/s^2. */
const b = { s: 1, v: 0, th: 0, w: 0, trust: 1, air: false, x: 0, y: 0, vx: 0, vy: 0, turn: 0 };
const clampS = v => Math.max(LOW, Math.min(HIGH, v));
const lean = () => 10 * Math.tanh(b.th * .03) * Math.PI / 180;
const toBeam = (x, y, a) => [(x - PX) * Math.cos(a) + (y - PY) * Math.sin(a), (y - PY) * Math.cos(a) - (x - PX) * Math.sin(a)];
const toRoom = (l, h, a) => [PX + l * Math.cos(a) - h * Math.sin(a), PY + l * Math.sin(a) + h * Math.cos(a)];
const G = 9.81 * UNIT, BOUNCE = .55, STEP = .001;
let held = null, echo = true, clock = 9, trace = '', pen = false;

function advance() {
  let a = lean();
  if (b.air && !held) {
    b.vy += G * STEP; b.x += b.vx * STEP; b.y += b.vy * STEP; b.turn += b.vx * STEP / R;
    if (b.x < 100 || b.x > 540) { b.x = Math.max(100, Math.min(540, b.x)); b.vx *= -.4; }
    const [l, h] = toBeam(b.x, b.y, a);
    if (h > SEAT) {
      let along = b.vx * Math.cos(a) + b.vy * Math.sin(a), into = b.vy * Math.cos(a) - b.vx * Math.sin(a);
      along *= .9; into *= -BOUNCE;
      if (into > -70) { b.air = false; b.s = clampS((l + PX - ZERO) / UNIT); b.v = along / UNIT; }
      else { [b.x, b.y] = toRoom(l, SEAT, a); b.vx = along * Math.cos(a) - into * Math.sin(a); b.vy = along * Math.sin(a) + into * Math.cos(a); }
    }
  }
  // the ultrasonic sensor only sees the ball near the beam
  let s = b.s, v = b.v; echo = true;
  if (b.air) { const [l, h] = toBeam(b.x, b.y, a); s = (l + PX - ZERO) / UNIT; v = b.vx / UNIT; echo = h > SEAT - 36; }
  b.trust = echo ? Math.min(1, b.trust + STEP / .35) : 0; // ease back in once the echo returns, so the beam never snaps
  const u = b.trust * (+kp.value * (1 - s) - +kd.value * v);
  b.w += (4489 * (u - b.th) - 67 * b.w) * STEP; b.th += b.w * STEP;
  if (!b.air && !held) {
    b.v += .21 * b.th * STEP; b.s += b.v * STEP; b.turn += b.v * STEP * UNIT / R;
    if (b.s < LOW || b.s > HIGH) { b.s = clampS(b.s); b.v *= -.35; }
  }
}

/* Where the hand is pulling the ball. A small dead zone keeps it on the beam while it slides sideways. */
function carry(dt) {
  const a = lean(), [l0, h0] = toBeam(held.x, held.y, a);
  const l = Math.max(LOW * UNIT + ZERO - PX, Math.min(HIGH * UNIT + ZERO - PX, l0)), up = Math.max(0, SEAT - h0 - 16);
  const [ox, oy] = [b.x, b.y];
  [b.x, b.y] = toRoom(l, SEAT - up, a); b.y = Math.max(24, b.y);
  b.air = up > 0; b.s = (l + PX - ZERO) / UNIT;
  const k = 1 - Math.exp(-dt / .06);
  const lim = (n, m) => Math.max(-m, Math.min(m, n));
  b.vx += (lim((b.x - ox) / dt, 700) - b.vx) * k; b.vy += (lim((b.y - oy) / dt, 700) - b.vy) * k;
  b.v = lim(b.vx / UNIT, 2.5); b.turn += (b.x - ox) / R;
}

let T = null;
function drawPlot() {
  const W = plot.clientWidth, H = 270, L = 48, B = 40, top = 14, r = 18;
  plot.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const X = t => L + Math.min(t, SPAN) / SPAN * (W - L - r), Y = v => top + (2.4 - Math.max(-.3, Math.min(2.4, v))) / 2.7 * (H - top - B);
  T = { X, Y };
  const path = run.y.map((v, i) => `${i ? 'L' : 'M'}${X(i * DT * EVERY).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  let s = `<rect x="${L}" y="${Y(1.05)}" width="${W - L - r}" height="${Y(.95) - Y(1.05)}" fill="var(--good)" opacity=".22"/>`;
  for (const v of [0, 1, 2]) s += `<path d="M${L} ${Y(v)}H${W - r}" stroke="var(--line)"/><text x="${L - 10}" y="${Y(v) + 5}" text-anchor="end">${v}</text>`;
  s += `<path d="M${L} ${Y(1.2)}H${W - r}" stroke="var(--rust)" stroke-dasharray="5 5"/><text x="${W - r}" y="${Y(1.2) - 8}" text-anchor="end">20% overshoot limit</text>`;
  for (const t of [0, 2, 4, 6, 8]) s += `<text x="${X(t)}" y="${H - 14}" text-anchor="middle">${t} s</text>`;
  s += `<path d="${path}" fill="none" stroke="var(--lichen)" stroke-width="2" stroke-dasharray="2 4"/><path id="live" fill="none" stroke="var(--amber)" stroke-width="3" stroke-linejoin="round"/><circle id="dot" r="6" fill="var(--bone)"/>`;
  plot.innerHTML = s; trace = ''; pen = false;
}

const said = {};
const say = (id, text) => { if (said[id] !== text) $(id).textContent = said[id] = text; };
let spoke = 0;
function draw(now) {
  const a = lean(), deg = a * 180 / Math.PI;
  if (!b.air) [b.x, b.y] = toRoom(b.s * UNIT + ZERO - PX, SEAT, a);
  const [l, h] = toBeam(b.x, b.y, a), s = (l + PX - ZERO) / UNIT;
  tilt.setAttribute('transform', `translate(${PX} ${PY}) rotate(${deg.toFixed(3)})`);
  ball.setAttribute('transform', `translate(${b.x.toFixed(2)} ${b.y.toFixed(2)})`);
  spin.setAttribute('transform', `rotate(${(b.turn * 180 / Math.PI).toFixed(1)})`);
  const half = Math.max(4, 15 - (SEAT - h) * .07), [p, q] = [toRoom(l - half, -8, a), toRoom(l + half, -8, a)];
  $('#shade').setAttribute('d', `M${p.join(' ')}L${q.join(' ')}`);
  // servo horn and push rod: the horn tip sits where the horn's circle meets the rod's
  const [ex, ey] = toRoom(SERVO.arm, -3, a), dx = ex - SERVO.x, dy = ey - SERVO.y, d = Math.hypot(dx, dy), rod = SERVO.y - PY + 3;
  const m = (SERVO.horn ** 2 - rod ** 2 + d * d) / (2 * d), n = Math.sqrt(Math.max(0, SERVO.horn ** 2 - m * m));
  const tx = SERVO.x + (m * dx - n * dy) / d, ty = SERVO.y + (m * dy + n * dx) / d;
  $('#horn').setAttribute('d', `M${SERVO.x} ${SERVO.y}L${tx} ${ty}`); $('#rod').setAttribute('d', `M${tx} ${ty}L${ex} ${ey}`);
  const [cx, cy] = toRoom(-277, -8, a);
  $('#wireIn').setAttribute('d', `M${cx} ${cy}C${cx - 14} ${cy + 70} 60 270 132 294`);
  // sound pulse: out to the ball and back, or out along the empty beam
  const reach = echo ? Math.max(12, l + 256 - R) : 500, go = awake ? (now / 1000 * 620) % (reach * (echo ? 2 : 1)) : reach * .55;
  const back = go > reach, far = back ? 2 * reach - go : go, hgt = 7 + far * .025, bow = back ? -6 : 6;
  $('#ping').setAttribute('d', [0, 11, 22].filter(o => far - o > 4).map(o => `M${-254 + far - o} ${SEAT - 6 - hgt}q${bow} ${hgt} 0 ${2 * hgt}`).join(''));
  $('#ping').setAttribute('opacity', echo ? .9 : Math.max(0, .8 - far / 600));
  $('#led').setAttribute('opacity', echo ? 1 : .15);
  if (T) {
    if (clock <= SPAN && !held) { if (echo) { trace += `${pen ? 'L' : 'M'}${T.X(clock).toFixed(1)} ${T.Y(s).toFixed(1)}`; pen = true; } else pen = false; $('#live').setAttribute('d', trace); }
    $('#dot').setAttribute('transform', `translate(${T.X(held ? 0 : clock)} ${T.Y(s)})`); $('#dot').setAttribute('opacity', echo ? 1 : .35);
  }
  if (now - spoke > 120 || !awake) {
    spoke = now;
    say('#rSense', echo ? Math.round((s + .32) * 100 - 10) + ' cm' : 'No echo');
    say('#rBrain', !echo ? 'Keep level' : Math.abs(deg) < .25 ? 'Balanced' : deg > 0 ? 'Tilt right' : 'Tilt left');
    say('#rServo', Math.round(90 + Math.atan2(ty - SERVO.y, tx - SERVO.x) * 180 / Math.PI) + '°');
    ball.setAttribute('aria-valuenow', clampS(s).toFixed(2)); ball.setAttribute('aria-valuetext', s.toFixed(2) + (echo ? '' : ', lifted off the beam'));
  }
}

/* Runs only while something is moving and the bench is on screen */
let awake = false, seen = false, last = 0, owed = 0;
function frame(now) {
  if (!awake) return;
  const dt = Math.min(.034, Math.max(.001, (now - last) / 1000)); last = now;
  if (held) carry(dt);
  for (owed += dt; owed >= STEP; owed -= STEP) advance();
  if (!held) clock += dt;
  const still = !held && !b.air && clock > SPAN && Math.abs(b.v) < .002 && Math.abs(b.s - 1) < .004 && Math.abs(b.th) < .15;
  if (still || !seen) awake = false;
  draw(now);
  if (awake) requestAnimationFrame(frame);
}
function wake() { if (!awake && seen) { awake = true; last = performance.now(); requestAnimationFrame(frame); } }
const begin = () => { clock = 0; trace = ''; pen = false; };
function drop() { // let the ball fall from above the zero mark
  held = null; ball.classList.remove('held');
  Object.assign(b, { air: true, x: ZERO, y: 70, vx: 0, vy: 0, trust: 0 }); begin(); wake();
}

/* Catch the ball at any moment, move it, lift it, throw it */
const point = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(beam.getScreenCTM().inverse());
const grab = o => { held = o; begin(); $('#live').setAttribute('d', ''); ball.classList.add('held'); wake(); };
const letGo = () => { held = null; ball.classList.remove('held'); begin(); wake(); };
// Without this a phone takes the touch as a page scroll
ball.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
ball.addEventListener('pointerdown', e => {
  if (e.button || held?.id !== undefined) return;
  e.preventDefault(); ball.focus({ preventScroll: true }); clearTimeout(rest);
  const p = point(e); grab({ id: e.pointerId, x: b.x, y: b.y, dx: b.x - p.x, dy: b.y - p.y });
});
addEventListener('pointermove', e => { if (held?.id === e.pointerId) { const p = point(e); held.x = p.x + held.dx; held.y = p.y + held.dy; } });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (held?.id === e.pointerId) letGo(); });
let rest = 0;
ball.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && held) { e.preventDefault(); clearTimeout(rest); return letGo(); }
  const by = { ArrowRight: [20, 0], ArrowLeft: [-20, 0], ArrowUp: [0, -30], ArrowDown: [0, 30] }[e.key];
  if (!by || held?.id !== undefined) return;
  e.preventDefault();
  if (!held) grab({ x: b.x, y: b.y });
  held.x = Math.max(100, Math.min(540, held.x + by[0])); held.y = Math.max(24, Math.min(PY + SEAT, held.y + by[1]));
  clearTimeout(rest); rest = setTimeout(letGo, 900);
});

function mark(id, ok, text) { const el = $(id); el.className = ok ? 'pass' : 'miss'; el.querySelector('dd').textContent = text; }
function tune() {
  const p = +kp.value, d = +kd.value;
  $('#kpOut').textContent = p.toFixed(2); $('#kdOut').textContent = d.toFixed(2);
  run = simulate(p, d);
  const okO = run.stable && run.overshoot <= 20, okS = run.stable && run.settle !== null && run.settle <= 2.5;
  mark('#rOver', okO, run.overshoot.toFixed(1) + '%');
  mark('#rSettle', okS, run.settle === null ? 'Over 8 s' : run.settle.toFixed(2) + ' s');
  const v = !run.stable ? 'Unstable. The ball never comes to rest. Add derivative gain.'
    : okO && okS ? 'Both targets met. The ball settles and stays put.'
    : !okO ? 'Stable, but it overshoots too far. Try more Kd or less Kp.'
    : 'Stable, but too slow to settle. Try more Kp or more Kd.';
  if ($('#verdict').textContent !== v) $('#verdict').textContent = v;
  $$('.presets [data-kp]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.kp === p && +b.dataset.kd === d));
  drawPlot(); draw(performance.now());
}
// A gain change acts on the ball straight away; if it is already at rest, drop it again to show the difference
const retune = () => { const idle = !awake; tune(); if (!held) idle ? drop() : begin(); };
for (const s of [kp, kd]) {
  s.addEventListener('input', retune);
  s.addEventListener('keydown', e => {
    const dir = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (dir) { e.preventDefault(); s.value = +s.value + dir * .5; retune(); }
  });
}
$$('.presets [data-kp]').forEach(b => b.addEventListener('click', () => { kp.value = b.dataset.kp; kd.value = b.dataset.kd; tune(); drop(); }));
$('#replay').addEventListener('click', drop);
tune();
// The first drop plays by itself, unless the visitor asked for less motion. Anything they start always plays.
let first = !calm.matches;
new IntersectionObserver(([e]) => {
  seen = e.isIntersecting;
  if (e.intersectionRatio >= .4 && first) { first = false; drop(); } else if (seen && clock < 9) wake();
}, { threshold: [0, .4] }).observe($('.bench-view'));
let plotWidth = plot.clientWidth;
addEventListener('resize', () => { if (plot.clientWidth !== plotWidth) { plotWidth = plot.clientWidth; drawPlot(); draw(performance.now()); } });

/* Marks the current section in the bar */
const links = $$('.bar nav a'), targets = links.map(a => $(a.hash));
function progress() {
  const max = document.documentElement.scrollHeight - innerHeight;
  document.body.classList.toggle('past-title', scrollY > innerHeight * .45);
  let now = -1;
  targets.forEach((t, i) => { if (t.getBoundingClientRect().top < innerHeight * .4) now = i; });
  if (scrollY >= max - 4) now = targets.length - 1;
  links.forEach((a, i) => i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
}
addEventListener('scroll', progress, { passive: true });
addEventListener('resize', progress);
progress();

/* Certificate viewer */
const dlg = $('#certDialog');
$$('.cert-photo').forEach(b => b.addEventListener('click', () => {
  const from = b.querySelector('img'), to = dlg.querySelector('img');
  to.src = from.src; to.alt = from.alt; dlg.showModal();
}));
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

/* Buttons light up from where the pointer is, and flash where they are pressed */
const pads = '.btn, .slot, .presets button';
document.addEventListener('pointermove', e => {
  const b = e.target.closest?.(pads); if (!b) return;
  const r = b.getBoundingClientRect();
  b.style.setProperty('--x', e.clientX - r.left + 'px'); b.style.setProperty('--y', e.clientY - r.top + 'px');
}, { passive: true });
document.addEventListener('click', e => {
  const b = e.target.closest?.(pads); if (!b || calm.matches) return;
  const r = b.getBoundingClientRect(), s = document.createElement('i');
  s.className = 'flash';
  s.style.left = (e.detail ? e.clientX - r.left : r.width / 2) + 'px'; s.style.top = (e.detail ? e.clientY - r.top : r.height / 2) + 'px';
  s.addEventListener('animationend', () => s.remove()); b.append(s);
});

$$('[data-copy]').forEach(b => {
  const label = b.textContent;
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.firstChild.data = 'Copied'; }
    catch { b.firstChild.data = 'Copy blocked'; }
    setTimeout(() => { b.firstChild.data = label; }, 2200);
  });
});
