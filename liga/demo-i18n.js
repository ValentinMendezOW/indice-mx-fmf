// Render each language with its own formatters and labels. Preserve the active
// scenario across a language switch, while a normal route visit starts fresh.
window.IndiceDemoRenderer = function (factory) {
  const renderers = new Map();
  const snapshots = new WeakMap();
  return function (host, arg, options = {}) {
    const language = window.IndiceI18n?.lang === "en" ? "en" : "es";
    if (!renderers.has(language)) {
      const text = language === "en" ? (_spanish, english) => english : spanish => spanish;
      renderers.set(language, factory(text));
    }
    const previous = options.previous ?? (options.languageChange ? snapshots.get(host) : null);
    const dispose = renderers.get(language)(host, arg, previous);
    if (typeof dispose !== "function") return dispose;
    return function () {
      if (host.demoScenario) snapshots.set(host, host.demoScenario());
      delete host.demoScenario;
      dispose();
    };
  };
};
