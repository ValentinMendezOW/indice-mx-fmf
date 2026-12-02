(() => {
  'use strict';
  const {t} = window.IndiceI18n;
  const groups = [
    {
      name: ['Federación', 'Federation'],
      pages: [
        ['federacion', 'Visorías', 'Youth scouting'],
        ['seleccion', 'Selección nacional', 'National team'],
        ['gemelos', 'Gemelos digitales', 'Player twins'],
        ['derechos', 'Derechos comerciales', 'Commercial rights'],
      ],
    },
    {
      name: ['Diagnóstico de IA', 'AI assessment'],
      pages: [
        ['evidence', 'Evidencia en México', 'Evidence in Mexico'],
        ['evidence/benchmark', 'Referentes internacionales', 'International comparisons'],
        ['evidence/taller', 'Evaluación interna', 'Internal assessment'],
        ['evidence/pilotos', 'Plan a 90 días', '90-day plan'],
        ['value', 'Casos de inversión', 'Investment cases'],
        ['evidence/cobertura', 'Fuentes de datos', 'Data sources'],
      ],
    },
    {
      name: ['Liga MX', 'Liga MX'],
      pages: [
        ['pulse', 'Pulso del partido', 'Match pulse'],
        ['race', 'Carrera a la liguilla', 'Playoff race'],
        ['performance', 'Rendimiento de clubes', 'Club performance'],
        ['commercial', 'Escenarios de patrocinio', 'Sponsorship scenarios'],
        ['archive', 'Sedes y asistencia', 'Venues and attendance'],
      ],
    },
  ];
  const nav = document.querySelector('.route-nav');
  const primary = nav.querySelector('#primary-links');
  const sectionLinks = nav.querySelector('#section-links');
  const rail = nav.querySelector('#section-rail');
  const toggle = nav.querySelector('#section-switch');
  const list = nav.querySelector('#section-list');
  const compact = matchMedia('(max-width: 820px)');
  let displayedGroup = null;

  function link([route, es, en]) {
    return `<a href="#${route}" data-route="${route}" tabindex="0">${t(es, en)}</a>`;
  }
  function close(restoreFocus = false) {
    toggle.setAttribute('aria-expanded', 'false');
    list.hidden = true;
    if (restoreFocus) toggle.focus({preventScroll: true});
  }
  function render() {
    displayedGroup = null;
    primary.innerHTML = groups[0].pages.map(link).join('') +
      groups.slice(1).map(group => link([group.pages[0][0], ...group.name])).join('');
    list.innerHTML = groups.map(group => `<section><h2>${t(...group.name)}</h2><div>${group.pages.map(link).join('')}</div></section>`).join('');
    nav.setAttribute('aria-label', t('Navegación principal', 'Main navigation'));
  }
  function select(route, panel, nestedLabel) {
    const path = route === 'evidence' && panel && panel !== 'mexico' ? 'evidence/' + panel : route;
    const group = groups.find(group => group.pages.some(([key]) => key === path));
    const [key, es, en] = group.pages.find(([key]) => key === path);
    const label = nestedLabel || t(es, en);
    document.title = label + ' (Índice MX)';
    nav.querySelector('#section-group').textContent = t(...group.name);
    nav.querySelector('#section-name').textContent = label;
    if (displayedGroup !== group) {
      rail.hidden = group === groups[0];
      sectionLinks.innerHTML = rail.hidden ? '' : group.pages.map(link).join('');
      displayedGroup = group;
    }
    for (const a of nav.querySelectorAll('[data-route]')) {
      a.removeAttribute('aria-current');
      if (a.dataset.route === key) a.setAttribute('aria-current', 'page');
      else if (primary.contains(a) && group !== groups[0] && a.dataset.route === group.pages[0][0])
        a.setAttribute('aria-current', 'true');
    }
  }
  toggle.addEventListener('click', () => {
    const open = list.hidden;
    toggle.setAttribute('aria-expanded', String(open));
    list.hidden = !open;
  });
  list.addEventListener('click', event => {
    if (event.target.closest('a')) close(true);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !list.hidden) close(true);
  });
  document.addEventListener('click', event => {
    if (!nav.contains(event.target) && !list.hidden) close();
  });
  nav.addEventListener('focusout', event => {
    if (event.relatedTarget && !nav.contains(event.relatedTarget)) close();
  });
  compact.addEventListener('change', () => close());
  window.IndiceNavigation = {render, select, close};
})();
