(() => {
  "use strict";
  const id = /^[A-Za-z0-9_-]{1,32}$/;
  const layers = { a: "all", o: "observed", s: "simulated" };
  function encode(state) {
    const candidates = state.candidates.map(String);
    const selected = candidates.indexOf(String(state.selected)),
      second = candidates.indexOf(String(state.second));
    const layer =
      Object.keys(layers).find((k) => layers[k] === state.layer) || "a";
    return (
      "#gemelos/red-" +
      state.pool +
      "-" +
      state.anchor +
      "~" +
      [
        candidates.join("."),
        state.metric,
        state.minute,
        selected,
        state.chain ? second : "x",
        state.secondMinute,
        layer,
      ].join("~")
    );
  }
  function decode(pool, anchor, spec) {
    if (spec.length !== 7) return null;
    const [members, metric, time, choice, next, nextTime, layer] = spec;
    const candidates = members.split(".");
    if (
      !anchor ||
      !id.test(String(anchor)) ||
      !Object.hasOwn(layers, layer) ||
      candidates.length > 4 ||
      candidates.some((v) => !id.test(v)) ||
      new Set(candidates).size !== candidates.length ||
      !/^\d{1,2}$/.test(time) ||
      +time > 90 ||
      !/^\d{1,2}$/.test(nextTime) ||
      +nextTime > 90 ||
      !/^[0-3]$/.test(choice) ||
      +choice >= candidates.length
    )
      return null;
    const p = window.FMFTwinGraphModel.roster(pool).find(
      (p) => String(p.id) === String(anchor),
    );
    if (!p) return null;
    const eligible = new Set(
      window.FMFTwinGraphModel.candidates(pool, anchor).map((p) =>
        String(p.id),
      ),
    );
    const metrics = window.FMFTwinModel.metrics(
      pool === "chivas" || pool === "tapatio" ? "club" : pool,
      p.role,
    );
    if (
      candidates.some((candidate) => !eligible.has(candidate)) ||
      !metrics.some((m) => m.id === metric)
    )
      return null;
    const chain = next !== "x";
    if (
      chain &&
      (!/^[0-3]$/.test(next) ||
        +next >= candidates.length ||
        next === choice ||
        +nextTime <= +time)
    )
      return null;
    return {
      pool,
      anchor: p.id,
      candidates,
      metric,
      minute: +time,
      selected: candidates[+choice],
      chain,
      second: chain
        ? candidates[+next]
        : candidates.find((v) => v !== candidates[+choice]),
      secondMinute: +nextTime,
      layer: layers[layer],
    };
  }
  function shareUrl(state) {
    const url =
      location.protocol === "file:" ||
      ["localhost", "127.0.0.1"].includes(location.hostname)
        ? new URL("https://indice-mx-fmf.evms.chatgpt.site/")
        : new URL(location.href);
    url.hash = encode(state);
    return url.href;
  }
  window.FMFTwinGraphLink = { encode, decode, shareUrl };
})();
