/* Workbench for packaging past Liga MX fixtures under a hypothetical rights agreement. */
(() => {
  "use strict";

  const prices = window.LigaCommercial.financeDefaults;
  const fmt = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 0 });
  const inputAmount = new Intl.NumberFormat("es-MX", {
    maximumFractionDigits: 6,
  });
  const decimal = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 1 });
  const num = (value) => (Number.isFinite(value) ? fmt.format(value) : "—");
  const mxn = (value) =>
    Number.isFinite(value)
      ? (value < 0 ? "−$" : "$") + num(Math.abs(value))
      : "—";
  const club = (id) => window.LIGA_DATA.clubs[id]?.name || id;
  const tournament = (id) =>
    window.LIGA_HOLDOUT.sources.find((s) => s.id === id)?.label ||
    "Tres torneos";
  const esc = (v) => window.LigaNav.esc(v);
  const date = (d) =>
    new Date(d + "T12:00:00Z")
      .toLocaleDateString("es-MX", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
      .replaceAll(".", "");
  const title = (g) => club(g.home) + " – " + club(g.away);
  const option = (value, label) =>
    '<option value="' + esc(value) + '">' + esc(label) + "</option>";
  const csvEscape = (value) =>
    '"' + String(value ?? "").replaceAll('"', '""') + '"';
  const amount = (basket) =>
    Number.isFinite(basket.totalAttendance)
      ? num(basket.totalAttendance)
      : num(basket.knownAttendance) + " parciales";

  function cumulative(basket) {
    let sum = 0;
    let complete = true;
    return [
      0,
      ...basket.fixtures.map((g) => {
        if (!Number.isInteger(g.attendance)) complete = false;
        if (complete) sum += g.attendance;
        return complete ? sum : null;
      }),
    ];
  }

  function mount(root) {
    const model = window.LigaCommercial;
    let selection = { ...model.defaults };
    let inputs = { ...prices };
    let plan = null,
      basket = null,
      selected = "",
      policy = "preseason",
      edited = false;
    let priceValid = true,
      eligibleHosts = null;
    let chart = null,
      observer = null;
    const q = (name) => root.querySelector('[data-co="' + name + '"]');
    let comparison = "baseline";
    const referenceBasket = () => plan[comparison] || plan.baseline;
    const referenceLabel = () =>
      comparison === "hostOnly" ? "Historial del local" : "Orden de calendario";
    const stateLabel = () =>
      edited
        ? "Paquete editado"
        : policy === "preseason"
          ? "Plan de pretemporada"
          : "Máximo observado";
    const allHosts = () =>
      [
        ...new Set(
          window.LIGA_HOLDOUT.matches
            .filter(
              (g) =>
                !selection.tournament || g.tournament === selection.tournament,
            )
            .map((g) => g.home),
        ),
      ].sort((a, b) => club(a).localeCompare(club(b), "es"));
    const byId = (id) => basket?.fixtures.find((g) => g.id === id);
    root.innerHTML = `
      <section class="co-workbench" aria-label="Planificación comercial">
        <div class="co-controls">
          <label>Torneo<select data-co="tour"></select></label>
          <label>Activaciones<select data-co="slots"></select></label>
          <label>Mínimo de clubes locales<select data-co="minHosts"></select></label>
          <label>Máximo por club<select data-co="maxPerHost"></select></label>
          <button type="button" data-co-action="hosts" data-co="host-button">Clubes del escenario</button>
        </div>
        <dialog class="mx-dialog co-dialog" data-co="dialog"><header><div><div class="eyebrow">Inventario supuesto</div><h2>Clubes incluidos</h2></div><button data-close aria-label="Cerrar">×</button></header>
          <p>Incluye los clubes cuyo inventario quieras probar. La propuesta comercial requiere autorización del titular de cada derecho.</p>
          <div class="co-hosts" data-co="hosts"></div>
          <div class="co-dialog-actions"><button type="button" data-co-action="all-hosts">Marcar todos</button><button type="button" data-co-action="apply-hosts">Aplicar selección</button></div>
        </dialog>
        <div data-co="empty" class="co-empty" hidden></div>
        <div data-co="analysis">
          <div class="co-grid">
            <section class="co-figure">
              <div class="co-figure-head"><div><div class="eyebrow">Entrega del paquete</div><h2>Entradas por activación</h2></div>
                <div class="co-modes"><button type="button" data-co-policy="preseason">Pretemporada</button><button type="button" data-co-policy="best">Máximo observado</button></div>
              </div>
              <p data-co="caption" class="co-caption"></p>
              <div class="co-vitals">
                <div><span><i class="co-teal"></i><span data-co="name"></span></span><b data-co="volume"></b></div>
                <div><span><i class="co-gold"></i><select data-co="benchmark" aria-label="Política de comparación"><option value="baseline">Orden de calendario</option><option value="hostOnly">Historial del local</option></select></span><b data-co="reference"></b></div>
                <div><span>Clubes locales del plan</span><b data-co="host-count"></b></div>
              </div>
              <div class="co-plot" data-co="plot" role="img" aria-label="Entradas acumuladas por activación del plan y del paquete por orden de calendario"></div>
              <p class="co-delta" data-co="delta"></p>
            </section>
            <aside class="co-finance">
              <div class="eyebrow">Supuestos editables · MXN</div>
              <h2>Cuenta del operador</h2>
              <div class="co-ledger">
                <label><span>Precio al patrocinador</span><span><i>$</i><input data-co-price="fee" type="number" min="0" step="any" aria-label="Precio del paquete al patrocinador en pesos"></span></label>
                <label><span>Participación del operador</span><span><i>%</i><input data-co-price="sharePct" type="number" min="0" max="100" step="any" aria-label="Porcentaje del precio que retiene el operador"></span></label>
                <label><span>Costo por activación</span><span><i>$</i><input data-co-price="perFixture" type="number" min="0" step="any" aria-label="Costo por activación en pesos"></span></label>
                <label><span>Costos fijos del paquete</span><span><i>$</i><input data-co-price="fixed" type="number" min="0" step="any" aria-label="Costos fijos del paquete en pesos"></span></label>
                <label><span>Derechos adicionales</span><span><i>$</i><input data-co-price="rights" type="number" min="0" step="any" aria-label="Costo total adicional de derechos en pesos"></span></label>
              </div>
              <p class="co-invalid" data-co="invalid" role="status"></p>
              <div class="co-subtotal"><span>Ingreso retenido<b data-co="revenue"></b></span><span>Costo total<b data-co="cost"></b></span></div>
              <div class="co-profit"><span>Contribución antes de impuestos</span><strong data-co="profit"></strong></div>
              <div class="co-breakeven"><span>Precio mínimo para cubrir costos</span><b data-co="break-even"></b></div>
              <button type="button" class="co-reset-price" data-co-action="reset-price">Restablecer supuestos del ejemplo</button>
            </aside>
          </div>
          <div class="co-explain"><strong>Decisión comercial</strong><span data-co="decision"></span></div>
          <section class="co-fixtures">
            <div class="co-list-head"><div><div class="eyebrow">Inventario del escenario</div><h2>Partidos del paquete</h2></div><button type="button" data-co-action="csv">Descargar propuesta CSV ↓</button></div>
            <div class="co-split"><div class="co-table-wrap"><table><thead><tr><th>Activación</th><th>Partido</th><th>Entradas</th></tr></thead><tbody data-co="rows"></tbody></table></div>
            <article class="co-ticket">
              <div class="co-ticket-head"><span class="eyebrow">Activación seleccionada</span><b data-co="ordinal"></b></div>
              <h3 data-co="fixture"></h3><p data-co="site"></p>
              <div class="co-fixture-numbers"><span>Entradas registradas<b data-co="attendance"></b></span><span>Estimación previa<b data-co="forecast"></b></span></div>
              <a data-co="report" target="_blank" rel="noopener noreferrer">Ver informe arbitral ↗</a>
              <div class="co-change"><label for="co-replacement">Sustituir esta activación por</label><select id="co-replacement" data-co="replacement"></select>
                <button type="button" data-co-action="swap">Recalcular con este partido →</button></div>
              <div class="co-swap-note" data-co="swap-note" aria-live="polite"></div>
            </article></div>
          </section>
          <details class="co-method"><summary>Método, fuentes y validación comercial</summary>
            <div data-co="method"></div>
            <p>Las entradas agregadas cuentan asistencias por partido. La misma persona puede asistir varias veces. Para negociar, el operador necesita acreditar derechos por club, aprobar entregables con el patrocinador y presupuestar costos reales. Para evaluar ingresos, registra el importe efectivamente cobrado y la participación contractual. Para evaluar entrega y conversión, registra ubicaciones ejecutadas, códigos canjeados o ventas atribuidas según el contrato.</p>
            <p>Los importes y el reparto inicial son supuestos de trabajo. La contribución resta costos de activación, costos fijos y derechos adicionales al ingreso retenido por quien opera el paquete. Una mayor asistencia con el mismo precio conserva la contribución económica del escenario.</p>
          </details>
        </div>
      </section>`;
    const numericOptions = (values) => values.map((n) => option(n, n)).join("");
    q("tour").innerHTML =
      window.LIGA_HOLDOUT.sources
        .slice()
        .reverse()
        .map((s) => option(s.id, s.label))
        .join("") + option("", "Tres torneos");
    q("slots").innerHTML = numericOptions([2, 3, 4, 5, 6, 7, 8, 9, 10, 12]);
    q("minHosts").innerHTML = numericOptions([1, 2, 3, 4, 5, 6, 7, 8]);
    q("maxPerHost").innerHTML = numericOptions([1, 2, 3, 4, 5, 6]);
    q("tour").value = selection.tournament;
    for (const k of ["slots", "minHosts", "maxPerHost"])
      q(k).value = selection[k];
    for (const field of root.querySelectorAll("[data-co-price]")) {
      const display = document.createElement("span");
      display.className = "co-formatted";
      display.setAttribute("aria-hidden", "true");
      field.after(display);
    }
    function resetInputs() {
      inputs = { ...prices };
      for (const field of root.querySelectorAll("[data-co-price]"))
        field.value = inputs[field.dataset.coPrice];
      priceValid = true;
    }
    function finance() {
      const fields = [...root.querySelectorAll("[data-co-price]")];
      priceValid = fields.every(
        (field) =>
          field.value.trim() !== "" &&
          field.checkValidity() &&
          Number.isFinite(field.valueAsNumber),
      );
      fields.forEach((field) => {
        field.nextElementSibling.textContent = Number.isFinite(
          field.valueAsNumber,
        )
          ? inputAmount.format(field.valueAsNumber)
          : "—";
        field.setAttribute(
          "aria-invalid",
          String(!field.checkValidity() || field.value === ""),
        );
      });
      root.querySelector('[data-co-action="csv"]').disabled = !priceValid;
      q("invalid").textContent = priceValid
        ? ""
        : "Escribe montos desde cero y una participación entre 0 y 100%.";
      const values =
        priceValid && basket ? model.finance(basket, inputs) : null;
      q("revenue").textContent = mxn(values?.operatorRevenue);
      q("cost").textContent = mxn(values?.totalCost);
      q("profit").textContent = mxn(values?.contribution);
      q("profit").classList.toggle(
        "co-negative",
        values && values.contribution < 0,
      );
      q("break-even").textContent =
        values && values.breakEvenFee === null
          ? "Sin equilibrio al 0%"
          : mxn(
              Number.isFinite(values?.breakEvenFee)
                ? Math.ceil(values.breakEvenFee)
                : null,
            );
      return values;
    }
    function decision() {
      const values = finance();
      const n = basket?.fixtures.length || 0;
      const minimum = Number.isFinite(values?.breakEvenFee)
        ? mxn(Math.ceil(values.breakEvenFee))
        : null;
      q("decision").textContent = minimum
        ? "A esta participación, el operador necesita cotizar al menos " +
          minimum +
          " por " +
          n +
          " activaciones. La FMF solo captaría la parte que establezca el contrato sobre derechos autorizados."
        : "Para cotizar el paquete, define el precio, los costos y la participación que corresponde al operador.";
    }
    function drawChart() {
      if (!basket || !chart) return;
      const stage = basket.fixtures.findIndex((g) => g.id === selected) + 1;
      const selectedNames = [stateLabel(), referenceLabel()];
      const series = [basket, referenceBasket()].map((b, i) => {
        const color = i ? "#a67319" : "#007c70";
        return {
          name: selectedNames[i],
          type: "line",
          data: cumulative(b).map((value, index) => {
            if (i || index !== stage || value === null) return value;
            const g = b.fixtures[index - 1];
            const short = window.LIGA_DATA.clubs[g.home]?.short || g.home;
            return {
              value,
              symbolSize: 10,
              label: {
                show: true,
                position: index === b.fixtures.length ? "left" : "top",
                color: "#285347",
                fontFamily: "DM Sans",
                fontSize: 10,
                fontWeight: 600,
                backgroundColor: "#f5f6ed",
                padding: [2, 4],
                formatter: short + " · " + num(g.attendance),
              },
            };
          }),
          symbol: i ? "diamond" : "circle",
          symbolSize: 7,
          showSymbol: true,
          smooth: false,
          connectNulls: false,
          lineStyle: { type: i ? "dashed" : "solid", width: i ? 2 : 3, color },
          itemStyle: { color, borderColor: "#fafaf2", borderWidth: 1 },
          areaStyle: i ? undefined : { color: "#d9e8dc", opacity: 0.55 },
          markLine: i
            ? undefined
            : {
                silent: true,
                symbol: "none",
                lineStyle: { width: 1, color: "#5a6c62", type: "dotted" },
                label: { show: false },
                data: [{ xAxis: stage }],
              },
        };
      });
      chart.setOption(
        {
          animation: false,
          grid: { left: 45, right: 16, top: 16, bottom: 31 },
          textStyle: { fontFamily: "DM Sans" },
          tooltip: {
            trigger: "axis",
            confine: true,
            transitionDuration: 0,
            backgroundColor: "#fcfbf6",
            borderColor: "#879e8e",
            axisPointer: {
              type: "line",
              lineStyle: { color: "#8b9e92", type: "dashed" },
            },
            formatter: (arr) => {
              const i = Number(arr[0]?.axisValue);
              if (!i) return "Antes de la primera activación";
              const g = basket.fixtures[i - 1],
                r = referenceBasket().fixtures[i - 1];
              return (
                "<b>Activación " +
                i +
                "</b><br>" +
                esc(title(g)) +
                ": " +
                (g.attendance == null
                  ? "Sin cifra"
                  : num(g.attendance) + " entradas") +
                "<br>" +
                esc(referenceLabel()) +
                " · " +
                esc(title(r)) +
                ": " +
                (r.attendance == null ? "Sin cifra" : num(r.attendance))
              );
            },
          },
          xAxis: {
            type: "category",
            boundaryGap: false,
            data: Array.from(
              { length: basket.fixtures.length + 1 },
              (_, i) => i,
            ),
            axisLine: { lineStyle: { color: "#9aafa1" } },
            axisTick: { show: false },
            axisLabel: {
              color: "#496358",
              fontSize: 10,
              formatter: (n) => {
                const index = Number(n);
                if (!index) return "Inicio";
                const id = basket.fixtures[index - 1].home;
                const short = window.LIGA_DATA.clubs[id]?.short || id;
                return q("plot").clientWidth > 450 &&
                  basket.fixtures.length < 10
                  ? "A" + index + " · " + short
                  : "A" + index;
              },
            },
          },
          yAxis: {
            type: "value",
            min: 0,
            splitNumber: 4,
            axisLabel: {
              color: "#56695e",
              fontSize: 10,
              formatter: (v) => (v === 0 ? "0" : num(v / 1000) + " mil"),
            },
            splitLine: { lineStyle: { type: "dashed", color: "#d3ded1" } },
          },
          series,
        },
        true,
      );
    }

    function renderSelected() {
      const index = basket.fixtures.findIndex((g) => g.id === selected),
        g = basket.fixtures[index];
      if (!g) return;
      q("ordinal").textContent =
        String(index + 1).padStart(2, "0") +
        " / " +
        String(basket.fixtures.length).padStart(2, "0");
      q("fixture").textContent = title(g);
      q("site").textContent = date(g.date) + " · " + g.venue + " · J" + g.round;
      q("attendance").textContent =
        g.attendance == null ? "Sin cifra" : num(g.attendance);
      const projected = plan.forecastMeta?.projections?.[g.id];
      q("forecast").textContent = Number.isFinite(projected)
        ? num(projected)
        : "Sin historial";
      q("report").href = g.report;
      q("report").hidden = !g.report;
      const changes = model.alternatives(plan, basket, selected);
      const sorter =
        policy === "preseason" && plan.forecastMeta.available
          ? (a, b) =>
              (plan.forecastMeta.projections[b.id] ?? -1) -
                (plan.forecastMeta.projections[a.id] ?? -1) ||
              a.date.localeCompare(b.date)
          : (a, b) =>
              (b.attendance ?? -1) - (a.attendance ?? -1) ||
              a.date.localeCompare(b.date);
      const alternatives = [...changes].sort(sorter);
      q("replacement").innerHTML = alternatives.length
        ? alternatives
            .map((r) =>
              option(r.id, title(r) + " · J" + r.round + " · " + date(r.date)),
            )
            .join("")
        : option("", "Sin reemplazo factible");
      q("replacement").disabled = !alternatives.length;
      root.querySelector('[data-co-action="swap"]').disabled =
        !alternatives.length;
      root
        .querySelectorAll("[data-co-game]")
        .forEach((b) =>
          b.setAttribute("aria-pressed", String(b.dataset.coGame === selected)),
        );
      drawChart();
    }
    function render() {
      const pre = plan.forecastMeta?.available && plan.preseason;
      root.querySelector('[data-co-policy="preseason"]').disabled = !pre;
      root.querySelector('[data-co-policy="best"]').disabled = !plan.best;
      root
        .querySelectorAll("[data-co-policy]")
        .forEach((b) =>
          b.setAttribute(
            "aria-pressed",
            String(b.dataset.coPolicy === policy && !edited),
          ),
        );
      q("host-button").textContent =
        (eligibleHosts === null
          ? "Clubes del escenario"
          : eligibleHosts.length + " clubes incluidos") + " ▾";
      q("empty").hidden = Boolean(basket);
      q("analysis").hidden = !basket;
      if (!basket) {
        q("empty").innerHTML =
          "<h2>El inventario disponible no cubre este paquete</h2><p>" +
          esc(
            plan.reason ||
              "Reduce el mínimo de clubes, aumenta las activaciones o incluye más clubes en el escenario.",
          ) +
          "</p>";
        return;
      }
      if (!byId(selected)) selected = basket.fixtures[0].id;
      q("caption").textContent =
        policy === "preseason" && !edited
          ? "Antes del torneo se estimaron " +
            num(basket.projectedAttendance) +
            " entradas con " +
            num(plan.forecastMeta.trainingCount) +
            " partidos previos. Las curvas muestran la entrega registrada."
          : edited
            ? "Paquete con sustituciones manuales. Las curvas muestran asistencia registrada por cada activación."
            : "Selección retrospectiva con la asistencia final conocida. Es el techo observado para estas restricciones.";
      q("name").textContent = stateLabel();
      q("volume").textContent = amount(basket);
      q("reference").textContent = amount(referenceBasket());
      q("host-count").textContent = num(basket.hostCount);
      let deltaText =
        "La comparación requiere una cifra publicada en cada partido seleccionado.";
      if (
        Number.isFinite(basket.totalAttendance) &&
        Number.isFinite(referenceBasket().totalAttendance)
      ) {
        const diff = basket.totalAttendance - referenceBasket().totalAttendance;
        deltaText =
          num(Math.abs(diff)) +
          " entradas " +
          (diff >= 0 ? "más" : "menos") +
          " respecto a la política «" +
          referenceLabel() +
          "», con " +
          basket.fixtures.length +
          " activaciones y los mismos costos.";
      }
      q("delta").textContent = deltaText;
      const rows = basket.fixtures.map(
        (g, i) =>
          '<tr><td><button data-co-game="' +
          esc(g.id) +
          '" aria-label="Inspeccionar ' +
          esc(title(g)) +
          '">' +
          String(i + 1).padStart(2, "0") +
          " ↗</button></td><td><b>" +
          esc(title(g)) +
          "</b><small>" +
          esc(date(g.date)) +
          " · " +
          esc(g.venue) +
          "</small></td><td>" +
          num(g.attendance) +
          "</td></tr>",
      );
      q("rows").innerHTML = rows.join("");
      q("method").innerHTML =
        "<p>" +
        esc(tournament(selection.tournament)) +
        " · " +
        num(plan.scopeCount) +
        " fichas elegibles antes de excluir partidos, con " +
        num(plan.missingAttendance) +
        " sin asistencia publicada. La simulación usa los cruces del torneo y las fechas en las que se jugaron. Para una cotización real, Comercial necesita el calendario vigente y el inventario autorizado en esa fecha. El paquete por calendario elige la combinación factible más temprana. La referencia «Historial del local» usa la asistencia previa del anfitrión sin ajuste por visitante. Ambos paquetes cumplen el mismo número de activaciones, mínimo de clubes locales y máximo por club. Un partido a puerta cerrada aporta cero entradas. Una cifra ausente deja incompleto el total.</p>" +
        (pre
          ? "<p>El plan de pretemporada usa " +
            num(plan.forecastMeta.trainingCount) +
            " asistencias de torneos anteriores. Estima entradas por club local y ajusta por visitante con seis partidos de referencia para moderar muestras pequeñas. Luego elige el paquete factible con mayor asistencia estimada. Las decisiones se contrastan contra cifras observadas después del torneo.</p>"
          : "<p>Este corte reúne el primer torneo del archivo o varias temporadas. La vista retrospectiva utiliza la asistencia publicada y excluye partidos sin cifra.</p>") +
        "<p>Fichas de fase regular adaptadas de las tablas de jornada. " +
        window.LIGA_HOLDOUT.sources
          .map(
            (s) =>
              '<a href="' +
              esc(s.url) +
              '" target="_blank" rel="noreferrer">' +
              esc(s.label) +
              "</a>",
          )
          .join(" · ") +
        ' · Colaboradores de Wikipedia en español · <a href="' +
        esc(window.LIGA_HOLDOUT.license.url) +
        '" target="_blank" rel="noreferrer">' +
        esc(window.LIGA_HOLDOUT.license.name) +
        "</a>. Cada partido conserva la referencia a su informe arbitral de Liga MX.</p>";
      renderSelected();
      decision();
    }
    function rebuild(requestedPolicy) {
      const options = { ...selection, allowedHosts: eligibleHosts };
      plan = model.plan(options);
      if (!plan.forecastMeta.available) comparison = "baseline";
      q("benchmark").querySelector('option[value="hostOnly"]').disabled =
        !plan.hostOnly;
      q("benchmark").value = comparison;
      policy = requestedPolicy || policy;
      if (policy === "preseason" && !plan.forecastMeta.available)
        policy = "best";
      if (policy === "best" && !plan.best && plan.preseason)
        policy = "preseason";
      basket = policy === "preseason" ? plan.preseason : plan.best;
      selected = basket?.fixtures[0]?.id || "";
      edited = false;
      q("swap-note").textContent = "";
      render();
    }
    function exportProposal() {
      if (!basket || !priceValid) return;
      const f = model.finance(basket, inputs);
      const cols = [
        "paquete",
        "politica",
        "activacion",
        "id",
        "torneo",
        "fecha",
        "local",
        "visitante",
        "estadio",
        "entradas_registradas",
        "estimacion_previa",
        "informe_arbitral",
        "precio_paquete_MXN",
        "participacion_operador_pct",
        "costo_por_activacion_MXN",
        "costos_fijos_paquete_MXN",
        "derechos_adicionales_paquete_MXN",
        "contribucion_paquete_MXN",
        "precio_equilibrio_paquete_MXN",
      ];
      const records = [];
      for (const [type, b] of [
        [stateLabel(), basket],
        [referenceLabel(), referenceBasket()],
      ]) {
        for (const [i, g] of b.fixtures.entries())
          records.push([
            type,
            b.policy,
            i + 1,
            g.id,
            tournament(g.tournament),
            g.date,
            club(g.home),
            club(g.away),
            g.venue,
            g.attendance,
            plan.forecastMeta?.projections?.[g.id],
            g.report,
            inputs.fee,
            inputs.sharePct,
            inputs.perFixture,
            inputs.fixed,
            inputs.rights,
            f.contribution,
            Number.isFinite(f.breakEvenFee) ? Math.ceil(f.breakEvenFee) : null,
          ]);
      }
      window.LigaNav.download(
        "Indice-MX-patrocinios-" + (selection.tournament || "archivo") + ".csv",
        "\ufeff" +
          [cols, ...records]
            .map((r) => r.map(csvEscape).join(","))
            .join("\r\n"),
        "text/csv;charset=utf-8",
      );
    }
    function onClick(e) {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-close")) {
        q("dialog").close();
        return;
      }
      if (b.dataset.coPolicy) {
        rebuild(b.dataset.coPolicy);
        return;
      }
      if (b.dataset.coGame) {
        selected = b.dataset.coGame;
        q("swap-note").textContent = "";
        renderSelected();
        return;
      }
      switch (b.dataset.coAction) {
        case "reset-price":
          resetInputs();
          decision();
          break;
        case "csv":
          exportProposal();
          break;
        case "hosts": {
          q("hosts").innerHTML = allHosts()
            .map(
              (id) =>
                '<label><input type="checkbox" value="' +
                esc(id) +
                '" ' +
                (eligibleHosts === null || eligibleHosts.includes(id)
                  ? "checked"
                  : "") +
                ">" +
                esc(club(id)) +
                "</label>",
            )
            .join("");
          q("dialog").showModal();
          break;
        }
        case "all-hosts":
          q("hosts")
            .querySelectorAll("input")
            .forEach((f) => (f.checked = true));
          break;
        case "apply-hosts": {
          const checked = [...q("hosts").querySelectorAll("input:checked")].map(
            (f) => f.value,
          );
          eligibleHosts = checked.length === allHosts().length ? null : checked;
          q("dialog").close();
          rebuild();
          break;
        }
        case "swap": {
          const original = byId(selected),
            targetId = q("replacement").value,
            swapped = model.swap(plan, basket, selected, targetId);
          if (!swapped) return;
          const replacement = swapped.fixtures.find((g) => g.id === targetId);
          const change =
            Number.isFinite(original.attendance) &&
            Number.isFinite(replacement.attendance)
              ? replacement.attendance - original.attendance
              : null;
          basket = swapped;
          selected = targetId;
          edited = true;
          render();
          q("swap-note").textContent =
            "Se sustituyó " +
            title(original) +
            (change === null
              ? ". Falta una cifra para medir el cambio de entrega."
              : ". El paquete registró " +
                num(Math.abs(change)) +
                " entradas " +
                (change >= 0 ? "más" : "menos") +
                " con la sustitución.") +
            " Mismo costo de activación.";
          break;
        }
      }
    }
    function onChange(e) {
      const key = e.target.dataset.co;
      if (key === "benchmark") {
        comparison = e.target.value;
        render();
        return;
      }
      if (key === "tour") {
        selection.tournament = e.target.value;
        eligibleHosts = null;
        rebuild("preseason");
      }
      if (["slots", "minHosts", "maxPerHost"].includes(key)) {
        selection[key] = Number(e.target.value);
        rebuild();
      }
    }
    function onInput(e) {
      const key = e.target.dataset.coPrice;
      if (key) {
        inputs[key] = e.target.valueAsNumber;
        decision();
        root.querySelector('[data-co-action="csv"]').disabled = !priceValid;
      }
    }
    root.addEventListener("click", onClick);
    root.addEventListener("change", onChange);
    root.addEventListener("input", onInput);
    resetInputs();
    chart = window.echarts.init(q("plot"));
    rebuild("preseason");
    chart.on("click", (evt) => {
      if (evt.componentType !== "series" || !basket) return;
      const index = Number(evt.dataIndex) - 1;
      if (index >= 0 && index < basket.fixtures.length) {
        selected = basket.fixtures[index].id;
        renderSelected();
      }
    });
    observer = new ResizeObserver(() => {
      if (!q("analysis").hidden) chart.resize();
    });
    observer.observe(q("plot"));
    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) chart.resize();
    });
    root.ligaEvidence = () => {
      if (!basket || !priceValid) return null;
      const f = model.finance(basket, inputs),
        g = byId(selected);
      return {
        title:
          "Patrocinios · " +
          tournament(selection.tournament) +
          " · " +
          stateLabel(),
        observation:
          basket.fixtures.length +
          " activaciones · " +
          basket.hostCount +
          " clubes locales · " +
          amount(basket) +
          " entradas registradas frente a " +
          amount(referenceBasket()) +
          " de «" +
          referenceLabel() +
          "». Precio supuesto " +
          mxn(f.fee) +
          "; participación del operador " +
          decimal.format(inputs.sharePct) +
          "%; ingreso retenido " +
          mxn(f.operatorRevenue) +
          "; costos " +
          mxn(f.totalCost) +
          "; contribución modelada " +
          mxn(f.contribution) +
          ".",
        method:
          "Entrega contrastada con asistencia histórica bajo restricciones de inventario. Reparto, costos y derechos sujetos a contrato. Entradas acumuladas pueden incluir visitas repetidas.",
        url: g?.report || window.LIGA_HOLDOUT.sources[0].url,
      };
    };
    return () => {
      alive = false;
      observer.disconnect();
      chart.dispose();
      if (q("dialog").open) q("dialog").close();
      root.removeEventListener("click", onClick);
      root.removeEventListener("change", onChange);
      root.removeEventListener("input", onInput);
      delete root.ligaEvidence;
    };
  }
  window.LigaModules = window.LigaModules || {};
  window.LigaModules.commercial = mount;
})();
