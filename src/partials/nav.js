/* Shared header behavior: menu, Escape, and the stuck shadow. */
(function () {
  var head = document.getElementById("siteHead");
  var menuBtn = document.querySelector(".menu-btn");
  var nav = document.getElementById("mainNav");
  if (menuBtn && nav) {
    menuBtn.addEventListener("click", function () {
      var open = menuBtn.getAttribute("aria-expanded") === "true";
      menuBtn.setAttribute("aria-expanded", open ? "false" : "true");
      nav.classList.toggle("is-open", !open);
      if (!open) menuBtn.setAttribute("aria-label", "Close menu");
      else menuBtn.setAttribute("aria-label", "Menu");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        menuBtn.setAttribute("aria-expanded", "false");
        menuBtn.setAttribute("aria-label", "Menu");
        nav.classList.remove("is-open");
      }
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || !menuBtn || !nav) return;
    var panel = document.getElementById("checkoutPanel");
    if (panel && !panel.hidden) return;
    if (menuBtn.getAttribute("aria-expanded") !== "true") return;
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.setAttribute("aria-label", "Menu");
    nav.classList.remove("is-open");
    menuBtn.focus();
  });
  if (head) {
    var stuck = false;
    function sync() {
      var on = window.scrollY > 8;
      if (on !== stuck) { stuck = on; head.classList.toggle("is-stuck", on); }
    }
    sync();
    window.addEventListener("scroll", sync, { passive: true });
  }
})();
