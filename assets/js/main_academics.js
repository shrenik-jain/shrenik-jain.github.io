/**
* Template Name: PhotoFolio
* Updated: Jan 09 2024 with Bootstrap v5.3.2
* Template URL: https://bootstrapmade.com/photofolio-bootstrap-photography-website-template/
* Author: BootstrapMade.com
* License: https://bootstrapmade.com/license/
*/
document.addEventListener('DOMContentLoaded', () => {
  "use strict";

  const certToggle = document.querySelector('.cert-toggle');
  const additionalCerts = document.getElementById('additional-certs');
  additionalCerts.hidden = true;
  certToggle.hidden = false;
  certToggle.addEventListener('click', () => {
    additionalCerts.hidden = !additionalCerts.hidden;
    certToggle.setAttribute('aria-expanded', String(!additionalCerts.hidden));
    if (additionalCerts.hidden) {
      certToggle.scrollIntoView({ block: 'nearest' });
    }
  });

  /**
   * Mobile nav toggle
   */
  const mobileNavShow = document.querySelector('.mobile-nav-show');
  const mobileNavHide = document.querySelector('.mobile-nav-hide');

  document.querySelectorAll('.mobile-nav-toggle').forEach(el => {
    el.addEventListener('click', function(event) {
      event.preventDefault();
      mobileNavToogle();
    })
  });

  function mobileNavToogle() {
    const open = document.body.classList.toggle('mobile-nav-active');
    if (!open) {
      document.querySelectorAll('#navbar .dropdown-active').forEach(menu => {
        toggleDropdown(menu.previousElementSibling);
      });
    }
    mobileNavShow.classList.toggle('d-none');
    mobileNavHide.classList.toggle('d-none');
  }

  /**
   * Hide mobile nav on same-page/hash links
   */
  document.querySelectorAll('#navbar a').forEach(navbarlink => {

    if (!navbarlink.hash) return;

    let section = document.querySelector(navbarlink.hash);
    if (!section) return;

    navbarlink.addEventListener('click', () => {
      if (document.querySelector('.mobile-nav-active')) {
        mobileNavToogle();
      }
    });

  });

  /**
   * Toggle mobile nav dropdowns
   */
  const navDropdowns = document.querySelectorAll('.navbar .dropdown > a');

  function toggleDropdown(link) {
    link.classList.toggle('active');
    link.nextElementSibling.classList.toggle('dropdown-active');
    const indicator = link.querySelector('.dropdown-indicator');
    indicator.classList.toggle('bi-chevron-up');
    indicator.classList.toggle('bi-chevron-down');
  }

  navDropdowns.forEach(el => {
    el.addEventListener('click', function(event) {
      if (document.querySelector('.mobile-nav-active')) {
        event.preventDefault();
        toggleDropdown(this);
      }
    })
  });

  /**
   * Scroll top button
   */
  const scrollTop = document.querySelector('.scroll-top');
  if (scrollTop) {
    const togglescrollTop = function() {
      window.scrollY > 100 ? scrollTop.classList.add('active') : scrollTop.classList.remove('active');
    }
    window.addEventListener('load', togglescrollTop);
    document.addEventListener('scroll', togglescrollTop);
    scrollTop.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  const tabs = document.querySelector('.academic-tabs');
  const links = [...tabs.querySelectorAll('a')];
  const sections = links.map(link => document.querySelector(link.hash));

  function selectSection(section) {
    sections.forEach((panel, index) => {
      const active = panel === section;
      panel.hidden = !active;
      links[index].setAttribute('aria-selected', String(active));
      links[index].tabIndex = active ? 0 : -1;
    });
  }

  function restoreSection() {
    const target = document.getElementById(location.hash.slice(1));
    const section = sections.find(panel => panel.contains(target)) || sections[0];
    selectSection(section);
    if (!target || target === section) return;
    const details = target.matches('.degree') ? target.querySelector('details') : target;
    if (details instanceof HTMLDetailsElement) {
      details.open = true;
      target.scrollIntoView({ block: 'start' });
    }
  }

  tabs.setAttribute('role', 'tablist');
  links.forEach((link, index) => {
    const panel = sections[index];
    link.setAttribute('role', 'tab');
    link.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', link.id);
    panel.querySelector('h2')?.classList.add('visually-hidden');

    // Handle the header links here too, before the shared same-page scroll handler.
    const headerLink = document.querySelector('#navbar a[href="academics.html' + link.hash + '"]');
    for (const trigger of [link, headerLink]) {
      trigger?.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (location.hash !== link.hash) history.pushState(null, '', link.hash);
        selectSection(panel);
        link.focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: 'instant' });
      });
    }
  });

  tabs.addEventListener('keydown', event => {
    const index = links.indexOf(event.target);
    if (index < 0) return;
    const next = {
      ArrowLeft: (index + links.length - 1) % links.length,
      ArrowRight: (index + 1) % links.length,
      Home: 0,
      End: links.length - 1,
      ' ': index
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    links[next].click();
  });

  restoreSection();
  window.addEventListener('hashchange', restoreSection);
});
