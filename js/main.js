/* Every page: theme button, menu, footer year, write-up lists */
(function () {
  "use strict";
  var root = document.documentElement;
  var byId = function (id) { return document.getElementById(id); };

  /* ---------- theme ---------- */
  var themeBtn = byId("theme"), themeLabel = byId("themelabel");
  function label() {
    if (themeLabel) themeLabel.textContent = root.getAttribute("data-theme") === "dark" ? "Light" : "Dark";
  }
  label();
  if (themeBtn) themeBtn.addEventListener("click", function () {
    var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("theme", next); } catch (e) {}
    label();
  });

  /* ---------- menu on narrow screens ---------- */
  var btn = byId("menu"), nav = byId("navlinks");
  if (btn && nav) {
    var setOpen = function (open) {
      nav.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", String(open));
    };
    var isOpen = function () { return btn.getAttribute("aria-expanded") === "true"; };
    btn.addEventListener("click", function () { setOpen(!isOpen()); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen()) { setOpen(false); btn.focus(); }
    });
    document.addEventListener("click", function (e) {
      if (isOpen() && !nav.contains(e.target) && !btn.contains(e.target)) setOpen(false);
    });
    window.matchMedia("(max-width: 980px)").addEventListener("change", function (e) {
      if (!e.matches) setOpen(false);
    });
  }

  var yr = byId("yr");
  if (yr) yr.textContent = new Date().getFullYear();

  /* ---------- write-up lists, from posts.json ---------- */
  var list = byId("list");
  if (!list) return;
  var MONTHS = "JanFebMarAprMayJunJulAugSepOctNovDec";
  function when(s) {
    var m = /^([A-Za-z]{3})\s+(\d{4})$/.exec(s || "");
    return m ? +m[2] * 12 + MONTHS.indexOf(m[1]) / 3 : 0;
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function note(text) {
    var li = el("li"), p = el("p", "lead", text);
    p.style.padding = "22px 0";
    li.appendChild(p);
    list.replaceChildren(li);
  }
  fetch("posts.json")
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (posts) {
      if (!posts.length) return note("No write-ups yet.");
      posts.sort(function (a, b) { return when(b.date) - when(a.date); });
      if (list.dataset.limit) posts = posts.slice(0, +list.dataset.limit);   // home page preview
      list.replaceChildren.apply(list, posts.map(function (p) {
        var li = el("li"), side = p.side === "defensive" ? "defensive" : "offensive";
        var a = el("a", side), head = el("span", "head"), text = el("span"), name = el("span", "t"), d = el("span", "d");
        a.href = p.url;
        if (p.image) {
          var img = el("img");
          img.src = p.image; img.alt = ""; img.width = img.height = 76;
          head.appendChild(img);
        }
        name.appendChild(document.createTextNode(p.title.replace(/^HTB:\s*/, "")));
        name.appendChild(el("span", "hidden", " (" + side + ")"));   // the colour, for screen readers
        if (p.platform) d.appendChild(el("b", "", p.platform));
        d.appendChild(document.createTextNode(p.date || ""));
        text.appendChild(name);
        text.appendChild(d);
        head.appendChild(text);
        a.appendChild(head);
        a.appendChild(el("span", "s", p.summary));
        var go = el("span", "go", "Read write-up");
        go.setAttribute("aria-hidden", "true");   // the card itself is the link
        a.appendChild(go);
        li.appendChild(a);
        return li;
      }));
    })
    .catch(function () { note("The write-ups didn't load. Refresh the page to try again."); });
})();
