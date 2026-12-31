/**
 * ⌘K / Ctrl+K command palette — jump to pages, copy email, grab the résumé, book a call.
 * Builds its own markup (header trigger + <dialog>) so pages only need this script + enhancements.css.
 */
(function () {
  "use strict";

  if (typeof HTMLDialogElement !== "function") {
    return;
  }

  var EMAIL = "shrenikkjain81@gmail.com";
  var RESUME_URL =
    "resume/Shrenik_Jain%20-%20Resume.pdf";

  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  var shortcutLabel = isMac ? "⌘K" : "Ctrl K";

  function go(href) {
    return function () {
      window.location.href = href;
    };
  }

  function openExternal(href) {
    return function () {
      window.open(href, "_blank", "noopener");
    };
  }

  var GROUPS = [
    {
      title: "Navigate",
      items: [
        { label: "Home", icon: "bi-house", run: go("index.html") },
        { label: "Skills", icon: "bi-cpu", run: go("skills.html") },
        { label: "Projects", icon: "bi-grid-1x2", run: go("projects.html") },
        { label: "Work Experience", icon: "bi-briefcase", run: go("work.html"), keywords: "jobs employment research consulting" },
        { label: "Education", icon: "bi-mortarboard", run: go("academics.html#education"), keywords: "academics university" },
        { label: "Certifications", icon: "bi-patch-check", run: go("academics.html#certifications"), keywords: "academics courses" },
        { label: "Beyond Work", icon: "bi-globe2", run: go("beyond-work.html"), keywords: "travel photography map India United States" },
        { label: "Testaments", icon: "bi-chat-quote", run: go("testaments.html"), keywords: "testimonials recommendations" },
        { label: "Contact", icon: "bi-envelope-paper", run: go("contact.html") },
        { label: "Unwind", icon: "bi-stars", run: go("gravity.html"), keywords: "gravity wormhole orbit easter egg playground" }
      ]
    },
    {
      title: "Actions",
      items: [
        { label: "Copy email address", hint: EMAIL, icon: "bi-clipboard", run: copyEmail, keepOpen: true },
        { label: "View résumé", hint: "PDF", icon: "bi-file-earmark-pdf", run: openExternal(RESUME_URL), keywords: "resume cv" },
        { label: "Download résumé", hint: "PDF", icon: "bi-file-earmark-arrow-down", run: downloadResume, keywords: "resume cv" },
        { label: "Book a 30-minute call", hint: "Calendly", icon: "bi-calendar-event", run: bookCall, keywords: "schedule meeting" },
        { label: "Send an email", icon: "bi-send", run: go("mailto:" + EMAIL), keywords: "mail" }
      ]
    },
    {
      title: "Elsewhere",
      items: [
        { label: "GitHub", hint: "shrenik-jain", icon: "bi-github", run: openExternal("https://github.com/shrenik-jain") },
        { label: "LinkedIn", hint: "shrenik-jain9", icon: "bi-linkedin", run: openExternal("https://www.linkedin.com/in/shrenik-jain9") },
        { label: "X", hint: "@shrenik_jainn", icon: "bi-twitter-x", run: openExternal("https://x.com/shrenik_jainn"), keywords: "twitter" },
        { label: "Instagram", hint: "@shrenik_jainn", icon: "bi-instagram", run: openExternal("https://www.instagram.com/shrenik_jainn") }
      ]
    }
  ];

  var dialog;
  var input;
  var list;
  var status;
  var visible = [];
  var activeIndex = 0;

  function copyEmail(row) {
    var done = function () {
      flash(row, "Copied!");
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(EMAIL).then(done, function () {
        window.location.href = "mailto:" + EMAIL;
      });
    } else {
      window.location.href = "mailto:" + EMAIL;
    }
  }

  function downloadResume() {
    var a = document.createElement("a");
    a.href = RESUME_URL;
    a.setAttribute("download", "");
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function bookCall() {
    document.querySelector(".schedule-time").click();
  }

  function flash(row, text) {
    var hint = row && row.querySelector(".cmdk__hint");
    if (!hint) {
      return;
    }
    var previous = hint.textContent;
    hint.textContent = text;
    row.classList.add("is-flashed");
    status.textContent = text;
    window.setTimeout(function () {
      hint.textContent = previous;
      row.classList.remove("is-flashed");
    }, 1400);
  }

  /* Subsequence match: "dlres" finds "Download résumé". Lower score = better. */
  function score(item, query) {
    if (!query) {
      return 0;
    }
    var haystack = normalize(item.label + " " + (item.hint || "") + " " + (item.keywords || ""));
    var label = normalize(item.label);
    if (label.indexOf(query) === 0) {
      return 0;
    }
    if (label.indexOf(" " + query) !== -1) {
      return 0.5;
    }
    var at = haystack.indexOf(query);
    if (at !== -1) {
      return 1 + at / 100;
    }
    var pos = -1;
    var gaps = 0;
    for (var i = 0; i < query.length; i++) {
      var next = haystack.indexOf(query.charAt(i), pos + 1);
      if (next === -1) {
        return -1;
      }
      gaps += next - pos - 1;
      pos = next;
    }
    return 2 + gaps / 100;
  }

  function normalize(text) {
    return text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function render() {
    var query = normalize(input.value.trim());
    list.textContent = "";
    visible = [];

    /* Browsing shows the grouped menu; searching ranks everything together. */
    var sections = query
      ? [{ title: "Results", items: GROUPS.reduce(function (all, g) { return all.concat(g.items); }, []) }]
      : GROUPS;

    sections.forEach(function (group) {
      var matches = group.items
        .map(function (item) {
          return { item: item, score: score(item, query) };
        })
        .filter(function (m) {
          return m.score >= 0;
        })
        .sort(function (a, b) {
          return a.score - b.score;
        });

      if (!matches.length) {
        return;
      }

      var heading = document.createElement("li");
      heading.className = "cmdk__group";
      heading.setAttribute("role", "presentation");
      heading.textContent = group.title;
      list.appendChild(heading);

      matches.forEach(function (m) {
        var index = visible.length;
        var row = document.createElement("li");
        row.className = "cmdk__item";
        row.id = "cmdk-item-" + index;
        row.setAttribute("role", "option");
        row.innerHTML =
          '<i class="bi ' + m.item.icon + '" aria-hidden="true"></i>' +
          '<span class="cmdk__label"></span>' +
          '<span class="cmdk__hint"></span>';
        row.querySelector(".cmdk__label").textContent = m.item.label;
        row.querySelector(".cmdk__hint").textContent = m.item.hint || "";
        row.addEventListener("pointermove", function () {
          if (activeIndex !== index) {
            setActive(index, false);
          }
        });
        row.addEventListener("click", function () {
          runItem(index);
        });
        list.appendChild(row);
        visible.push({ item: m.item, row: row });
      });
    });

    if (!visible.length) {
      var empty = document.createElement("li");
      empty.className = "cmdk__empty";
      empty.setAttribute("role", "presentation");
      empty.textContent = "No results for “" + input.value.trim() + "”";
      list.appendChild(empty);
      input.removeAttribute("aria-activedescendant");
      return;
    }

    setActive(0, true);
  }

  function setActive(index, scroll) {
    if (!visible.length) {
      return;
    }
    activeIndex = (index + visible.length) % visible.length;
    visible.forEach(function (v, i) {
      v.row.setAttribute("aria-selected", i === activeIndex ? "true" : "false");
    });
    var row = visible[activeIndex].row;
    input.setAttribute("aria-activedescendant", row.id);
    if (scroll) {
      row.scrollIntoView({ block: "nearest" });
    }
  }

  function runItem(index) {
    var entry = visible[index];
    if (!entry) {
      return;
    }
    if (!entry.item.keepOpen) {
      close();
    }
    entry.item.run(entry.row);
  }

  function open() {
    if (!dialog) {
      build();
    }
    if (dialog.open) {
      return;
    }
    input.value = "";
    render();
    dialog.showModal();
    document.documentElement.classList.add("cmdk-open");
    input.focus();
  }

  function close() {
    if (dialog && dialog.open) {
      dialog.close();
    }
  }

  function build() {
    dialog = document.createElement("dialog");
    dialog.className = "cmdk";
    dialog.setAttribute("aria-label", "Command menu");
    dialog.innerHTML =
      '<div class="cmdk__panel">' +
      '  <div class="cmdk__search">' +
      '    <i class="bi bi-search" aria-hidden="true"></i>' +
      '    <input class="cmdk__input" type="text" placeholder="Search pages, actions, links…" autocomplete="off" spellcheck="false"' +
      '      role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-autocomplete="list" aria-label="Search commands">' +
      '    <kbd class="cmdk__esc">esc</kbd>' +
      "  </div>" +
      '  <ul class="cmdk__list" id="cmdk-list" role="listbox" aria-label="Commands"></ul>' +
      '  <div class="cmdk__footer" aria-hidden="true">' +
      "    <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>↵</kbd> select</span><span><kbd>" + shortcutLabel + "</kbd> toggle</span>" +
      "  </div>" +
      '  <div class="visually-hidden" role="status" aria-live="polite"></div>' +
      "</div>";
    document.body.appendChild(dialog);

    input = dialog.querySelector(".cmdk__input");
    list = dialog.querySelector(".cmdk__list");
    status = dialog.querySelector('[role="status"]');

    input.addEventListener("input", render);
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive(activeIndex + 1, true);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive(activeIndex - 1, true);
      } else if (e.key === "Enter") {
        e.preventDefault();
        runItem(activeIndex);
      }
    });

    dialog.addEventListener("click", function (e) {
      if (e.target === dialog) {
        close();
      }
    });
    dialog.addEventListener("close", function () {
      document.documentElement.classList.remove("cmdk-open");
    });
  }

  function makeTrigger(compact) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cmdk-trigger" + (compact ? " cmdk-trigger--compact" : "");
    btn.setAttribute("aria-label", "Open command menu (" + shortcutLabel + ")");
    btn.setAttribute("aria-haspopup", "dialog");
    btn.innerHTML = '<i class="bi bi-search" aria-hidden="true"></i>';
    if (!compact) {
      btn.innerHTML +=
        '<span class="cmdk-trigger__text">Search</span><kbd class="cmdk-trigger__kbd"></kbd>';
      btn.querySelector(".cmdk-trigger__kbd").textContent = shortcutLabel;
    }
    btn.addEventListener("click", open);
    return btn;
  }

  /* Desktop header is a 3-column grid, so the full trigger lives inside the header tools cell;
     below 1280px that cell is hidden and a compact icon sits beside the hamburger instead. */
  function addTriggers() {
    var tools = document.querySelector("#header .header-tools");
    if (tools) {
      tools.appendChild(makeTrigger(false));
    }
    var hamburger = document.querySelector("#header .mobile-nav-show");
    if (hamburger) {
      hamburger.parentNode.insertBefore(makeTrigger(true), hamburger);
    }
  }

  document.addEventListener("keydown", function (e) {
    if (document.querySelector(".booking[open], .travel-viewer[open]")) return;
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (dialog && dialog.open) {
        close();
      } else {
        open();
      }
    }
  });

  addTriggers();
})();
