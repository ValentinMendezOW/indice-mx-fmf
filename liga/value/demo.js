window.LigaModules ||= {};
window.LigaModules.value = window.IndiceDemoRenderer(function (tr) {
  "use strict";

  const partnershipSources = {
    fmf: "https://fmf.mx/noticia/10-anos-mas-al-lado-del-corazon-adidas-anuncia-la-extension-de-su-alianza-con-la-federacion-mexicana-de-futbol_2139",
    sum: "https://www.mlssoccer.com/sum/",
  };
  const capabilities = [
    {
      id: "sponsorship",
      route: "commercial",
      name: tr("Patrocinios", "Sponsorship"),
      ability: tr("Diseñar y costear paquetes de activación.", "Design and cost activation packages."),
      decision: tr("Qué partidos ofrecer, a qué precio y bajo qué derechos.", "Which fixtures to offer, at what price, and under which rights."),
      benefit: tr("Margen comercial incremental", "Incremental commercial margin"),
      mechanism:
        tr("Cobrar por un paquete adicional y cubrir el costo de entregarlo.", "Collect payment for an additional package and cover delivery costs."),
      owner: tr("Comercial y Finanzas, con Jurídico y el titular de cada activo.", "Commercial and Finance, with Legal and each asset’s rights holder."),
      data: tr("Inventario autorizado, contratos vigentes, precios realizados, costo de activación y propuestas en el CRM.", "Authorized inventory, current contracts, realized prices, activation costs and CRM opportunities."),
      metric: tr("Contribución incremental en MXN por oportunidad elegible.", "Incremental contribution in MXN per eligible opportunity."),
      baseline:
        tr("En propuestas anteriores comparables, reconstruir cobro, reparto de derechos, costo directo y tasa de cierre. Incluir las ofertas perdidas.", "For comparable past proposals, reconstruct collections, rights splits, direct costs and closing rates. Include lost opportunities."),
      test: tr("Asignar oportunidades comparables a la propuesta habitual o al paquete nuevo. Mantener el mismo periodo y registrar ofertas, cierres, descuentos y sustitución de contratos existentes.", "Assign comparable opportunities to the existing offer or the new package. Use the same period and record bids, closed deals, discounts and displacement of existing contracts."),
      gate: tr("Escalar si aumenta la contribución por oportunidad, después del reparto y los costos. Si faltan cierres, prolongar la observación antes de proyectar ingresos.", "Scale if contribution per opportunity increases after rights splits and costs. If few deals have closed, extend observation before projecting revenue."),
      source:
        tr("Inventario comercial y contratos de FMF, liga, clubes o promotores que participen.", "Commercial inventory and contracts of the participating federation, league, clubs or promoters."),
    },
    {
      id: "pulse",
      route: "pulse",
      name: tr("Análisis del partido", "Match analysis"),
      ability: tr("Reconstruir secuencias y encontrar antecedentes comparables.", "Reconstruct match sequences and find comparable precedents."),
      decision:
        tr("Qué jugadas revisar con el cuerpo técnico y con qué evidencia.", "Which sequences to review with coaches and what evidence to show."),
      benefit: tr("Capacidad de los analistas", "Analyst capacity"),
      mechanism:
        tr("Entregar informes en menos horas y dedicar ese tiempo a preparar al rival.", "Deliver reports in fewer hours and redirect that time to opposition preparation."),
      owner:
        tr("CITEC y analistas de selecciones, con un revisor del cuerpo técnico.", "CITEC and national-team analysts, with a reviewer from the coaching staff."),
      data: tr("Video autorizado, eventos conciliados y tiempos de búsqueda, revisión y corrección.", "Licensed video, reconciled events, and time spent searching, reviewing and correcting."),
      metric:
        tr("Minutos de analista por informe aprobado, con la misma calidad de evidencia.", "Analyst minutes per approved report at the same evidence quality."),
      baseline:
        tr("Cronometrar el proceso actual hasta la aprobación. Registrar correcciones, secuencias omitidas y uso del informe por el entrenador.", "Time the existing process through approval. Record corrections, omitted sequences and how the coach used the report."),
      test: tr("Preparar las mismas secuencias con los dos métodos y alternar el orden entre analistas. Pedir una revisión ciega y contabilizar correcciones y tiempo completo.", "Prepare the same sequences with both methods and alternate their order between analysts. Request a blind review and count corrections and total time."),
      gate: tr("Adoptar si baja el tiempo por informe aprobado y se conserva la calidad. Registrar a qué trabajo se reasignan las horas. Finanzas reconoce ahorro cuando baja el gasto.", "Adopt if time per approved report decreases while quality holds. Record where the freed time goes. Finance recognizes savings when spending falls."),
      source:
        tr("Bitácoras de análisis, revisiones técnicas y costos de personal o servicios.", "Analysis logs, technical reviews, and staffing or service costs."),
    },
    {
      id: "race",
      route: "race",
      name: tr("Clasificación", "Standings"),
      ability: tr("Codificar reglas y reproducir escenarios de liguilla.", "Encode competition rules and reproduce playoff scenarios."),
      decision:
        tr("Qué desempates verificar y qué escenarios publicar al cierre de jornada.", "Which tiebreaks to verify and which scenarios to publish after the matchday closes."),
      benefit: tr("Menos correcciones y retrabajo", "Fewer corrections and less rework"),
      mechanism:
        tr("Resolver antes los casos dudosos y reducir las horas dedicadas a rectificar tablas y comunicados.", "Resolve uncertain cases earlier and reduce time spent correcting tables and announcements."),
      owner:
        tr("Competencia de Liga MX y Comunicación, con revisión reglamentaria.", "Liga MX competition operations and communications, with rules review."),
      data: tr("Reglamento vigente, resultados homologados, resoluciones disciplinarias y registro de rectificaciones.", "Current regulations, ratified results, disciplinary rulings and correction records."),
      metric:
        tr("Correcciones posteriores por publicación y horas para emitir una tabla verificada.", "Corrections per publication and hours needed to release a verified table."),
      baseline:
        tr("Revisar jornadas comparables con empates cerca del corte. Contar rectificaciones y medir el tiempo de conciliación por publicación.", "Review comparable matchdays with ties near the qualifying cutoff. Count corrections and measure reconciliation time per publication."),
      test: tr("Reproducir cierres de jornada con tablas históricas homologadas. Ejecutar el cálculo en paralelo al proceso habitual y documentar cada discrepancia.", "Reconstruct matchday closings from ratified historical tables. Run in parallel with the current workflow and document each discrepancy."),
      gate: tr("Publicar con revisión humana si las tablas reproducen los criterios oficiales y se reduce el retrabajo. Resolver toda discrepancia que altere una clasificación.", "Publish with human review if standings follow the official criteria and rework falls. Resolve any discrepancy that changes qualification."),
      source:
        tr("Reglamentos de la temporada, actas homologadas y bitácora de publicaciones.", "Season regulations, ratified match reports and publication logs."),
    },
    {
      id: "performance",
      route: "performance",
      name: tr("Evaluación de rendimiento", "Performance evaluation"),
      ability: tr("Probar modelos con partidos posteriores y medir su error.", "Test models on later matches and measure forecast error."),
      decision:
        tr("Qué modelo merece una prueba con selecciones y qué proveedor renovar.", "Which models merit a national-team trial and which provider contracts to renew."),
      benefit: tr("Calidad de la inversión técnica", "Quality of technical investment"),
      mechanism:
        tr("Condicionar gasto en licencias o desarrollo al valor añadido frente a una referencia sencilla.", "Tie licensing or development spending to value beyond a simple benchmark."),
      owner:
        tr("Dirección Deportiva y CITEC, con Compras para la decisión de renovación.", "Sporting leadership and CITEC, with Procurement on renewals."),
      data: tr("Pronósticos fechados antes de cada partido, resultados, costo de licencia e integración y uso real por analistas.", "Time-stamped pre-match forecasts, outcomes, license and integration costs, and actual analyst use."),
      metric:
        tr("Error de pronóstico frente a Elo y costo anual por equipo usuario.", "Forecast error against Elo and annual cost per team using the service."),
      baseline:
        tr("Congelar el pronóstico de referencia y el costo actual. Comparar en los mismos partidos, por competición y tipo de resultado.", "Freeze the benchmark forecasts and current costs. Compare the same matches by competition and outcome type."),
      test: tr("Guardar los pronósticos antes del inicio. Evaluar calibración y puntuación de Brier fuera de muestra. Registrar qué decisiones técnicas cambiaron al consultar el modelo.", "Save predictions before kickoff. Evaluate out-of-sample calibration and Brier scores. Log sporting decisions that changed when the model was used."),
      gate: tr("Renovar si la mejora y el uso justifican el costo total. Validar de nuevo en partidos de selección antes de trasladar conclusiones obtenidas en Liga MX.", "Renew if performance and usage justify total cost. Validate again on national-team matches before applying conclusions from Liga MX."),
      source:
        tr("Pronósticos previos, contratos de licencia y bitácora de decisiones técnicas.", "Pre-match forecasts, license agreements and technical decision logs."),
    },
    {
      id: "territory",
      route: "archive",
      name: tr("Operación de sedes", "Venue operations"),
      ability: tr("Contrastar demanda por sede, rival y calendario.", "Compare demand by venue, opponent and schedule."),
      decision:
        tr("Dónde ajustar personal y servicios para partidos bajo gestión propia o delegada.", "Where to adjust staffing and services for events managed directly or under delegation."),
      benefit: tr("Costo de operación por asistente", "Operating cost per attendee"),
      mechanism:
        tr("Ajustar turnos y servicios a la demanda manteniendo tiempos de acceso y seguridad.", "Align shifts and services with demand while preserving entry times and safety."),
      owner:
        tr("Operaciones de eventos y el operador de la sede que autoriza los recursos.", "Event operations and the venue operator authorized to commit resources."),
      data: tr("Asistencia y accesos, turnos, facturas, horarios, tiempos de espera e incidencias por sede.", "Attendance and entry counts, shifts, invoices, schedules, waiting times and incidents by venue."),
      metric:
        tr("Costo directo por asistente, junto con filas de acceso e incidencias.", "Direct cost per attendee, tracked alongside queues and incidents."),
      baseline:
        tr("Comparar jornadas de asistencia y horario similares en la misma sede. Reunir gasto real, tiempos de entrada e incidencias.", "Compare matches at the same venue with similar attendance and timing. Gather actual spending, entry times and incidents."),
      test: tr("Probar ajustes aprobados en sedes comparables. Contrastar costo por asistente y calidad de servicio con jornadas equivalentes del proceso habitual.", "Test approved changes at comparable venues. Compare cost per attendee and service quality against equivalent events using the current workflow."),
      gate: tr("Ampliar si el gasto verificable baja y accesos y seguridad mantienen los criterios acordados. Atribuir el beneficio al operador que efectivamente paga.", "Expand if verifiable spending falls while entry and safety criteria hold. Attribute the benefit to the operator that pays the bills."),
      source:
        tr("Informes de sede, accesos, órdenes de servicio y facturas del operador.", "Venue reports, admissions records, service orders and operator invoices."),
    },
  ];

  function mount(root, initialCase, previous) {
    const escape = window.LigaNav.esc;
    let selected =
      capabilities.find((entry) => entry.id === (previous?.id || initialCase)) || capabilities[0];

    root.innerHTML = `
      <section class="fmv" aria-labelledby="fmv-title">
        <header class="fmv-head">
          <div>
            <h1 id="fmv-title">${tr("Qué gana la FMF", "What FMF gains")}</h1>
            <p>${tr("La FMF puede medir margen en patrocinios de selecciones y tiempo en informes del cuerpo técnico. La clasificación y la asistencia de Liga MX ilustran decisiones de la liga, los clubes y los operadores de sede.", "FMF can measure margin on national-team sponsorships and time spent preparing coaching reports. Liga MX standings and attendance illustrate decisions made by the league, clubs and venue operators.")}</p>
          </div>
          <div class="fmv-exports">
            <button type="button" data-fmv-pdf>${tr("Resumen ejecutivo · PDF ↓", "Executive summary · PDF ↓")}</button>
            <button type="button" data-fmv-csv>${tr("Descargar matriz · CSV ↓", "Download matrix · CSV ↓")}</button>
          </div>
        </header>
        <div class="fmv-board">
          <section class="fmv-matrix" aria-labelledby="fmv-matrix-title">
            <h2 id="fmv-matrix-title">${tr("Capacidades que conviene dominar", "Capabilities to develop")}</h2>
            <p>${tr("Selecciona una capacidad para ver quién decide, cómo medir el beneficio y qué evidencia pedir.", "Select a capability to see who decides, how to measure the benefit and which evidence to request.")}</p>
            <table>
              <thead><tr><th scope="col">${tr("Capacidad evaluada", "Capability assessed")}</th><th scope="col">${tr("Decisión", "Decision")}</th><th scope="col">${tr("Retorno a comprobar", "Return to verify")}</th></tr></thead>
              <tbody>${capabilities
                .map(
                  (item) => `
                <tr data-fmv-row="${item.id}">
                  <th scope="row">
                    <button type="button" class="fmv-choice" data-fmv-id="${item.id}" aria-controls="fmv-detail fmv-plan">
                      <span>${escape(item.name)}</span><span aria-hidden="true">↗</span>
                    </button>
                    <span class="fmv-ability">${escape(item.ability)}</span>
                  </th>
                  <td>${escape(item.decision)}</td>
                  <td class="fmv-return">${escape(item.benefit)}</td>
                </tr>`,
                )
                .join("")}
              </tbody>
            </table>
          </section>
          <aside id="fmv-detail" class="fmv-detail" aria-label="${tr("Detalle de la capacidad seleccionada", "Selected capability details")}"></aside>
        </div>
        <section id="fmv-plan" class="fmv-plan" aria-labelledby="fmv-plan-title"></section>
        <section class="fmv-attribution" aria-labelledby="fmv-attribution-title">
          <h2 id="fmv-attribution-title">${tr("Qué debe conservar la FMF", "What FMF should retain")}</h2>
          <p class="fmv-ownership">${tr("Comercial debe poder recalcular una cotización mientras negocia. CITEC debe poder reproducir un informe y comprobar el desempeño de un proveedor. Finanzas debe conservar el costo de referencia y verificar quién cobró o dejó de gastar. Tener esos datos y criterios dentro de la Federación permite repetir la decisión con cada torneo, contrato y renovación.", "Commercial needs to recalculate quotes during negotiations. CITEC needs to reproduce a report and verify a provider’s performance. Finance needs to retain baseline costs and verify who received revenue or reduced spending. Keeping those data and criteria inside the federation makes the decision repeatable across tournaments, contracts and renewals.")}</p>
          <dl>
            <div><dt>${tr("Ingreso nuevo", "New revenue")}</dt><dd>${tr("Finanzas concilia cobros atribuibles, reparto de derechos, costos adicionales y ventas desplazadas. La asistencia publicada ayuda a comparar activaciones. El alcance de marca se mide aparte.", "Finance reconciles attributable collections, rights splits, additional costs and displaced sales. Published attendance helps compare activations. Brand reach requires a separate measure.")}</dd></div>
            <div><dt>${tr("Tiempo liberado", "Time released")}</dt><dd>${tr("Registrar horas de trabajo completas y su nuevo destino. El ahorro en efectivo requiere comprobar una reducción de horas extra, contratación externa u otro gasto.", "Record complete working hours and their new use. Cash savings require a documented decrease in overtime, outsourced work or another expense.")}</dd></div>
            <div><dt>${tr("Inversión y servicio", "Investment and service")}</dt><dd>${tr("Comparar error, correcciones, adopción o calidad del servicio con una referencia previa. Atribuir pesos solo cuando cambien un contrato, una factura o un presupuesto ejecutado.", "Compare error, corrections, adoption or service quality with an earlier benchmark. Assign a peso value only when a contract, invoice or executed budget changes.")}</dd></div>
          </dl>
        </section>
      </section>`;

    const detail = root.querySelector("#fmv-detail");
    const plan = root.querySelector("#fmv-plan");

    function render() {
      for (const button of root.querySelectorAll("[data-fmv-id]")) {
        const active = button.dataset.fmvId === selected.id;
        button.setAttribute("aria-pressed", String(active));
        button.closest("tr").classList.toggle("fmv-selected", active);
      }
      detail.innerHTML = `
        <div class="fmv-detail-heading"><span>${tr("Objetivo de inversión", "Investment objective")}</span><a href="#${selected.route}">${tr("Abrir demo ↗", "Open demo ↗")}</a></div>
        <h2 id="fmv-selected-title" tabindex="-1">${escape(selected.benefit)}</h2>
        <p class="fmv-mechanism">${escape(selected.mechanism)}</p>
        <dl>
          <div><dt>${tr("Responsable propuesto", "Proposed owner")}</dt><dd>${escape(selected.owner)}</dd></div>
          <div><dt>${tr("Indicador principal", "Primary indicator")}</dt><dd>${escape(selected.metric)}</dd></div>
          <div><dt>${tr("Datos que debe controlar el equipo", "Data the team should control")}</dt><dd>${escape(selected.data)}</dd></div>
        </dl><button type="button" class="fmv-back" data-fmv-back>${tr("Elegir otra capacidad ↑", "Choose another capability ↑")}</button>`;
      plan.innerHTML = `
        <header><div><h2 id="fmv-plan-title">${tr("Prueba de 90 días", "90-day pilot")}</h2><p>${escape(selected.name)} ${tr("· Diseño propuesto para acordar con la FMF.", "· Proposed design for discussion with FMF.")}</p></div><a href="#evidence">${tr("Consultar diagnóstico ↗", "Open diagnostic ↗")}</a></header>
        <ol>
          <li><div class="fmv-period">${tr("Días 1–30", "Days 1–30")}</div><h3>${tr("Medir la base", "Measure the baseline")}</h3><p>${escape(selected.baseline)}</p></li>
          <li><div class="fmv-period">${tr("Días 31–60", "Days 31–60")}</div><h3>${tr("Probar el cambio", "Test the change")}</h3><p>${escape(selected.test)}</p></li>
          <li><div class="fmv-period">${tr("Días 61–90", "Days 61–90")}</div><h3>${tr("Decidir la inversión", "Decide on investment")}</h3><p>${escape(selected.gate)}</p></li>
        </ol>
        ${
          selected.id === "sponsorship"
            ? `<div class="fmv-rights">
          <h3>${tr("Aplicación a selecciones", "Application to national teams")}</h3>
          <p>${tr("En 2024 la FMF anunció diez años más de patrocinio oficial de la Selección Nacional con adidas, hasta 2034. Soccer United Marketing declara derechos exclusivos en Estados Unidos para MexTour y MexTour W. Para llevar el ejercicio de Liga MX a selecciones, Comercial y Jurídico deben verificar en contrato cada activo, territorio, titular, precio y reparto.", "In 2024, FMF announced ten more years of official national-team sponsorship with adidas, through 2034. Soccer United Marketing states that it has exclusive US rights for MexTour and MexTour W. To adapt this Liga MX exercise to national teams, Commercial and Legal must verify each asset, territory, rights holder, price and split in the contracts.")} <a href="${partnershipSources.fmf}" target="_blank" rel="noopener noreferrer">${tr("FMF y adidas ↗", "FMF and adidas ↗")}</a> · <a href="${partnershipSources.sum}" target="_blank" rel="noopener noreferrer">Soccer United Marketing ↗</a></p>
        </div>`
            : ""
        }`;
    }

    function exportMatrix() {
      const headers = [
        tr("Mesa", "Workbench"),
        tr("Capacidad evaluada", "Capability assessed"),
        tr("Decisión", "Decision"),
        tr("Retorno a comprobar", "Return to verify"),
        tr("Mecanismo", "Mechanism"),
        tr("Responsable propuesto", "Proposed owner"),
        tr("Indicador", "Indicator"),
        tr("Datos internos", "Internal data"),
        tr("Línea base", "Baseline"),
        tr("Prueba", "Test"),
        tr("Decisión al cierre", "Final decision"),
        tr("Evidencia requerida", "Evidence needed"),
      ];
      const matrix = capabilities.map((c) => [
        c.name,
        c.ability,
        c.decision,
        c.benefit,
        c.mechanism,
        c.owner,
        c.metric,
        c.data,
        c.baseline,
        c.test,
        c.gate,
        c.source,
      ]);
      const quote = (s) => '"' + s.replaceAll('"', '""') + '"';
      const content =
        "\uFEFF" +
        [headers, ...matrix]
          .map((row) => row.map(quote).join(","))
          .join("\r\n");
      window.LigaNav.download(
        tr("FMF-capacidades-y-retorno.csv", "FMF-capabilities-and-returns.csv"),
        content,
        "text/csv;charset=utf-8",
      );
    }

    function handleClick(event) {
      if (event.target.closest("[data-fmv-pdf]")) {
        document.getElementById(tr("value-pdf", "value-pdf-en"))?.click();
        return;
      }
      if (event.target.closest("[data-fmv-csv]")) {
        exportMatrix();
        return;
      }
      if (event.target.closest("[data-fmv-back]")) {
        const choice = root.querySelector(
          '[data-fmv-id="' + selected.id + '"]',
        );
        choice.focus({ preventScroll: true });
        choice.scrollIntoView({ block: "center" });
        return;
      }
      const row = event.target.closest("[data-fmv-row]");
      if (!row) return;
      selected = capabilities.find((c) => c.id === row.dataset.fmvRow);
      render();
      if (window.matchMedia("(max-width: 840px)").matches) {
        root
          .querySelector("#fmv-selected-title")
          .focus({ preventScroll: true });
        detail.scrollIntoView({ block: "start" });
      }
    }
    root.addEventListener("click", handleClick);
    root.demoScenario = () => ({id:selected.id});
    root.ligaEvidence = () => ({
      title: tr("Caso de inversión · ", "Investment case · ") + selected.name,
      observation:
        selected.decision +
        tr(" Retorno a comprobar: ", " Return to verify: ") +
        selected.benefit +
        tr(". Indicador: ", ". Indicator: ") +
        selected.metric,
      method:
        tr("Responsable propuesto: ", "Proposed owner: ") +
        selected.owner +
        tr(" Línea base: ", " Baseline: ") +
        selected.baseline +
        tr(" Decisión a 90 días: ", " 90-day decision: ") +
        selected.gate +
        tr(" Evidencia interna requerida: ", " Internal evidence needed: ") +
        selected.source,
      url: selected.id === "sponsorship" ? partnershipSources.fmf : "",
    });
    render();
    return () => {
      root.removeEventListener("click", handleClick);
      delete root.ligaEvidence;
    };
  }

  return mount;
});
