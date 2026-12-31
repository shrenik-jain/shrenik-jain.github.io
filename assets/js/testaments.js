(() => {
  const grid = document.querySelector('.testament-grid');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  grid.querySelectorAll('.recommendation-toggle').forEach(button => {
    const full = document.getElementById(button.getAttribute('aria-controls'));
    const quote = full.closest('blockquote');
    const excerpt = quote.querySelector('.excerpt');
    let animation;

    full.hidden = true;
    excerpt.hidden = button.hidden = false;
    button.addEventListener('click', () => {
      const expanding = full.hidden;
      const start = quote.offsetHeight;
      animation?.cancel();
      full.hidden = !expanding;
      excerpt.style.visibility = expanding ? 'hidden' : '';
      button.setAttribute('aria-expanded', String(expanding));
      button.firstElementChild.textContent = expanding ? 'Show less' : 'Read more';

      if (!reducedMotion.matches && quote.animate) {
        animation = quote.animate(
          [{ height: start + 'px' }, { height: quote.offsetHeight + 'px' }],
          { duration: 280, easing: 'ease-out' }
        );
      }
    });
  });

  // Size the collapsed cards from their excerpts, independent of open quotes.
  if ('ResizeObserver' in window) {
    const excerpts = [...grid.querySelectorAll('.excerpt')];
    const roles = [...grid.querySelectorAll('.profile h4')];
    const observer = new ResizeObserver(() => {
      const tallest = items => Math.max(...items.map(item => item.offsetHeight)) + 'px';
      grid.style.setProperty('--excerpt-height', tallest(excerpts));
      grid.style.setProperty('--role-height', tallest(roles));
    });
    [...excerpts, ...roles].forEach(item => observer.observe(item));
  }
})();
