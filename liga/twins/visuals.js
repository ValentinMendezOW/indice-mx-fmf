(() => {
  "use strict";
  const { t, esc } = window.FMFClient;
  const fmt = (v, places = 0) =>
    v == null
      ? "—"
      : Number(v).toLocaleString(window.IndiceI18n.locale, {
          maximumFractionDigits: places,
        });
  const svg = (viewBox, label, content, stretch = false) =>
    `<svg viewBox="${viewBox}" preserveAspectRatio="${stretch ? "none" : "xMidYMid meet"}" role="img" aria-label="${esc(label)}">${content}</svg>`;
  const empty = (label) => `<div class="tw-vacant">${label}</div>`;
  function network(players, selected, match, incoming) {
    function links(p) {
      return (
        (match ? p.matches.find((m) => String(m.id) === String(match)) : p)
          ?.links || []
      );
    }
    const outgoing = links(selected);
    const connections = players
      .map((p) => ({
        p,
        count: incoming
          ? links(p).find(([id]) => String(id) === String(selected.id))?.[1] ||
            0
          : outgoing.find(([id]) => String(id) === String(p.id))?.[1] || 0,
      }))
      .filter((r) => r.count > 0)
      .sort((a, b) => b.count - a.count);
    if (!connections.length)
      return empty(
        t(
          "Sin conexiones registradas en este corte.",
          "No passing connections recorded in this sample.",
        ),
      );
    const top = connections.slice(0, 6),
      height = top.length * 36,
      center = height / 2;
    const total = connections.reduce((n, r) => n + r.count, 0);
    const max = top[0].count;
    const bands = top
      .map(({ count }, i) => {
        const y = i * 36 + 18,
          width = 1.7 + (10 * count) / max;
        return `<path d="M31 ${center} C95 ${center},110 ${y},190 ${y}" fill="none" stroke="${i === 0 ? "#ffcd66" : "#78c8af"}" stroke-width="${width}" opacity="${i === 0 ? 1 : 0.77}"/>
        <path d="${incoming ? `M41 ${center}l6 -4v8z` : `M190 ${y}l-6 -4v8z`}" fill="${i === 0 ? "#ffdc90" : "#b5e2ca"}"/>`;
      })
      .join("");
    const graphic = svg(
      `0 0 194 ${height}`,
      t(
        "Grosor proporcional al número de pases registrados",
        "Thickness scales with recorded passes",
      ),
      `${bands}<circle cx="23" cy="${center}" r="16" fill="#f4c667"/><text x="23" y="${center + 5}" text-anchor="middle" fill="#102e2d" font-size="15" font-weight="700">${esc(selected.shirt || "")}</text>`,
      true,
    );
    return `<div class="tw-network"><div class="tw-wires">${graphic}</div><div class="tw-partners">${top.map(({ p, count }) => `<button type="button" data-target="${esc(p.id)}" title="${esc(t("Ver perfil de ", "View profile for ") + p.name)}"><span>${esc(p.name)}</span><b>${fmt(count)}</b></button>`).join("")}</div></div><div class="tw-key">${fmt(total)} ${t(incoming ? "pases recibidos de" : "pases enviados a", incoming ? "passes received from" : "passes sent to")} ${connections.length} ${t("compañeros", "teammates")}. ${t("Se muestran las conexiones más frecuentes.", "Most frequent links shown.")}</div>`;
  }
  const kinds = {
    pass: ["Pase", "Pass"],
    duel: ["Duelo", "Duel"],
    shot: ["Remate", "Shot"],
    save: ["Acción de portero", "Keeper action"],
    carry: ["Conducción", "Carry"],
    restart: ["Reanudación", "Restart"],
    other: ["Otra acción", "Other action"],
  };
  function spatial(events, index) {
    const xy = (x, y) => [16 + x * 4.4, 12 + y * 2.58];
    const point = (x, y) => xy(x, y).join(" ");
    const field =
      '<g fill="none" stroke="#749b8d" stroke-width="1.2"><rect x="16" y="12" width="440" height="258"/><path d="M236 12v258M16 58h69v164H16m440-164h-69v164h69M16 105h28v72H16m440-72h-28v72h28"/><circle cx="236" cy="141" r="35"/></g>';
    const e = events[index],
      marks = events
        .map((r, i) =>
          r[3] == null || r[4] == null
            ? ""
            : `<circle cx="${xy(r[3], r[4])[0]}" cy="${xy(r[3], r[4])[1]}" r="${i === index ? 4.8 : 2.5}" fill="${i === index ? "#ffd278" : "#9bd6bd"}" opacity="${i === index ? 1 : 0.53}"/>`,
        )
        .join("");
    let line = "";
    if (e && e[3] != null && e[4] != null && e[5] != null && e[6] != null)
      line = `<path d="M${point(e[3], e[4])} L${point(e[5], e[6])}" stroke="#ffd278" stroke-width="2.4" fill="none" marker-end="url(#tw-pass-tip)"/>`;
    const tip =
      '<defs><marker id="tw-pass-tip" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0 6 3 0 6Z" fill="#ffd278"/></marker></defs>';
    const clock = e
      ? `${t(e[1] + "T", "H" + e[1])} ${Math.floor(e[2] / 60)}:${String(Math.floor(e[2]) % 60).padStart(2, "0")}`
      : "—";
    return `<div class="tw-field">${svg("0 0 472 282", t("Ubicaciones observadas de las acciones del jugador", "Recorded locations of the player’s actions"), tip + field + marks + line)}</div>
      ${e ? `<div class="tw-replay"><button type="button" data-play></button><label><span>${esc(t(...(kinds[e[7]] || kinds.other)))} (${clock})</span><input type="range" data-event min="0" max="${events.length - 1}" value="${index}" aria-label="${t("Acción seleccionada", "Selected action")}"></label><b>${index + 1}/${events.length}</b></div>` : empty(t("Sin acciones registradas en este partido.", "No actions recorded in this match."))}`;
  }
  function appearances(matches, ledger) {
    const bars = matches
      .map((m) => {
        const log = ledger.find((r) => String(r.id) === String(m.id)),
          mins = log?.minutes ?? 0;
        const opp =
          typeof m.opponent === "object"
            ? t(m.opponent.es, m.opponent.en)
            : m.opponent;
        const title = `${m.date}  ${opp || ""} (${fmt(mins)} min)`;
        return `<button type="button" class="tw-appearance" data-log="${esc(m.id)}" aria-label="${esc(title)}" title="${esc(title)}"><i style="height:${Math.max(3, Math.min(100, (mins * 100) / 90))}%;background:${log?.status === "starter" ? "#8ac9b3" : log?.status === "sub" ? "#f5c56d" : "#617b70"}"></i></button>`;
      })
      .join("");
    return `<div class="tw-barplot"><div class="tw-yaxis"><span>90′</span><span>45′</span><span>0′</span></div><div class="tw-bars" style="--count:${matches.length}">${bars}</div></div><div class="tw-bar-ends"><span>${esc(matches[0]?.date || "")}</span><span>${esc(matches.at(-1)?.date || "")}</span></div><div class="tw-key"><b class="tw-swatch mint"></b>${t("Titular", "Starter")}<b class="tw-swatch gold"></b>${t("Relevo", "Substitute")}<b class="tw-swatch gray"></b>${t("Sin minutos", "No minutes")}</div>`;
  }
  function histogram(r) {
    const high = Math.max(r.baseline.p90, r.rotation.p90, 1);
    const max = Math.min(
      Math.max(...r.distribution.map((b) => b.value), 1),
      Math.ceil(high * 1.35 + 2),
    );
    const left = 23,
      right = 366,
      bottom = 96,
      top = 12;
    const points = r.distribution.filter((b) => b.value < max);
    const tail = r.distribution.filter((b) => b.value >= max);
    points.push({
      value: max,
      baseline: tail.reduce((n, b) => n + b.baseline, 0),
      rotation: tail.reduce((n, b) => n + b.rotation, 0),
    });
    const peak = Math.max(
      0.001,
      ...points.flatMap((b) => [b.baseline, b.rotation]),
    );
    const x = (i) => left + ((right - left) * i) / (max + 1),
      y = (p) => bottom - ((bottom - top) * p) / peak;
    function area(key, col, dash) {
      const map = new Map(points.map((b) => [b.value, b[key]]));
      let path = `M${left} ${bottom}`;
      for (let i = 0; i <= max; i++)
        path += ` V${y(map.get(i) || 0)} H${x(i + 1)}`;
      return `<path d="${path} V${bottom} Z" fill="${col}" opacity=".11"/><path d="${path} V${bottom}" fill="none" stroke="${col}" stroke-width="2.5" ${dash ? 'stroke-dasharray="5 2"' : ""}/>`;
    }
    return svg(
      "0 0 383 120",
      t(
        "Distribución simulada del total por partido",
        "Simulated distribution of total per match",
      ),
      `<path d="M${left} ${bottom}H${right}" stroke="#a4b5ab"/>${area("baseline", "#835b16", true)}${area("rotation", "#00786c", false)}<g fill="#425955" font-size="11"><text x="${left}" y="114">0</text><text x="${x(Math.round(max / 2))}" y="114">${Math.round(max / 2)}</text><text x="${right}" y="114" text-anchor="end">${max}${tail.some((b) => b.value > max) ? "+" : ""}</text><text x="${left}" y="10">${fmt(peak * 100, 1)}%</text></g>`,
    );
  }
  function trajectory(r) {
    const left = 25,
      right = 360,
      top = 13,
      bottom = 92;
    const max = Math.max(0.1, r.baseline.mean, r.rotation.mean) * 1.12;
    const x = (m) => left + ((right - left) * m) / 90,
      y = (v) => bottom - ((bottom - top) * v) / max;
    const line = (key) =>
      r.trace
        .map((v, i) => (i ? "L" : "M") + x(v.minute) + " " + y(v[key]))
        .join(" ");
    const sw = x(r.minute);
    return svg(
      "0 0 383 120",
      t("Media acumulada por minuto", "Cumulative mean by minute"),
      `<path d="M${left} ${top}V${bottom}H${right}" fill="none" stroke="#a4b5ab"/><path d="M${sw} ${top}V${bottom}" stroke="#78897a" stroke-dasharray="2 4"/><path d="${line("rotation")}" stroke="#00786c" stroke-width="3" fill="none"/><path d="${line("baseline")}" stroke="#835b16" stroke-width="2" stroke-dasharray="5 3" fill="none"/><g fill="#425955" font-size="11"><text x="${left}" y="111">0′</text><text x="${x(45)}" y="111">45′</text><text x="${right}" y="111" text-anchor="end">90′</text><text x="${left + 3}" y="12">${fmt(max, 1)}</text></g>`,
    );
  }
  window.FMFTwinVisuals = {
    network,
    spatial,
    appearances,
    histogram,
    trajectory,
    fmt,
  };
})();
