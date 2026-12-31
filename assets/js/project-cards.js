/**
 * Projects and Skills: category filter chips.
 * Cards opt into categories via data-category="vision llm research" (space-separated).
 */
(function () {
  "use strict";

  var gallery = document.querySelector(".projects-page-gallery, .skills-gallery");
  if (!gallery) {
    return;
  }

  var reduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  initFilters();

  function initFilters() {
    var bar = gallery.querySelector(".project-filters");
    if (!bar) {
      return;
    }
    var chips = Array.prototype.slice.call(bar.querySelectorAll("[data-filter]"));
    var cells = Array.prototype.slice.call(gallery.querySelectorAll("[data-category]")).map(function (card) {
      return { card: card, cell: card.parentElement, tags: card.getAttribute("data-category").split(/\s+/) };
    });

    var noun = gallery.matches(".skills-gallery") ? "skill group" : "project";
    var status = document.createElement("p");
    status.className = "visually-hidden";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    bar.after(status);

    function apply(filter) {
      var shown = 0;
      cells.forEach(function (c) {
        var match = filter === "all" || c.tags.indexOf(filter) !== -1;
        c.cell.hidden = !match;
        if (match) {
          shown++;
          /* AOS only reveals on scroll; cards pulled into view by a filter would stay invisible */
          c.cell.classList.add("aos-animate");
        }
      });
      chips.forEach(function (chip) {
        var on = chip.getAttribute("data-filter") === filter;
        chip.classList.toggle("is-active", on);
        chip.setAttribute("aria-pressed", on ? "true" : "false");
      });
      status.textContent = "Showing " + shown + " " + noun + (shown === 1 ? "" : "s");
    }

    function animateTo(filter) {
      if (reduced || typeof document.startViewTransition !== "function") {
        apply(filter);
        return;
      }
      cells.forEach(function (c, i) {
        c.cell.style.viewTransitionName = "project-cell-" + i;
        c.cell.style.viewTransitionClass = "project-cell";
      });
      var transition = document.startViewTransition(function () {
        apply(filter);
      });
      transition.finished.finally(function () {
        cells.forEach(function (c) {
          c.cell.style.viewTransitionName = "";
          c.cell.style.viewTransitionClass = "";
        });
      });
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        if (!chip.classList.contains("is-active")) {
          animateTo(chip.getAttribute("data-filter"));
        }
      });
    });
  }
})();
