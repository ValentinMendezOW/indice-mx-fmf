(() => {
  "use strict";
  const roles = ["GK", "DF", "MF", "FW"];
  const api = window.FMFTwinGraphModel;
  const same = (a, b) => String(a) === String(b);
  const t = (es, en) => window.IndiceI18n.t(es, en);
  const h = (v) => window.FMFClient.esc(String(v ?? ""));
  const n = (value) => Number(value).toLocaleString(window.IndiceI18n.locale);
  const role = (r) =>
    ({
      GK: t("Porteros", "Goalkeepers"),
      DF: t("Defensas", "Defenders"),
      MF: t("Medios", "Midfielders"),
      FW: t("Delanteros", "Forwards"),
    })[r] || r;
  const label = (p) =>
    ({
      fifa: t("México, Mundial 2026", "Mexico, 2026 World Cup"),
      events: t("México, Mundial 2018", "Mexico, 2018 World Cup"),
      chivas: "Guadalajara, Apertura 2026",
      tapatio: "Tapatío, Apertura 2026",
    })[p];
  let active = null;
  function dismiss() {
    active?.();
  }
  function open({
    pool,
    anchor,
    candidates = [],
    selected,
    trigger,
    onAnchor,
    onCandidate,
  }) {
    dismiss();
    const players = api.roster(pool),
      find = (id) => players.find((p) => same(p.id, id)),
      base = find(anchor);
    if (!base) return;
    let focus = find(selected) || base,
      links = [],
      pane = "roster",
      frame = null,
      closed = false;
    const matchesType = pool !== "fifa";
    const diagramLabel = matchesType
      ? t(
          "Partidos con participación de ambos",
          "Matches both players appeared in",
        )
      : t("Pases entre compañeros", "Passes between teammates");
    const surname = (p) => p.name.split(/\s+/).at(-1);
    const short = (p) =>
      players.some((q) => q !== p && surname(q) === surname(p))
        ? p.name.split(/\s+/)[0][0] + ". " + surname(p)
        : surname(p);
    const dialog = document.createElement("dialog");
    dialog.className = "sq-network";
    dialog.setAttribute("aria-labelledby", "sq-heading");
    dialog.innerHTML = `<div class="sq-header"><div><h2 id="sq-heading">${t("Red del plantel", "Squad network")}</h2><p>${label(pool)} <span>(${players.length} ${t("jugadores", "players")})</span></p></div><button type="button" data-sq-close aria-label="${t("Cerrar", "Close")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button></div>
      <div class="sq-tabs" role="group" aria-label="${t("Vistas de la red", "Network views")}"><button type="button" data-sq-pane="roster">${t("Plantel", "Squad")}</button><button type="button" data-sq-pane="person">${t("Conexiones del jugador", "Player connections")}</button></div>
      <div class="sq-body"><section class="sq-board"><div class="sq-graph-head"><h3>${diagramLabel}</h3><p data-sq-summary></p></div>
      <div class="sq-map" data-sq-map aria-label="${t("Jugadores agrupados por posición", "Players grouped by position")}"><svg data-sq-edges aria-hidden="true"></svg>
      ${roles
        .map((r) => {
          const group = players
            .filter((p) => p.role === r)
            .sort(
              (a, b) =>
                Number(a.shirt ?? a.number ?? 999) -
                Number(b.shirt ?? b.number ?? 999),
            );
          return group.length
            ? `<section class="sq-group"><h4>${role(r)} <span>${group.length}</span></h4><div class="sq-nodes">${group.map((p) => `<button type="button" data-sq-player="${h(p.id)}" class="sq-node${p.minutes ? "" : " sq-unplayed"}" aria-label="${h(p.name)}, ${h(role(p.role))}, ${n(p.minutes)} min" title="${h(p.name)}" tabindex="-1"><span>${h(p.shirt ?? p.number ?? "–")}</span><small>${h(short(p))}</small></button>`).join("")}</div></section>`
            : "";
        })
        .join("")}</div>
      <p class="sq-legend">${matchesType ? t("El grosor indica en cuántos partidos participaron ambos. Pueden haber jugado en momentos distintos.", "Thickness shows how many fixtures both appeared in. They may have played at different times.") : t("El grosor indica el total de pases en ambos sentidos con receptor identificado.", "Thickness shows total passes in both directions with an identified receiver.")} ${t("El contorno discontinuo identifica a jugadores sin minutos.", "Dashed outlines identify players with no minutes.")}</p></section><aside class="sq-person" data-sq-person aria-label="${t("Jugador enfocado", "Focused player")}"></aside></div>`;
    document.body.appendChild(dialog);
    const board = dialog.querySelector("[data-sq-map]"),
      svg = dialog.querySelector("[data-sq-edges]"),
      inspector = dialog.querySelector("[data-sq-person]");
    const buttons = [...board.querySelectorAll("[data-sq-player]")];
    const elements = new Map(buttons.map((b) => [b.dataset.sqPlayer, b]));
    function setPane(next) {
      pane = next;
      dialog.dataset.sqPane = next;
      dialog
        .querySelectorAll("[data-sq-pane]")
        .forEach((el) =>
          el.setAttribute("aria-pressed", String(next === el.dataset.sqPane)),
        );
      if (pane === "roster") queueLines();
    }
    function evidence(rows, openFirst = true) {
      return rows
        .map(({ player, relation, count }, index) => {
          const actual = matchesType
            ? relation.matches
            : relation.matches.filter((m) => m.forward || m.reverse);
          return `<details class="sq-evidence" ${openFirst && index === 0 ? "open" : ""}><summary><span>${h(player.name)}</span><b>${n(count)}</b></summary>
          ${matchesType ? "" : `<p>${n(relation.forward)} ${t("enviados", "sent")}, ${n(relation.reverse)} ${t("recibidos", "received")}.</p>`}
          <div class="sq-citations">${actual.map((m) => `<a href="${h(m.url)}" target="_blank" rel="noopener noreferrer" title="${h(m.date)}">${h(t(m.opponent.es, m.opponent.en))} <span>${h(m.date)}</span></a>`).join("")}</div>
          <button type="button" class="sq-refocus" data-sq-peer="${h(player.id)}">${t("Explorar sus conexiones", "Explore their connections")}</button></details>`;
        })
        .join("");
    }
    function render() {
      const ties = players
        .filter((p) => p !== focus)
        .map((player) => {
          const relation = api.observed(pool, focus.id, player.id);
          return {
            player,
            relation,
            count: matchesType
              ? relation.shared
              : relation.forward + relation.reverse,
          };
        })
        .filter((row) => row.count > 0)
        .sort(
          (a, b) =>
            b.count - a.count ||
            a.player.name.localeCompare(b.player.name, "es"),
        );
      links = ties.slice(0, 5);
      const neighbors = new Set(links.map((row) => String(row.player.id)));
      for (const el of buttons) {
        const id = el.dataset.sqPlayer,
          self = same(id, focus.id);
        el.setAttribute("aria-pressed", String(self));
        el.tabIndex = self ? 0 : -1;
        el.classList.toggle("sq-related", neighbors.has(id));
      }
      const summary = dialog.querySelector("[data-sq-summary]");
      summary.textContent = links.length
        ? t(
            `${links.length} de ${ties.length} conexiones de ${focus.name}.`,
            `${links.length} of ${ties.length} connections for ${focus.name}.`,
          )
        : t(
            `Sin conexiones registradas para ${focus.name}.`,
            `No recorded connections for ${focus.name}.`,
          );
      const eligible = api
        .candidates(pool, base.id)
        .some((q) => same(q.id, focus.id));
      const compared = candidates.some((id) => same(id, focus.id));
      inspector.innerHTML = `<div class="sq-person-title"><div class="sq-number">${h(focus.shirt ?? focus.number ?? "–")}</div><div><h3>${h(focus.name)}</h3><p>${n(focus.minutes)} ${t("minutos observados", "observed minutes")}</p></div></div>
        <div class="sq-actions"><button type="button" data-sq-candidate ${eligible ? "" : "disabled"}>${compared ? t("Ver comparación", "View comparison") : t("Comparar con el titular", "Compare with starter")}</button><button type="button" data-sq-anchor ${focus === base ? "disabled" : ""}>${focus === base ? t("Titular de referencia", "Reference starter") : t("Usar como titular", "Use as starter")}</button></div>
        ${!eligible && focus !== base ? `<p class="sq-hint">${t("Porteros y jugadores de campo se simulan por separado.", "Goalkeepers and outfield players use separate substitution scenarios.")}</p>` : ""}
        ${links.length ? `<h4>${t("Conexiones mostradas", "Connections shown")}</h4>${evidence(links)}${ties.length > links.length ? `<details class="sq-remaining"><summary>${t("Ver las demás conexiones", "Show remaining connections")} (${ties.length - links.length})</summary>${evidence(ties.slice(links.length), false)}</details>` : ""}` : `<p class="sq-hint">${focus.minutes === 0 ? t("El jugador figura en el registro sin minutos de juego.", "The player is listed with no playing minutes.") : t("La fuente no acredita una conexión entre este jugador y sus compañeros en el corte.", "The source does not establish a teammate connection for this player in the sample.")}</p>`}`;
      queueLines();
    }
    function drawLines() {
      if (closed || !board.clientWidth) return;
      const bounds = board.getBoundingClientRect();
      const center = (p) => {
        const r = elements
          .get(String(p.id))
          .querySelector("span")
          .getBoundingClientRect();
        return {
          x: r.x - bounds.x + r.width / 2,
          y: r.y - bounds.y + r.height / 2,
        };
      };
      const start = center(focus);
      const centers = new Map(players.map((p) => [p.id, center(p)]));
      svg.setAttribute("viewBox", `0 0 ${bounds.width} ${bounds.height}`);
      svg.innerHTML = links
        .map(({ player, count }, i) => {
          const end = center(player),
            dx = end.x - start.x,
            dy = end.y - start.y,
            l = Math.hypot(dx, dy) || 1;
          // Choose a curve through the available space. Crossing an unrelated shirt can
          // suggest a recorded connection to that player, even with the line drawn underneath.
          const others = players
            .filter((p) => p !== focus && p !== player)
            .map((p) => centers.get(p.id));
          let best = Infinity,
            x,
            y;
          const steps = Math.max(8, Math.ceil(l / 8));
          for (const offset of [
            0, -20, 20, -38, 38, -58, 58, -82, 82, -115, 115, -155, 155,
          ]) {
            const cx = (start.x + end.x) / 2 - (dy * offset) / l,
              cy = (start.y + end.y) / 2 + (dx * offset) / l;
            let cost = Math.abs(offset);
            for (let j = 1; j < steps; j++) {
              const f = j / steps,
                u = 1 - f;
              const px = u * u * start.x + 2 * u * f * cx + f * f * end.x,
                py = u * u * start.y + 2 * u * f * cy + f * f * end.y;
              if (
                px < 3 ||
                px > bounds.width - 3 ||
                py < 2 ||
                py > bounds.height - 2
              )
                cost += 1800;
              for (const other of others) {
                if (Math.abs(px - other.x) < 18 && Math.abs(py - other.y) < 17)
                  cost += 900;
                else if (
                  Math.abs(px - other.x) < 22 &&
                  py > other.y + 13 &&
                  py < other.y + 31
                )
                  cost += 32;
              }
            }
            if (cost < best) {
              best = cost;
              x = cx;
              y = cy;
            }
          }
          return `<path d="M${start.x} ${start.y}Q${x} ${y} ${end.x} ${end.y}" stroke-width="${1.4 + (4.8 * count) / links[0].count}" stroke="${i === 0 ? "#f3c977" : "#77ad9b"}" opacity="${i === 0 ? 0.85 : 0.8}"/>`;
        })
        .join("");
    }
    function queueLines() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = null;
        drawLines();
      });
    }
    const observer = new ResizeObserver(queueLines);
    function remove(restoreFocus = true) {
      if (closed) return;
      closed = true;
      active = null;
      observer.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
      dialog.close();
      dialog.remove();
      if (restoreFocus && trigger?.isConnected)
        trigger.focus({ preventScroll: true });
    }
    function select(id, fromInspector = false) {
      const next = find(id);
      if (!next) return;
      focus = next;
      render();
      if (fromInspector) {
        dialog.querySelector("[data-sq-person] h3").tabIndex = -1;
        dialog
          .querySelector("[data-sq-person] h3")
          .focus({ preventScroll: true });
      }
    }
    dialog.addEventListener("click", (event) => {
      const b = event.target.closest("button");
      if (!b) {
        if (event.target === dialog) {
          const r = dialog.getBoundingClientRect();
          if (
            event.clientX < r.left ||
            event.clientX > r.right ||
            event.clientY < r.top ||
            event.clientY > r.bottom
          )
            remove();
        }
        return;
      }
      if (b.hasAttribute("data-sq-close")) remove();
      else if (b.hasAttribute("data-sq-pane")) {
        setPane(b.dataset.sqPane);
        dialog.scrollTop = 0;
      } else if (b.hasAttribute("data-sq-player")) select(b.dataset.sqPlayer);
      else if (b.hasAttribute("data-sq-peer")) select(b.dataset.sqPeer, true);
      else if (b.hasAttribute("data-sq-anchor")) {
        remove();
        onAnchor?.(focus.id);
      } else if (b.hasAttribute("data-sq-candidate")) {
        remove();
        onCandidate?.(focus.id);
      }
    });
    dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      remove();
    });
    dialog.addEventListener("close", () => remove());
    board.addEventListener("keydown", (event) => {
      const current = event.target.closest("[data-sq-player]");
      if (!current) return;
      const dirs = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      };
      const d = dirs[event.key];
      if (!d) return;
      event.preventDefault();
      const r = current.getBoundingClientRect();
      const options = buttons
        .filter((b) => b !== current)
        .map((b) => {
          const v = b.getBoundingClientRect(),
            x = v.x + v.width / 2 - r.x - r.width / 2,
            y = v.y + v.height / 2 - r.y - r.height / 2;
          const along = x * d[0] + y * d[1],
            across = Math.abs(x * d[1] - y * d[0]);
          return { b, along, score: along + across * 2.5 };
        })
        .filter((e) => e.along > 3)
        .sort((a, b) => a.score - b.score);
      if (options.length) {
        select(options[0].b.dataset.sqPlayer);
        options[0].b.focus();
      }
    });
    active = remove;
    dialog.showModal();
    setPane(pane);
    render();
    observer.observe(board);
    elements.get(String(focus.id))?.focus({ preventScroll: true });
    return remove;
  }
  window.FMFTwinSquadNetwork = { open, dismiss };
})();
