// Little device blips, made with the Web Audio API. No sound files.
(() => {
  const btn = document.getElementById('sound');
  let on = true; try { on = localStorage.getItem('sound') !== 'off'; } catch {}
  let ctx, out, hiss;
  function rig(ac) {
    const n = ac.sampleRate, noise = ac.createBuffer(1, n * 1.3, n), a = noise.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    const room = ac.createBuffer(2, n * .55, n);
    for (let ch = 0; ch < 2; ch++) { const d = room.getChannelData(ch); let low = 0; for (let i = 0; i < d.length; i++) { low += (Math.random() * 2 - 1 - low) * .22; d[i] = low * (1 - i / d.length) ** 3.2; } }
    const master = ac.createGain(), verb = ac.createConvolver(), wet = ac.createGain();
    master.gain.value = .55; verb.buffer = room; wet.gain.value = .3;
    master.connect(ac.destination); master.connect(verb).connect(wet).connect(ac.destination);
    return [master, noise];
  }
  function tick(ac, to, noise, t, freq, level, len) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.1;
    g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(.0008, t + len);
    s.connect(f).connect(g).connect(to); s.start(t, Math.random() * .04, len);
  }
  function tone(ac, to, t, type, from, end, level, len) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(end, t + len * .7);
    g.gain.setValueAtTime(.0008, t); g.gain.exponentialRampToValueAtTime(level, t + .003); g.gain.exponentialRampToValueAtTime(.0008, t + len);
    o.connect(g).connect(to); o.start(t); o.stop(t + len + .02);
  }
  function press(ac, to, noise, t, kind) {
    const k = [1, 1.122, 1.335][Math.random() * 3 | 0]; // hops between three notes
    if (kind === 'light') { tone(ac, to, t, 'square', 880 * k, 880 * k, .1, .035); tick(ac, to, noise, t, 5200, .3, .012); }
    else { tone(ac, to, t, 'square', 440 * k, 440 * k, .13, .04); tone(ac, to, t + .045, 'square', 660 * k, 660 * k, .13, .05); tone(ac, to, t, 'sine', 150, 60, .6, .1); tick(ac, to, noise, t, 4200, .4, .02); }
  }
  // Breaking in: a quick run of data blips. Winning: a small rising chord.
  function crack(ac, to, noise, t) { for (let i = 0; i < 7; i++) { tone(ac, to, t + i * .042, 'square', 300 + Math.random() * 1500, 300 + Math.random() * 1500, .07, .035); tick(ac, to, noise, t + i * .042, 2000 + Math.random() * 4000, .25, .02); } }
  function win(ac, to, noise, t) { [523, 659, 784, 1047].forEach((f, i) => tone(ac, to, t + i * .07, 'square', f, f, .11, .16)); }
  window.menuSound = { rig, press, crack: () => { ready(); if (on && ctx) crack(ctx, out, hiss, ctx.currentTime + .005); }, win: () => { if (on && ctx) win(ctx, out, hiss, ctx.currentTime); } };
  const ready = () => { if (!on) return; if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC({ latencyHint: 'interactive' }); [out, hiss] = rig(ctx); } if (ctx.state !== 'running') ctx.resume(); };
  addEventListener('pointerdown', ready, { capture: true, passive: true });
  document.addEventListener('click', e => {
    const el = e.target.closest?.('button, .btn, .bar a'); if (!el || el === btn || !on) return;
    ready(); if (ctx) press(ctx, out, hiss, ctx.currentTime + .004, el.matches('.btn, .slot, .hack-btn') ? 'main' : 'light');
  }, true);
  const show = () => { btn.setAttribute('aria-pressed', on); btn.title = on ? 'Turn button sounds off' : 'Turn button sounds on'; };
  btn.addEventListener('click', () => {
    on = !on; try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch {}
    show(); if (on) { ready(); if (ctx) press(ctx, out, hiss, ctx.currentTime + .01, 'light'); }
  });
  show();
})();
