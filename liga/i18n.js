(() => {
  'use strict';
  const key = 'indice-mx-language';
  let selected = 'es';
  try { if (localStorage.getItem(key) === 'en') selected = 'en'; } catch {}
  function sync() { document.documentElement.lang = selected === 'en' ? 'en' : 'es-MX'; }
  sync();
  window.IndiceI18n = {
    get lang() { return selected; },
    get locale() { return selected === 'en' ? 'en-US' : 'es-MX'; },
    t: (es,en) => selected === 'en' ? en : es,
    set(lang) {
      if (!['es','en'].includes(lang) || lang === selected) return false;
      selected = lang;
      try { localStorage.setItem(key, lang); } catch {}
      sync(); return true;
    }
  };
})();
