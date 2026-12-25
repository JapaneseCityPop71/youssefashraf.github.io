// A small network puzzle: turn the pieces until the signal gets from the left edge to the inbox on the right.
(() => {
  const X = 5, Y = 4, grid = document.getElementById('wires'), say = document.getElementById('wireSay'), DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]]; let cells = [], done = false;
  const END = 'M50 50V';
  function deal() {
    done = false; const way = new Map(), key = (x, y) => y * X + x; let x = 0, y = 1; const seen = new Set([key(x, y)]), path = [[x, y]];
    // wander from the left edge to the right one without crossing yourself
    (function walk() { if (path.length > 7 && path.at(-1)[0] === X - 1 && path.at(-1)[1] === 2) return true; if (path.length > 15) return false; const [px, py] = path.at(-1); for (const d of [0, 1, 2, 3].sort(() => Math.random() - .5)) { const nx = px + DIR[d][0], ny = py + DIR[d][1], k = key(nx, ny); if (nx < 0 || ny < 0 || nx >= X || ny >= Y || seen.has(k)) continue; seen.add(k); path.push([nx, ny]); if (walk()) return true; path.pop(); seen.delete(k); } return false; })();
    path.forEach(([px, py], i) => { const o = []; const link = q => q && o.push(DIR.findIndex(d => d[0] === q[0] - px && d[1] === q[1] - py)); link(path[i - 1]); link(path[i + 1]); if (!i) o.push(3); if (i === path.length - 1) o.push(1); way.set(key(px, py), o); });
    cells = Array.from({ length: X * Y }, (_, k) => { const o = way.get(k) || [[0, 2], [0, 1], [0, 1, 2]][Math.random() * 3 | 0]; return { o, turn: 1 + (Math.random() * 3 | 0) }; });
    grid.replaceChildren(...cells.map((c, k) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><g>${c.o.map(d => `<path d="M50 50L${50 + DIR[d][0] * 50} ${50 + DIR[d][1] * 50}"/>`).join('')}<circle cx="50" cy="50" r="13"/></g></svg>`; b.addEventListener('click', () => { if (done) return; c.turn++; flow(); }); c.b = b; return b; }));
    if (flow(true)) return deal(); say.textContent = 'Turn the wires until the signal from Cairo reaches my inbox.';
  }
  const open = c => c.o.map(d => (d + c.turn) % 4);
  function flow(quiet) {
    const lit = new Set(), go = [[0, 1, 3]]; let home = false;
    while (go.length) { const [x, y, from] = go.pop(), k = y * X + x, c = cells[k]; if (!c || x < 0 || x >= X || y < 0 || y >= Y || !open(c).includes(from) || lit.has(k)) continue; lit.add(k); for (const d of open(c)) { if (x === X - 1 && y === 2 && d === 1) home = true; go.push([x + DIR[d][0], y + DIR[d][1], (d + 2) % 4]); } }
    cells.forEach((c, k) => { c.b.querySelector('g').style.rotate = c.turn * 90 + 'deg'; c.b.classList.toggle('lit', lit.has(k)); c.b.setAttribute('aria-label', `Row ${(k / X | 0) + 1}, column ${k % X + 1}, open to ${open(c).map(d => ['up', 'right', 'down', 'left'][d]).join(' and ')}${lit.has(k) ? ', connected' : ''}`); });
    grid.classList.toggle('home', home); if (home && !quiet) { done = true; say.textContent = "You're connected. Now say hello: youssefashraf1092234@gmail.com"; window.menuSound?.win(); } return home;
  }
  document.getElementById('wireNew').addEventListener('click', deal); deal();
})();
