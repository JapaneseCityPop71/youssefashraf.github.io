// Workbench: C0nduct0r's Explore Chain, the same request run by one worker and by a planner with a team.
(() => {
  // From bench/results-2026-12-24.json in the C0nduct0r repository: [seconds, calls, tokens, plan usage in dollars],
  // and for the team also [seconds of planning, workers].
  const RUNS = [
    ['List the TODO comments', [24, 10, 46047, .0025154], [41, 4, 11125, .01723458, 25, 1]],
    ['Explain an invoice total', [29, 8, 30100, .00139582], [77, 10, 44290, .0357, 30, 1]],
    ['Fix a failing test', [27, 9, 30323, .00121388], [304, 21, 96312, .0964, 17, 4]],
    ['Rename a function', [20, 7, 24555, .00105681], [49, 7, 29060, .014, 17, 1]],
    ['Write 6 reference pages', [119, 14, 159436, .0072], [226, 33, 154043, .1331, 18, 7]],
    ['Write tests for 6 modules', [148, 11, 148604, .0083], [367, 47, 278266, .1424, 18, 8]],
    ['Add validation to 5 modules', [137, 20, 205276, .0095], [200, 41, 117989, .1122, 60, 5]],
    ['Add a CSV export', [43, 11, 65957, .0027], [322, 35, 151359, .1515, 17, 6]],
  ];
  const PLAY = 9, AT_ONCE = 4; // seconds of playback for any task; C0nduct0r's default limit of parallel workers
  const box = document.getElementById('chain'), $ = s => box.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const lanes = [...box.querySelectorAll('.lane')], verdict = $('#chainSay');
  let pick = 4, t = 0, going = false, seen = false, last = 0, raf = 0;

  // Cards with the time each one starts and ends. The results hold the total, the planning time and the number of workers;
  // how the workers and the review share the remaining time is illustrative.
  function cardsOf(run, team) {
    const [s, , , , plan, n] = run;
    if (!team) return [{ name: 'Request', col: 0, from: 0, to: 0 }, { name: 'Worker', col: 2, from: 0, to: s, say: 'planned' }, { name: 'Answer', col: 4, from: s, to: s, say: 'answered' }];
    const review = n > 1 ? (s - plan) * .15 : 0, slot = (s - plan - review) / Math.ceil(n / AT_ONCE);
    const workers = Array.from({ length: n }, (_, i) => {
      const from = plan + Math.floor(i / AT_ONCE) * slot, longest = i % AT_ONCE === AT_ONCE - 1 || i === n - 1;
      return { name: n > 1 ? `Worker ${i + 1}` : 'Worker', col: 2, from, to: from + slot * (longest ? 1 : .6 + .1 * (i % AT_ONCE)) };
    });
    return [{ name: 'Request', col: 0, from: 0, to: 0 }, { name: 'Plan', col: 1, from: 0, to: plan }, ...workers,
      ...(review ? [{ name: 'Review', col: 3, from: s - review, to: s }] : []), { name: 'Answer', col: 4, from: s, to: s }];
  }

  function draw(lane, run, team) {
    const svg = lane.querySelector('svg'), W = svg.clientWidth, H = 54, wide = W >= 680, cards = cardsOf(run, team);
    const cols = [0, 1, 2, 3, 4].map(c => cards.filter(k => k.col === c)).filter(c => c.length);
    let high;
    if (wide) { // left to right, as in the app
      const w = 138, step = (W - w - 4) / 4, tall = Math.max(...cols.map(c => c.length));
      high = tall * (H + 12) - 12;
      for (const c of cols) c.forEach((k, i) => Object.assign(k, { w, x: 2 + k.col * step, y: (high - c.length * (H + 12) + 12) / 2 + i * (H + 12) }));
    } else { // top to bottom, workers in pairs
      let y = 0;
      for (const c of cols) { const w = c.length > 1 ? (W - 16) / 2 : Math.min(200, W - 4); c.forEach((k, i) => Object.assign(k, { w, x: c.length > 1 ? 2 + (i % 2) * (w + 12) : (W - w) / 2, y: y + (i >> 1) * (H + 12) })); y += Math.ceil(c.length / 2) * (H + 12) + 18; }
      high = y - 30;
    }
    svg.setAttribute('viewBox', `0 -2 ${W} ${high + 4}`); svg.style.height = high + 4 + 'px';
    let links = '';
    cols.slice(1).forEach((c, i) => c.forEach(b => cols[i].forEach(a => {
      const [x1, y1, x2, y2] = wide ? [a.x + a.w, a.y + H / 2, b.x, b.y + H / 2] : [a.x + a.w / 2, a.y + H, b.x + b.w / 2, b.y];
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      links += `<path class="link" data-card="${cards.indexOf(b)}" d="M${x1} ${y1}C${wide ? `${mx} ${y1} ${mx} ${y2}` : `${x1} ${my} ${x2} ${my}`} ${x2} ${y2}"/>`;
    })));
    svg.innerHTML = links + cards.map(k => `<g class="card" transform="translate(${k.x} ${k.y})"><rect class="face" width="${k.w}" height="${H}"/><rect class="bar-in" y="${H - 6}" height="6" width="0"/><text class="name" x="11" y="21">${k.name}</text><text class="state" x="11" y="39"></text></g>`).join('');
    const nodes = [...svg.querySelectorAll('.card')], paths = [...svg.querySelectorAll('.link')];
    cards.forEach((k, i) => { k.node = nodes[i]; k.links = paths.filter(p => +p.dataset.card === i); });
    lane.cards = cards; lane.run = run;
  }

  function show() {
    for (const { cards, run, clock } of lanes) {
      for (const k of cards) {
        const state = t >= k.to && t >= k.from ? 'Finished' : t >= k.from ? 'Running' : 'Waiting';
        if (k.state !== state) {
          k.state = state; k.node.setAttribute('class', 'card ' + state.toLowerCase()); k.node.querySelector('.state').textContent = state;
          k.links.forEach(p => p.setAttribute('class', 'link ' + state.toLowerCase()));
        }
        k.node.querySelector('.bar-in').setAttribute('width', state === 'Running' ? k.w * (t - k.from) / (k.to - k.from) : 0);
      }
      clock.textContent = Math.round(Math.min(t, run[0])) + ' s';
    }
  }
  const times = n => n >= 10 ? Math.round(n) : n.toFixed(1);
  function finish() {
    const [, one, team] = RUNS[pick]; going = false; t = team[0]; show();
    verdict.textContent = `Both got it fully right. The team took ${times(team[0] / one[0])} times as long and used ${times(team[3] / one[3])} times as much of the plan.`;
  }
  function frame(now) {
    raf = 0; if (!going || !seen) return;
    const end = RUNS[pick][2][0]; t += Math.min(.05, (now - last) / 1000) * end / PLAY; last = now;
    if (t >= end) return finish();
    show(); raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (going && seen && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function start() { t = 0; going = true; verdict.textContent = 'Both are running.'; show(); wake(); }

  function layout() { const [, ...runs] = RUNS[pick]; lanes.forEach((lane, i) => draw(lane, runs[i], i === 1)); show(); }
  function choose(n) {
    pick = n; tabs.forEach((b, i) => b.setAttribute('aria-pressed', i === n));
    const [name, ...runs] = RUNS[n];
    lanes.forEach((lane, i) => {
      const [s, calls, tokens, usd, , workers] = runs[i];
      lane.querySelector('.lane-facts').textContent = `${workers > 1 ? workers + ' workers, ' : ''}${calls} calls, ${tokens.toLocaleString('en-US')} tokens, $${usd.toFixed(4)} of plan usage`;
      lane.querySelector('svg').setAttribute('aria-label', `${name}: ${i ? `request, plan, ${workers} worker${workers > 1 ? 's, review' : ''}, answer` : 'request, one worker, answer'}. ${s} seconds.`);
    });
    layout();
  }
  lanes.forEach(l => { l.clock = l.querySelector('.lane-clock'); });
  const tabs = RUNS.map(([name], i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.addEventListener('click', () => { choose(i); start(); }); return b; });
  $('#chainTasks').append(...tabs);
  $('#chainRun').addEventListener('click', start);
  choose(pick); finish();

  // The first run plays by itself, unless the visitor asked for less motion. Anything they start always plays.
  let first = !calm.matches;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && first) { first = false; start(); } else wake(); }, { threshold: .15 }).observe($('.lanes'));
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; layout(); } });
})();
