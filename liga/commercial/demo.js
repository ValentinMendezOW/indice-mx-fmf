/* Workbench for packaging past Liga MX fixtures under a hypothetical rights agreement. */
window.LigaModules ||= {};
window.LigaModules.commercial = window.IndiceDemoRenderer(function (tr) {
  "use strict";

  const prices = window.LigaCommercial.financeDefaults;
  const fmt = new Intl.NumberFormat(tr("es-MX", "en-US"), { maximumFractionDigits: 0 });
  const inputAmount = new Intl.NumberFormat(tr("es-MX", "en-US"), {
    maximumFractionDigits: 6,
  });
  const decimal = new Intl.NumberFormat(tr("es-MX", "en-US"), { maximumFractionDigits: 1 });
  const num = (value) => (Number.isFinite(value) ? fmt.format(value) : "—");
  const mxn = (value) =>
    Number.isFinite(value)
      ? (value < 0 ? "−$" : "$") + num(Math.abs(value))
      : "—";
  const club = (id) => window.LIGA_DATA.clubs[id]?.name || id;
  const tournament = (id) =>
    window.LIGA_HOLDOUT.sources.find((s) => s.id === id)?.label ||
    tr("Tres torneos", "Three tournaments");
  const esc = (v) => window.LigaNav.esc(v);
  const date = (d) =>
    new Date(d + "T12:00:00Z")
      .toLocaleDateString(tr("es-MX", "en-US"), {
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
      : num(basket.knownAttendance) + tr(" parciales", " partial");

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

  function mount(root, _arg, previous) {
    const model = window.LigaCommercial;
    let selection = { ...model.defaults, ...previous?.selection };
    let inputs = { ...prices };
    let plan = null,
      basket = null,
      selected = "",
      policy = "preseason",
      edited = false;
    let priceValid = true,
      eligibleHosts = previous?.eligibleHosts || null;
    let chart = null,
      observer = null;
    const q = (name) => root.querySelector('[data-co="' + name + '"]');
    let comparison = previous?.comparison || "baseline";
    const referenceBasket = () => plan[comparison] || plan.baseline;
    const referenceLabel = () =>
      comparison === "hostOnly" ? tr("Historial del local", "Home attendance history") : tr("Orden de calendario", "Fixture order");
    const stateLabel = () =>
      edited
        ? tr("Paquete editado", "Edited package")
        : policy === "preseason"
          ? tr("Plan de pretemporada", "Preseason plan")
          : tr("Máximo observado", "Observed maximum");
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
      ].sort((a, b) => club(a).localeCompare(club(b), tr("es", "en")));
    const byId = (id) => basket?.fixtures.find((g) => g.id === id);
    root.innerHTML = `
      <section class="co-workbench" aria-label="${tr("Planificación comercial", "Commercial planning")}">
        <p class="co-scope">${tr("Este ejercicio utiliza asistencia de Liga MX. Para valorar un patrocinio de selecciones, Comercial debe sustituir estos partidos por activos cuyo titular y reparto contractual haya verificado la FMF.", "This exercise uses Liga MX attendance. To price a national-team sponsorship, Commercial must substitute assets whose rights holder and contractual split FMF has verified.")}</p>
        <div class="co-controls">
          <label>${tr("Torneo", "Tournament")}<select data-co="tour"></select></label>
          <label>${tr("Activaciones", "Activations")}<select data-co="slots"></select></label>
          <label>${tr("Mínimo de clubes locales", "Minimum home clubs")}<select data-co="minHosts"></select></label>
          <label>${tr("Máximo por club", "Maximum per club")}<select data-co="maxPerHost"></select></label>
          <button type="button" data-co-action="hosts" data-co="host-button">${tr("Clubes del escenario", "Scenario clubs")}</button>
        </div>
        <dialog class="mx-dialog co-dialog" data-co="dialog"><header><div><div class="eyebrow">${tr("Inventario supuesto", "Assumed inventory")}</div><h2>${tr("Clubes incluidos", "Included clubs")}</h2></div><button data-close aria-label="${tr("Cerrar", "Close")}">×</button></header>
          <p>${tr("Incluye los clubes cuyo inventario quieras probar. La propuesta comercial requiere autorización del titular de cada derecho.", "Choose the clubs whose inventory you want to test. A sales proposal requires permission from each rights holder.")}</p>
          <div class="co-hosts" data-co="hosts"></div>
          <div class="co-dialog-actions"><button type="button" data-co-action="all-hosts">${tr("Marcar todos", "Select all")}</button><button type="button" data-co-action="apply-hosts">${tr("Aplicar selección", "Apply selection")}</button></div>
        </dialog>
        <div data-co="empty" class="co-empty" hidden></div>
        <div data-co="analysis">
          <div class="co-grid">
            <section class="co-figure">
              <div class="co-figure-head"><div><div class="eyebrow">${tr("Entrega del paquete", "Package delivery")}</div><h2>${tr("Entradas por activación", "Admissions per activation")}</h2></div>
                <div class="co-modes"><button type="button" data-co-policy="preseason">${tr("Pretemporada", "Preseason")}</button><button type="button" data-co-policy="best">${tr("Máximo observado", "Observed maximum")}</button></div>
              </div>
              <p data-co="caption" class="co-caption"></p>
              <div class="co-vitals">
                <div><span><i class="co-teal"></i><span data-co="name"></span></span><b data-co="volume"></b></div>
                <div><span><i class="co-gold"></i><select data-co="benchmark" aria-label="${tr("Política de comparación", "Comparison policy")}"><option value="baseline">${tr("Orden de calendario", "Fixture order")}</option><option value="hostOnly">${tr("Historial del local", "Home attendance history")}</option></select></span><b data-co="reference"></b></div>
                <div><span>${tr("Clubes locales del plan", "Home clubs in the plan")}</span><b data-co="host-count"></b></div>
              </div>
              <div class="co-plot" data-co="plot" role="img" aria-label="${tr("Entradas acumuladas por activación del plan y del paquete por orden de calendario", "Cumulative admissions by activation for the plan and the fixture-order package")}"></div>
              <p class="co-delta" data-co="delta"></p>
            </section>
            <aside class="co-finance">
              <div class="eyebrow">${tr("Supuestos en pesos mexicanos", "Assumptions in Mexican pesos")}</div>
              <h2>${tr("Cuenta del operador", "Operator economics")}</h2>
              <div class="co-ledger">
                <label><span>${tr("Precio al patrocinador", "Sponsor price")}</span><span><i>$</i><input data-co-price="fee" type="number" min="0" step="any" aria-label="${tr("Precio del paquete al patrocinador en pesos", "Package price charged to the sponsor, in pesos")}"></span></label>
                <label><span>${tr("Participación del operador", "Operator share")}</span><span><i>%</i><input data-co-price="sharePct" type="number" min="0" max="100" step="any" aria-label="${tr("Porcentaje del precio que retiene el operador", "Percentage of the price retained by the operator")}"></span></label>
                <label><span>${tr("Costo por activación", "Cost per activation")}</span><span><i>$</i><input data-co-price="perFixture" type="number" min="0" step="any" aria-label="${tr("Costo por activación en pesos", "Cost per activation, in pesos")}"></span></label>
                <label><span>${tr("Costos fijos del paquete", "Fixed package costs")}</span><span><i>$</i><input data-co-price="fixed" type="number" min="0" step="any" aria-label="${tr("Costos fijos del paquete en pesos", "Fixed package costs, in pesos")}"></span></label>
                <label><span>${tr("Derechos adicionales", "Additional rights")}</span><span><i>$</i><input data-co-price="rights" type="number" min="0" step="any" aria-label="${tr("Costo total adicional de derechos en pesos", "Total additional rights cost, in pesos")}"></span></label>
              </div>
              <p class="co-invalid" data-co="invalid" role="status"></p>
              <div class="co-subtotal"><span>${tr("Ingreso retenido", "Retained revenue")}<b data-co="revenue"></b></span><span>${tr("Costo total", "Total cost")}<b data-co="cost"></b></span></div>
              <div class="co-profit"><span>${tr("Contribución antes de impuestos", "Pre-tax contribution")}</span><strong data-co="profit"></strong></div>
              <div class="co-breakeven"><span>${tr("Precio mínimo para cubrir costos", "Break-even price")}</span><b data-co="break-even"></b></div>
              <button type="button" class="co-reset-price" data-co-action="reset-price">${tr("Restablecer supuestos del ejemplo", "Reset example assumptions")}</button>
            </aside>
          </div>
          <div class="co-explain"><strong>${tr("Decisión comercial", "Commercial decision")}</strong><span data-co="decision"></span></div>
          <section class="co-fixtures">
            <div class="co-list-head"><div><div class="eyebrow">${tr("Inventario del escenario", "Scenario inventory")}</div><h2>${tr("Partidos del paquete", "Package fixtures")}</h2></div><button type="button" data-co-action="csv">${tr("Descargar propuesta CSV ↓", "Download proposal CSV ↓")}</button></div>
            <div class="co-split"><div class="co-table-wrap"><table><thead><tr><th>${tr("Activación", "Activation")}</th><th>${tr("Partido", "Match")}</th><th>${tr("Entradas", "Admissions")}</th></tr></thead><tbody data-co="rows"></tbody></table></div>
            <article class="co-ticket">
              <div class="co-ticket-head"><span class="eyebrow">${tr("Activación seleccionada", "Selected activation")}</span><b data-co="ordinal"></b></div>
              <h3 data-co="fixture"></h3><p data-co="site"></p>
              <div class="co-fixture-numbers"><span>${tr("Entradas registradas", "Recorded admissions")}<b data-co="attendance"></b></span><span>${tr("Estimación previa", "Preseason estimate")}<b data-co="forecast"></b></span></div>
              <a data-co="report" target="_blank" rel="noopener noreferrer">${tr("Ver informe arbitral ↗", "View referee report ↗")}</a>
              <div class="co-change"><label for="co-replacement">${tr("Sustituir esta activación por", "Replace this activation with")}</label><select id="co-replacement" data-co="replacement"></select>
                <button type="button" data-co-action="swap">${tr("Recalcular con este partido →", "Recalculate using this fixture →")}</button></div>
              <div class="co-swap-note" data-co="swap-note" aria-live="polite"></div>
            </article></div>
          </section>
          <details class="co-method"><summary>${tr("Método, fuentes y validación comercial", "Method, sources and commercial validation")}</summary>
            <div data-co="method"></div>
            <p>${tr("Las entradas agregadas cuentan asistencias por partido. La misma persona puede asistir varias veces. Para negociar, el operador necesita acreditar derechos por club, aprobar entregables con el patrocinador y presupuestar costos reales. Para evaluar ingresos, registra el importe efectivamente cobrado y la participación contractual. Para evaluar entrega y conversión, registra ubicaciones ejecutadas, códigos canjeados o ventas atribuidas según el contrato.", "Aggregated admissions count attendance by match. One person may attend more than once. Before negotiations, the operator needs confirmed rights for each club, deliverables agreed with the sponsor and actual cost estimates. To measure revenue, record cash collected and the contractual share. For delivery and conversion, record placements delivered, codes redeemed or attributed sales under the contract.")}</p>
            <p>${tr("Los importes y el reparto inicial son supuestos de trabajo. La contribución resta costos de activación, costos fijos y derechos adicionales al ingreso retenido por quien opera el paquete. Una mayor asistencia con el mismo precio conserva la contribución económica del escenario.", "The starting price and split are illustrative. Contribution deducts activation costs, fixed costs and additional rights from the operator’s retained revenue. At a fixed price, higher attendance leaves the scenario’s financial contribution unchanged.")}</p>
          </details>
        </div>
      </section>`;
    const numericOptions = (values) => values.map((n) => option(n, n)).join("");
    q("tour").innerHTML =
      window.LIGA_HOLDOUT.sources
        .slice()
        .reverse()
        .map((s) => option(s.id, s.label))
        .join("") + option("", tr("Tres torneos", "Three tournaments"));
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
        : tr("Escribe montos desde cero y una participación entre 0 y 100%.", "Enter non-negative amounts and an operator share from 0 to 100%.");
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
          ? tr("Sin equilibrio al 0%", "No break-even at 0%")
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
        ? tr("A esta participación, el operador necesita cotizar al menos ", "At this share, the operator must quote at least ") +
          minimum +
          tr(" por ", " for ") +
          n +
          tr(" activaciones. La FMF solo captaría la parte que establezca el contrato sobre derechos autorizados.", " activations. FMF would receive only the share specified in a contract covering rights it can offer.")
        : tr("Para cotizar el paquete, define el precio, los costos y la participación que corresponde al operador.", "Set the price, costs and operator share to calculate a package quote.");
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
                formatter: short + ", " + num(g.attendance),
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
              if (!i) return tr("Antes de la primera activación", "Before the first activation");
              const g = basket.fixtures[i - 1],
                r = referenceBasket().fixtures[i - 1];
              return (
                `<b>${tr("Activación", "Activation")} ` +
                i +
                "</b><br>" +
                esc(title(g)) +
                ": " +
                (g.attendance == null
                  ? tr("Sin cifra", "No figure")
                  : num(g.attendance) + tr(" entradas", " admissions")) +
                "<br>" +
                esc(referenceLabel()) +
                ", " +
                esc(title(r)) +
                ": " +
                (r.attendance == null ? tr("Sin cifra", "No figure") : num(r.attendance))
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
                if (!index) return tr("Inicio", "Start");
                const id = basket.fixtures[index - 1].home;
                const short = window.LIGA_DATA.clubs[id]?.short || id;
                return q("plot").clientWidth > 450 &&
                  basket.fixtures.length < 10
                  ? "A" + index + ", " + short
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
              formatter: (v) => (v === 0 ? "0" : num(v / 1000) + tr(" mil", " k")),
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
      q("site").textContent = date(g.date) + ", " + g.venue + tr(", J", ", MD") + g.round;
      q("attendance").textContent =
        g.attendance == null ? tr("Sin cifra", "No figure") : num(g.attendance);
      const projected = plan.forecastMeta?.projections?.[g.id];
      q("forecast").textContent = Number.isFinite(projected)
        ? num(projected)
        : tr("Sin historial", "No history");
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
              option(r.id, title(r) + tr(", J", ", MD") + r.round + ", " + date(r.date)),
            )
            .join("")
        : option("", tr("Sin reemplazo factible", "No eligible replacement"));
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
          ? tr("Clubes del escenario", "Scenario clubs")
          : eligibleHosts.length + tr(" clubes incluidos", " clubs included")) + " ▾";
      q("empty").hidden = Boolean(basket);
      q("analysis").hidden = !basket;
      if (!basket) {
        q("empty").innerHTML =
          `<h2>${tr("El inventario disponible no cubre este paquete", "Available inventory cannot fill this package")}</h2><p>` +
          esc(
            ({
              "Las activaciones, el mínimo de clubes y el máximo por club deben ser enteros positivos.": tr(plan.reason, "Activations, minimum home clubs and maximum per club must be positive integers."),
              "El mínimo de clubes supera el número de activaciones.": tr(plan.reason, "The club minimum exceeds the number of activations."),
              "No hay suficientes fechas o clubes elegibles con estos límites.": tr(plan.reason, "These constraints leave too few eligible dates or clubs.")
            }[plan.reason] || plan.reason) ||
              tr("Reduce el mínimo de clubes, aumenta las activaciones o incluye más clubes en el escenario.", "Reduce the club minimum, increase activations or include more clubs in the scenario."),
          ) +
          "</p>";
        return;
      }
      if (!byId(selected)) selected = basket.fixtures[0].id;
      q("caption").textContent =
        policy === "preseason" && !edited
          ? tr("Antes del torneo se estimaron ", "The preseason estimate was ") +
            num(basket.projectedAttendance) +
            tr(" entradas con ", " admissions using ") +
            num(plan.forecastMeta.trainingCount) +
            tr(" partidos previos. Las curvas muestran la entrega registrada.", " earlier matches. The curves show recorded delivery.")
          : edited
            ? tr("Paquete con sustituciones manuales. Las curvas muestran asistencia registrada por cada activación.", "Package with manual substitutions. The curves show recorded attendance at each activation.")
            : tr("Selección retrospectiva con la asistencia final conocida. Es el techo observado para estas restricciones.", "Retrospective selection using known final attendance. This is the observed ceiling under these constraints.");
      q("name").textContent = stateLabel();
      q("volume").textContent = amount(basket);
      q("reference").textContent = amount(referenceBasket());
      q("host-count").textContent = num(basket.hostCount);
      let deltaText =
        tr("La comparación requiere una cifra publicada en cada partido seleccionado.", "The comparison requires a published figure for every selected fixture.");
      if (
        Number.isFinite(basket.totalAttendance) &&
        Number.isFinite(referenceBasket().totalAttendance)
      ) {
        const diff = basket.totalAttendance - referenceBasket().totalAttendance;
        deltaText =
          num(Math.abs(diff)) +
          tr(" entradas ", " admissions ") +
          (diff >= 0 ? tr("más", "more") : tr("menos", "fewer")) +
          tr(" respecto a la política «", " against the “") +
          referenceLabel() +
          tr("», con ", "” policy, with ") +
          basket.fixtures.length +
          tr(" activaciones y los mismos costos.", " activations and the same costs.");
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
          ", " +
          esc(g.venue) +
          "</small></td><td>" +
          num(g.attendance) +
          "</td></tr>",
      );
      q("rows").innerHTML = rows.join("");
      q("method").innerHTML =
        "<p>" +
        esc(tournament(selection.tournament)) +
        ", " +
        num(plan.scopeCount) +
        tr(" fichas elegibles antes de excluir partidos, con ", " eligible fixtures before exclusions, with ") +
        num(plan.missingAttendance) +
        ` ${tr("sin asistencia publicada. La simulación usa los cruces del torneo y las fechas en las que se jugaron. Para una cotización real, Comercial necesita el calendario vigente y el inventario autorizado en esa fecha. El paquete por calendario elige la combinación factible más temprana. La referencia «Historial del local» usa la asistencia previa del anfitrión sin ajuste por visitante. Ambos paquetes cumplen el mismo número de activaciones, mínimo de clubes locales y máximo por club. Un partido a puerta cerrada aporta cero entradas. Una cifra ausente deja incompleto el total.", "missing attendance. The simulation uses tournament fixtures and the dates they were played. For a live quote, Sales needs the schedule and authorized inventory available at that date. Fixture order selects the earliest feasible combination. Home attendance history uses only the home club’s prior attendance without an away-team adjustment. Both packages have the same number of activations, minimum home clubs and maximum per club. Closed-door matches count as zero. A missing value leaves the total incomplete.")}</p>` +
        (pre
          ? `<p>${tr("El plan de pretemporada usa", "The preseason plan uses")} ` +
            num(plan.forecastMeta.trainingCount) +
            ` ${tr("asistencias de torneos anteriores. Estima entradas por club local y ajusta por visitante con seis partidos de referencia para moderar muestras pequeñas. Luego elige el paquete factible con mayor asistencia estimada. Las decisiones se contrastan contra cifras observadas después del torneo.", "attendance observations from earlier tournaments. It estimates admissions by home club and adjusts for the away team, using six reference matches to moderate small samples. It then selects the feasible package with the highest expected attendance. Selections are checked against attendance observed after the tournament.")}</p>`
          : `<p>${tr("Este corte reúne el primer torneo del archivo o varias temporadas. La vista retrospectiva utiliza la asistencia publicada y excluye partidos sin cifra.", "This selection includes the first tournament in the archive or several seasons together. The retrospective view uses published attendance and excludes fixtures without a figure.")}</p>`) +
        `<p>${tr("Fichas de fase regular adaptadas de las tablas de jornada.", "Regular-season fixtures adapted from matchday tables.")} ` +
        window.LIGA_HOLDOUT.sources
          .map(
            (s) =>
              '<a href="' +
              esc(s.url) +
              '" target="_blank" rel="noreferrer">' +
              esc(s.label) +
              "</a>",
          )
          .join(", ") +
        `. ${tr("Tablas de los colaboradores de Wikipedia en español bajo licencia", "Tables by Spanish Wikipedia contributors licensed under")} <a href="` +
        esc(window.LIGA_HOLDOUT.license.url) +
        '" target="_blank" rel="noreferrer">' +
        esc(window.LIGA_HOLDOUT.license.name) +
        tr("</a>. Cada partido conserva la referencia a su informe arbitral de Liga MX.</p>", "</a>. Each match includes a reference to its Liga MX referee report.</p>");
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
        tr("paquete", "package"),
        tr("politica", "policy"),
        tr("activacion", "activation"),
        "id",
        tr("torneo", "tournament"),
        tr("fecha", "date"),
        tr("local", "home"),
        tr("visitante", "away"),
        tr("estadio", "stadium"),
        tr("entradas_registradas", "recorded_admissions"),
        tr("estimacion_previa", "preseason_estimate"),
        tr("informe_arbitral", "referee_report"),
        tr("precio_paquete_MXN", "package_price_MXN"),
        tr("participacion_operador_pct", "operator_share_pct"),
        tr("costo_por_activacion_MXN", "cost_per_activation_MXN"),
        tr("costos_fijos_paquete_MXN", "fixed_package_cost_MXN"),
        tr("derechos_adicionales_paquete_MXN", "additional_rights_cost_MXN"),
        tr("contribucion_paquete_MXN", "package_contribution_MXN"),
        tr("precio_equilibrio_paquete_MXN", "break_even_package_price_MXN"),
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
        tr("Indice-MX-patrocinios-", "Indice-MX-sponsorship-") + (selection.tournament || tr("archivo", "archive")) + ".csv",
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
            tr("Se sustituyó ", "Replaced ") +
            title(original) +
            (change === null
              ? tr(". Falta una cifra para medir el cambio de entrega.", ". A missing figure prevents measurement of the change in delivery.")
              : tr(". El paquete registró ", ". The package delivered ") +
                num(Math.abs(change)) +
                tr(" entradas ", " admissions ") +
                (change >= 0 ? tr("más", "more") : tr("menos", "fewer")) +
                tr(" con la sustitución.", " after substitution.")) +
            tr(" Mismo costo de activación.", " Same activation cost.");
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
        eligibleHosts = previous?.eligibleHosts || null;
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
    if (previous) {
      for (const field of root.querySelectorAll("[data-co-price]")) {
        field.value = previous.fields[field.dataset.coPrice];
        inputs[field.dataset.coPrice] = field.valueAsNumber;
      }
    }
    chart = window.echarts.init(q("plot"));
    rebuild(previous?.policy || "preseason");
    if (previous?.basket) {
      basket = previous.basket;
      selected = previous.selected;
      edited = previous.edited;
      render();
    }
    root.demoScenario = () => ({
      selection, eligibleHosts, comparison, policy, basket, selected, edited,
      fields:Object.fromEntries([...root.querySelectorAll("[data-co-price]")].map(f => [f.dataset.coPrice, f.value]))
    });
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
          tr("Patrocinios, ", "Sponsorship, ") +
          tournament(selection.tournament) +
          ", " +
          stateLabel(),
        observation:
          basket.fixtures.length +
          tr(" activaciones, ", " activations, ") +
          basket.hostCount +
          tr(" clubes locales, ", " home clubs, ") +
          amount(basket) +
          tr(" entradas registradas frente a ", " recorded admissions versus ") +
          amount(referenceBasket()) +
          tr(" de «", " for “") +
          referenceLabel() +
          tr("». Precio supuesto ", "”. Assumed price ") +
          mxn(f.fee) +
          tr("; participación del operador ", "; operator share ") +
          decimal.format(inputs.sharePct) +
          tr("%; ingreso retenido ", "%; retained revenue ") +
          mxn(f.operatorRevenue) +
          tr("; costos ", "; costs ") +
          mxn(f.totalCost) +
          tr("; contribución modelada ", "; modeled contribution ") +
          mxn(f.contribution) +
          ".",
        method:
          tr("Entrega contrastada con asistencia histórica bajo restricciones de inventario. Reparto, costos y derechos sujetos a contrato. Entradas acumuladas pueden incluir visitas repetidas.", "Delivery checked against historical attendance under inventory constraints. Shares, costs and rights depend on the contract. Aggregate attendance can include repeat visits."),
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
  return mount;
});
