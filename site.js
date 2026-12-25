// Every page: the GIF transition, hack view, and the write-up cards.
(() => {
  const here = document.currentScript.src, root = document.documentElement, body = document.body;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.add('js');

  /* ---------- transition ---------- */
  const GIF = new URL('assets/transition.gif', here).href, LENGTH = 640; // 16 frames of 40 ms
  const cut = document.createElement('div'); cut.id = 'cut'; cut.setAttribute('aria-hidden', 'true'); body.append(cut);
  let film = null, busy = false;
  // Waits for the page itself, so the GIF never slows down the first view
  const load = () => { if (!still.matches) fetch(GIF).then(r => r.ok ? r.blob() : null).then(b => { film = b; }).catch(() => {}); };
  document.readyState === 'complete' ? load() : addEventListener('load', load);

  // Runs `midway` behind the GIF and `after` once it has played. Without the GIF, both run at once.
  async function play(midway, after = () => {}) {
    if (busy) return;
    if (!film || still.matches) { midway(); after(); return; }
    busy = true;
    const url = URL.createObjectURL(film), img = new Image(); // a new address makes the GIF start from its first frame
    img.alt = ''; img.src = url;
    try { await img.decode(); } catch { busy = false; URL.revokeObjectURL(url); midway(); after(); return; }
    cut.replaceChildren(img); cut.className = 'on';
    window.menuSound?.crack();
    setTimeout(midway, LENGTH / 2);
    setTimeout(() => { after(); setTimeout(clear, 60); }, LENGTH);
    const clear = () => { if (leaving) return; cut.className = ''; cut.replaceChildren(); URL.revokeObjectURL(url); busy = false; };
  }
  let leaving = false;
  // Coming back with the browser's Back button can restore the page as it was left, mid-transition
  addEventListener('pageshow', e => { if (e.persisted) { leaving = busy = false; cut.className = ''; cut.replaceChildren(); document.querySelector('.dive')?.classList.remove('dive'); } });

  function jump(hash) {
    root.style.scrollBehavior = 'auto';
    if (location.hash !== hash) location.hash = hash;
    document.getElementById(hash.slice(1))?.scrollIntoView();
    requestAnimationFrame(() => { root.style.scrollBehavior = ''; });
  }

  document.addEventListener('click', e => {
    const l = e.target.closest?.('a[href]');
    if (!l || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || l.target || l.protocol !== location.protocol || l.host !== location.host) return;
    const same = l.pathname === location.pathname;
    if (same && (!l.hash || !l.closest('.menu, .bar, .btn'))) return;
    if (!same && (!film || still.matches)) return; // the browser follows the link itself
    e.preventDefault(); if (busy) return;
    if (!same) return play(() => {}, () => { leaving = true; location.href = l.href; });
    const top = document.querySelector('.title-screen');
    if (l.closest('.menu') && film && !still.matches) { // lean in towards the chosen building
      const s = getComputedStyle(l);
      document.querySelectorAll('.city').forEach(c => { c.style.transformOrigin = `${s.getPropertyValue('--x') * 100}% ${s.getPropertyValue('--y') * 100}%`; });
      top.classList.add('dive');
    }
    play(() => { jump(l.hash); top?.classList.remove('dive'); });
  });

  /* ---------- hack view, remembered between pages ---------- */
  const eye = document.getElementById('listen');
  const show = on => { body.classList.toggle('listen', on); eye.setAttribute('aria-pressed', on); };
  try { show(localStorage.getItem('hack') === 'on'); } catch {}
  eye.addEventListener('click', () => {
    const on = !body.classList.contains('listen'); show(on);
    try { localStorage.setItem('hack', on ? 'on' : 'off'); } catch {}
  });

  /* ---------- write-up cards, from posts.json ---------- */
  const list = document.getElementById('list');
  if (!list) return;
  const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
  const note = text => list.replaceChildren(el('li', 'note', text));
  const when = p => Date.parse('1 ' + p.date) || 0;
  fetch(new URL('posts.json', here)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(posts => {
    if (!posts.length) return note('No write-ups yet.');
    posts.sort((a, b) => when(b) - when(a));
    if (list.dataset.limit) posts = posts.slice(0, +list.dataset.limit);
    list.replaceChildren(...posts.map(p => {
      const side = p.side === 'defensive' ? 'defensive' : 'offensive';
      const a = el('a', 'post ' + side), head = el('span', 'post-top');
      a.href = p.url;
      if (p.image) { const img = el('img'); img.src = p.image; img.alt = ''; img.width = img.height = 76; head.append(img); }
      const name = el('span', 'post-name', p.title.replace(/^HTB:\s*/, ''), el('span', 'sr', ` (${side})`));
      head.append(el('span', '', name, el('span', 'post-when', [p.platform, p.date].filter(Boolean).join(', '))));
      const go = el('span', 'post-go', 'Read write-up'); go.setAttribute('aria-hidden', 'true'); // the card itself is the link
      a.append(head, el('span', 'post-text', p.summary), go);
      return el('li', '', a);
    }));
    if (list.dataset.limit && location.hash) jump(location.hash); // the cards push down the section the address points to
  }).catch(() => note("The write-ups didn't load. Refresh the page to try again."));
})();
