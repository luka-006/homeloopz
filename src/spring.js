/* Elastic spring for the whole page.
   One mass, stiffness and damping, shared by every motion.
   x'' = (-stiffness * (x - target) - damping * velocity) / mass
   The loop sleeps while every spring is at rest and no job asks to keep going. */
(function (w) {
  "use strict";

  var stiffness = 120;
  var damping = 11;
  var mass = 1;
  var K = Object.freeze({ stiffness: stiffness, damping: damping, mass: mass });
  var REST = 0.0015;

  function Spring(x) {
    this.x = x;
    this.v = 0;
    this.target = x;
  }
  Spring.prototype.step = function (dt) {
    var a = (-stiffness * (this.x - this.target) - damping * this.v) / mass;
    this.v += a * dt;
    this.x += this.v * dt;
  };
  Spring.prototype.snap = function () {
    this.x = this.target;
    this.v = 0;
  };
  Object.defineProperty(Spring.prototype, "busy", {
    get: function () {
      return Math.abs(this.v) > REST || Math.abs(this.x - this.target) > REST;
    }
  });

  var springs = [];
  var befores = [];
  var afters = [];
  var raf = 0;
  var last = 0;

  function frame(now) {
    raf = 0;
    if (document.hidden) { last = 0; return; }
    var dt = last ? Math.min(0.034, (now - last) / 1000) : 0.016;
    last = now;
    var i;
    for (i = 0; i < befores.length; i++) befores[i](dt);
    var steps = 2;
    var h = dt / steps;
    var s;
    for (s = 0; s < steps; s++) {
      for (i = 0; i < springs.length; i++) springs[i].step(h);
    }
    var busy = false;
    for (i = 0; i < springs.length; i++) {
      if (springs[i].busy) busy = true;
      else springs[i].snap();
    }
    for (i = afters.length - 1; i >= 0; i--) {
      var r = afters[i](dt);
      if (r === "drop") afters.splice(i, 1);
      else if (r) busy = true;
    }
    if (busy) raf = requestAnimationFrame(frame);
    else last = 0;
  }

  function wake() {
    if (raf || document.hidden) return;
    raf = requestAnimationFrame(frame);
  }

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) wake();
  });

  w.HLSpring = {
    K: K,
    Spring: Spring,
    create: function (x) {
      var sp = new Spring(x);
      springs.push(sp);
      return sp;
    },
    untrack: function (sp) {
      var i = springs.indexOf(sp);
      if (i >= 0) springs.splice(i, 1);
    },
    before: function (fn) { befores.push(fn); },
    after: function (fn) { afters.push(fn); },
    wake: wake
  };
})(window);
