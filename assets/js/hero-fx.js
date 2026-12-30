/**
 * Home hero extras: rotating specialty line and a soft glow that trails the pointer.
 * Everything is skipped under prefers-reduced-motion; the glow only runs for fine pointers.
 */
(function () {
  "use strict";

  var hero = document.getElementById("hero");
  if (!hero) {
    return;
  }

  var reduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (reduced) {
    return;
  }

  initRotator();
  if (finePointer) {
    initPointerEffects();
  }

  function initRotator() {
    var win = hero.querySelector(".hero-rotator__window");
    if (!win) {
      return;
    }
    var words = Array.prototype.slice.call(win.querySelectorAll(".hero-rotator__word"));
    if (words.length < 2) {
      return;
    }

    var HOLD_MS = 2600;
    var index = Math.max(0, words.findIndex(function (w) {
      return w.classList.contains("is-active");
    }));

    function fitTo(word) {
      win.style.width = Math.ceil(word.getBoundingClientRect().width) + "px";
    }

    win.classList.add("is-enhanced");
    fitTo(words[index]);

    window.setInterval(function () {
      if (document.hidden) {
        return;
      }
      var current = words[index];
      index = (index + 1) % words.length;
      var next = words[index];

      current.classList.remove("is-active");
      current.classList.add("is-leaving");
      window.setTimeout(function () {
        current.classList.remove("is-leaving");
      }, 700);

      next.classList.add("is-active");
      fitTo(next);
    }, HOLD_MS);

    window.addEventListener("resize", function () {
      fitTo(words[index]);
    }, { passive: true });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        fitTo(words[index]);
      });
    }
  }

  function initPointerEffects() {
    var glow = hero.querySelector(".hero-glow");
    if (!glow) {
      return;
    }

    var target = { x: 0, y: 0 };
    var current = { x: 0, y: 0 };
    var raf = 0;
    var primed = false;

    function tick() {
      current.x += (target.x - current.x) * 0.14;
      current.y += (target.y - current.y) * 0.14;
      glow.style.setProperty("--gx", current.x.toFixed(1) + "px");
      glow.style.setProperty("--gy", current.y.toFixed(1) + "px");
      if (Math.abs(target.x - current.x) > 0.5 || Math.abs(target.y - current.y) > 0.5) {
        raf = window.requestAnimationFrame(tick);
      } else {
        raf = 0;
      }
    }

    hero.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") {
        return;
      }
      var rect = hero.getBoundingClientRect();
      target.x = e.clientX - rect.left;
      target.y = e.clientY - rect.top;
      if (!primed) {
        current.x = target.x;
        current.y = target.y;
        primed = true;
      }
      glow.classList.add("is-active");
      if (!raf) {
        raf = window.requestAnimationFrame(tick);
      }
    }, { passive: true });

    hero.addEventListener("pointerleave", function () {
      glow.classList.remove("is-active");
    }, { passive: true });
  }
})();
