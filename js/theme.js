/* Runs in the head, before first paint, so the page never flashes the wrong theme. */
(function (d) {
  d.classList.add("js");
  var t = "dark";
  try { if (localStorage.getItem("theme") === "light") t = "light"; } catch (e) {}
  d.setAttribute("data-theme", t);
})(document.documentElement);
