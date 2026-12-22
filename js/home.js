/* Home and projects pages: mobile menu, scroll-spy, certificate dialog */
(function () {
  "use strict";

  /* ---------- mobile menu ---------- */
  var btn = document.getElementById("menu");
  var nav = document.getElementById("navlinks");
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
    window.matchMedia("(max-width: 720px)").addEventListener("change", function (e) {
      if (!e.matches) setOpen(false);
    });
  }

  /* ---------- scroll-spy ---------- */
  var header = document.querySelector(".topnav");
  var spy = [];
  document.querySelectorAll('.navlinks a[href^="#"]').forEach(function (a) {
    var section = document.getElementById(a.getAttribute("href").slice(1));
    if (section) spy.push({ link: a, section: section });
  });
  function update() {
    if (!spy.length) return;
    var line = (header ? header.offsetHeight : 0) + window.innerHeight * 0.25;
    var current = spy[0];
    spy.forEach(function (s) {
      if (s.section.getBoundingClientRect().top <= line) current = s;
    });
    if (window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      current = spy[spy.length - 1];
    }
    spy.forEach(function (s) {
      var on = s === current;
      s.link.classList.toggle("active", on);
      if (on) s.link.setAttribute("aria-current", "true");
      else s.link.removeAttribute("aria-current");
    });
  }
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  window.addEventListener("load", update);
  update();

  /* ---------- certificate dialog ---------- */
  var dialog = document.getElementById("certdialog");
  var opener = document.getElementById("certopen");
  var closer = document.getElementById("certclose");
  if (dialog && opener && closer && dialog.showModal) {
    opener.addEventListener("click", function () { dialog.showModal(); });
    closer.addEventListener("click", function () { dialog.close(); });
    // the body fills the dialog, so a click on the dialog itself is the backdrop
    dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener("close", function () { opener.focus(); });
  }
})();
