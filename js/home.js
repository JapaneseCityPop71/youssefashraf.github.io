/* Home page: section highlighting in the top bar, certificate viewer, copy button */
(function () {
  "use strict";
  var header = document.querySelector(".topnav");
  var spy = [];
  document.querySelectorAll('.navlinks a[href^="#"]').forEach(function (a) {
    var s = document.getElementById(a.getAttribute("href").slice(1));
    if (s) spy.push({ link: a, section: s });
  });
  function update() {
    var line = header.offsetHeight + window.innerHeight * 0.25, current = null;
    spy.forEach(function (s) { if (s.section.getBoundingClientRect().top <= line) current = s; });
    if (window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      current = spy[spy.length - 1];
    }
    spy.forEach(function (s) {
      s.link.classList.toggle("active", s === current);
      if (s === current) s.link.setAttribute("aria-current", "true");
      else s.link.removeAttribute("aria-current");
    });
  }
  ["scroll", "resize", "load"].forEach(function (e) { window.addEventListener(e, update, { passive: true }); });
  update();

  var dialog = document.getElementById("certdialog");
  var opener = document.getElementById("certopen");
  if (dialog && opener && dialog.showModal) {
    opener.addEventListener("click", function () { dialog.showModal(); });
    document.getElementById("certclose").addEventListener("click", function () { dialog.close(); });
    // the body fills the dialog, so a click on the dialog itself is the backdrop
    dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
  }

  var copy = document.getElementById("copy");
  if (copy) copy.addEventListener("click", function () {
    var say = function (t) { copy.textContent = t; setTimeout(function () { copy.textContent = "Copy ID"; }, 1800); };
    if (!navigator.clipboard) return say("Not copied");
    navigator.clipboard.writeText(document.getElementById("cid").textContent)
      .then(function () { say("Copied"); }, function () { say("Not copied"); });
  });
})();
