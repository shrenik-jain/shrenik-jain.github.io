(() => {
  const page = document.querySelector('.career');
  const nav = page.querySelector('.career-nav');
  const categories = [...nav.querySelectorAll('a')];
  const groups = [...page.querySelectorAll('.career-group')];
  const wide = matchMedia('(min-width: 960px)');
  const entries = [...page.querySelectorAll('.career-entry')].map(row => ({
    row,
    group: row.closest('.career-group'),
    button: row.querySelector('button'),
    detail: row.querySelector('article')
  }));
  const previous = new Map();
  let selected;

  // Observe the rows themselves so hidden categories and expanding details
  // use their current page positions when they enter the viewport.
  if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    const observer = new IntersectionObserver(changes => {
      let delay = 0;
      for (const { target, isIntersecting } of changes) {
        if (!isIntersecting) continue;
        target.style.setProperty('--reveal-delay', delay + 'ms');
        target.classList.remove('awaiting-reveal');
        target.classList.add('revealed');
        observer.unobserve(target);
        delay += 70;
      }
    }, { rootMargin: '0px 0px -48px' });
    for (const { row } of entries) {
      row.classList.add('awaiting-reveal');
      observer.observe(row);
    }
  }

  function render(entry, collapse = !wide.matches) {
    selected = entry;
    previous.set(entry.group, entry);
    groups.forEach(group => { group.hidden = group !== entry.group; });
    categories.forEach(link => {
      if (link.hash === '#' + entry.group.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    for (const item of entries) {
      const active = item === entry && !collapse;
      item.button.setAttribute('aria-expanded', String(active));
      item.detail.hidden = !active;
      // The same description lives beside the timeline or beneath its mobile button.
      const parent = active && wide.matches ? item.group.querySelector('.career-panel') : item.row;
      if (item.detail.parentElement !== parent) parent.append(item.detail);
    }
  }

  function choose(entry, collapse = false) {
    const categoryChanged = selected.group !== entry.group;
    render(entry, collapse);
    const hash = '#' + (collapse ? entry.group.id : entry.row.id);
    if (location.hash !== hash) history.pushState(null, '', hash);
    if (!wide.matches) {
      const covered = entry.button.getBoundingClientRect().top < nav.getBoundingClientRect().bottom;
      entry.button.scrollIntoView({ block: covered ? 'start' : 'nearest', behavior: 'instant' });
    } else if (categoryChanged && nav.getBoundingClientRect().top < document.querySelector('header').offsetHeight) {
      nav.scrollIntoView({ block: 'start' });
    } else {
      entry.button.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }
  }

  function restore() {
    const id = location.hash.slice(1);
    const entry = entries.find(item => item.row.id === id);
    const first = entries.find(item => item.group.id === id);
    render(entry || first || entries[0]);
    if (entry) {
      entry.button.scrollIntoView({ block: 'start', behavior: 'instant' });
    } else if (first) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }

  for (const link of categories) {
    // A category can be hidden, so reveal it before navigating to it.
    const headerLink = document.querySelector('#navbar a[href="work.html' + link.hash + '"]');
    headerLink?.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (location.hash !== link.hash) history.pushState(null, '', link.hash);
      restore();
      link.focus({ preventScroll: true });
    });
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const group = document.getElementById(link.hash.slice(1));
      const first = entries.find(item => item.group === group);
      choose(wide.matches ? previous.get(group) || first : first, !wide.matches);
    });
  }
  for (const item of entries) {
    item.button.addEventListener('click', () => {
      choose(item, !wide.matches && item === selected && !item.detail.hidden);
    });
  }
  page.addEventListener('keydown', event => {
    const inNav = nav.contains(event.target);
    const keys = inNav ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
    const controls = inNav ? categories : entries.filter(item => item.group === selected.group).map(item => item.button);
    const index = controls.indexOf(event.target);
    if (index < 0 || !keys.includes(event.key)) return;
    event.preventDefault();
    const next = controls[(index + (event.key === keys[0] ? -1 : 1) + controls.length) % controls.length];
    next.focus();
    if (inNav || wide.matches) next.click();
  });
  wide.addEventListener('change', () => render(selected));
  window.addEventListener('hashchange', restore);
  page.classList.add('interactive');
  restore();
})();
