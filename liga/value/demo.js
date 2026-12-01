(() => {
  "use strict";

  const partnershipSources = {
    fmf: "https://fmf.mx/noticia/10-anos-mas-al-lado-del-corazon-adidas-anuncia-la-extension-de-su-alianza-con-la-federacion-mexicana-de-futbol_2139",
    sum: "https://www.mlssoccer.com/sum/",
  };
  const capabilities = [
    {
      id: "sponsorship",
      route: "commercial",
      name: "Patrocinios",
      ability: "Diseñar y costear paquetes de activación.",
      decision: "Qué partidos ofrecer, a qué precio y bajo qué derechos.",
      benefit: "Margen comercial incremental",
      mechanism:
        "Cobrar por un paquete adicional y cubrir el costo de entregarlo.",
      owner: "Comercial y Finanzas, con Jurídico y el titular de cada activo.",
      data: "Inventario autorizado, contratos vigentes, precios realizados, costo de activación y propuestas en el CRM.",
      metric: "Contribución incremental en MXN por oportunidad elegible.",
      baseline:
        "En propuestas anteriores comparables, reconstruir cobro, reparto de derechos, costo directo y tasa de cierre. Incluir las ofertas perdidas.",
      test: "Asignar oportunidades comparables a la propuesta habitual o al paquete nuevo. Mantener el mismo periodo y registrar ofertas, cierres, descuentos y sustitución de contratos existentes.",
      gate: "Escalar si aumenta la contribución por oportunidad, después del reparto y los costos. Si faltan cierres, prolongar la observación antes de proyectar ingresos.",
      source:
        "Inventario comercial y contratos de FMF, liga, clubes o promotores que participen.",
    },
    {
      id: "pulse",
      route: "pulse",
      name: "Análisis del partido",
      ability: "Reconstruir secuencias y encontrar antecedentes comparables.",
      decision:
        "Qué jugadas revisar con el cuerpo técnico y con qué evidencia.",
      benefit: "Capacidad de los analistas",
      mechanism:
        "Entregar informes en menos horas y dedicar ese tiempo a preparar al rival.",
      owner:
        "CITEC y analistas de selecciones, con un revisor del cuerpo técnico.",
      data: "Video autorizado, eventos conciliados y tiempos de búsqueda, revisión y corrección.",
      metric:
        "Minutos de analista por informe aprobado, con la misma calidad de evidencia.",
      baseline:
        "Cronometrar el proceso actual hasta la aprobación. Registrar correcciones, secuencias omitidas y uso del informe por el entrenador.",
      test: "Preparar las mismas secuencias con los dos métodos y alternar el orden entre analistas. Pedir una revisión ciega y contabilizar correcciones y tiempo completo.",
      gate: "Adoptar si baja el tiempo por informe aprobado y se conserva la calidad. Registrar a qué trabajo se reasignan las horas. Finanzas reconoce ahorro cuando baja el gasto.",
      source:
        "Bitácoras de análisis, revisiones técnicas y costos de personal o servicios.",
    },
    {
      id: "race",
      route: "race",
      name: "Clasificación",
      ability: "Codificar reglas y reproducir escenarios de liguilla.",
      decision:
        "Qué desempates verificar y qué escenarios publicar al cierre de jornada.",
      benefit: "Menos correcciones y retrabajo",
      mechanism:
        "Resolver antes los casos dudosos y reducir las horas dedicadas a rectificar tablas y comunicados.",
      owner:
        "Competencia de Liga MX y Comunicación, con revisión reglamentaria.",
      data: "Reglamento vigente, resultados homologados, resoluciones disciplinarias y registro de rectificaciones.",
      metric:
        "Correcciones posteriores por publicación y horas para emitir una tabla verificada.",
      baseline:
        "Revisar jornadas comparables con empates cerca del corte. Contar rectificaciones y medir el tiempo de conciliación por publicación.",
      test: "Reproducir cierres de jornada con tablas históricas homologadas. Ejecutar el cálculo en paralelo al proceso habitual y documentar cada discrepancia.",
      gate: "Publicar con revisión humana si las tablas reproducen los criterios oficiales y se reduce el retrabajo. Resolver toda discrepancia que altere una clasificación.",
      source:
        "Reglamentos de la temporada, actas homologadas y bitácora de publicaciones.",
    },
    {
      id: "performance",
      route: "performance",
      name: "Evaluación de rendimiento",
      ability: "Probar modelos con partidos posteriores y medir su error.",
      decision:
        "Qué modelo merece una prueba con selecciones y qué proveedor renovar.",
      benefit: "Calidad de la inversión técnica",
      mechanism:
        "Condicionar gasto en licencias o desarrollo al valor añadido frente a una referencia sencilla.",
      owner:
        "Dirección Deportiva y CITEC, con Compras para la decisión de renovación.",
      data: "Pronósticos fechados antes de cada partido, resultados, costo de licencia e integración y uso real por analistas.",
      metric:
        "Error de pronóstico frente a Elo y costo anual por equipo usuario.",
      baseline:
        "Congelar el pronóstico de referencia y el costo actual. Comparar en los mismos partidos, por competición y tipo de resultado.",
      test: "Guardar los pronósticos antes del inicio. Evaluar calibración y puntuación de Brier fuera de muestra. Registrar qué decisiones técnicas cambiaron al consultar el modelo.",
      gate: "Renovar si la mejora y el uso justifican el costo total. Validar de nuevo en partidos de selección antes de trasladar conclusiones obtenidas en Liga MX.",
      source:
        "Pronósticos previos, contratos de licencia y bitácora de decisiones técnicas.",
    },
    {
      id: "territory",
      route: "archive",
      name: "Operación de sedes",
      ability: "Contrastar demanda por sede, rival y calendario.",
      decision:
        "Dónde ajustar personal y servicios para partidos bajo gestión propia o delegada.",
      benefit: "Costo de operación por asistente",
      mechanism:
        "Ajustar turnos y servicios a la demanda manteniendo tiempos de acceso y seguridad.",
      owner:
        "Operaciones de eventos y el operador de la sede que autoriza los recursos.",
      data: "Asistencia y accesos, turnos, facturas, horarios, tiempos de espera e incidencias por sede.",
      metric:
        "Costo directo por asistente, junto con filas de acceso e incidencias.",
      baseline:
        "Comparar jornadas de asistencia y horario similares en la misma sede. Reunir gasto real, tiempos de entrada e incidencias.",
      test: "Probar ajustes aprobados en sedes comparables. Contrastar costo por asistente y calidad de servicio con jornadas equivalentes del proceso habitual.",
      gate: "Ampliar si el gasto verificable baja y accesos y seguridad mantienen los criterios acordados. Atribuir el beneficio al operador que efectivamente paga.",
      source:
        "Informes de sede, accesos, órdenes de servicio y facturas del operador.",
    },
  ];

  function mount(root, initialCase) {
    const escape = window.LigaNav.esc;
    let selected =
      capabilities.find((entry) => entry.id === initialCase) || capabilities[0];

    root.innerHTML = `
      <section class="fmv" aria-labelledby="fmv-title">
        <header class="fmv-head">
          <div>
            <h1 id="fmv-title">Qué gana la FMF</h1>
            <p>Un nuevo patrocinio puede aportar margen. El análisis deportivo puede liberar horas, evitar rectificaciones y orientar inversión. El retorno depende de quién controla la decisión y de qué cambia frente al proceso actual.</p>
          </div>
          <div class="fmv-exports">
            <button type="button" data-fmv-pdf>Resumen ejecutivo · PDF ↓</button>
            <button type="button" data-fmv-csv>Descargar matriz · CSV ↓</button>
          </div>
        </header>
        <div class="fmv-board">
          <section class="fmv-matrix" aria-labelledby="fmv-matrix-title">
            <h2 id="fmv-matrix-title">Capacidades que conviene dominar</h2>
            <p>Selecciona una capacidad para ver quién decide, cómo medir el beneficio y qué evidencia pedir.</p>
            <table>
              <thead><tr><th scope="col">Capacidad interna</th><th scope="col">Decisión</th><th scope="col">Retorno a comprobar</th></tr></thead>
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
          <aside id="fmv-detail" class="fmv-detail" aria-label="Detalle de la capacidad seleccionada"></aside>
        </div>
        <section id="fmv-plan" class="fmv-plan" aria-labelledby="fmv-plan-title"></section>
        <section class="fmv-attribution" aria-labelledby="fmv-attribution-title">
          <h2 id="fmv-attribution-title">Qué debe conservar la FMF</h2>
          <p class="fmv-ownership">Comercial debe poder recalcular una cotización mientras negocia. CITEC debe poder reproducir un informe y comprobar el desempeño de un proveedor. Finanzas debe conservar el costo de referencia y verificar quién cobró o dejó de gastar. Tener esos datos y criterios dentro de la Federación permite repetir la decisión con cada torneo, contrato y renovación.</p>
          <dl>
            <div><dt>Ingreso nuevo</dt><dd>Finanzas concilia cobros atribuibles, reparto de derechos, costos adicionales y ventas desplazadas. La asistencia publicada ayuda a comparar activaciones. El alcance de marca se mide aparte.</dd></div>
            <div><dt>Tiempo liberado</dt><dd>Registrar horas de trabajo completas y su nuevo destino. El ahorro en efectivo requiere comprobar una reducción de horas extra, contratación externa u otro gasto.</dd></div>
            <div><dt>Inversión y servicio</dt><dd>Comparar error, correcciones, adopción o calidad del servicio con una referencia previa. Atribuir pesos solo cuando cambien un contrato, una factura o un presupuesto ejecutado.</dd></div>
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
        <div class="fmv-detail-heading"><span>Objetivo de inversión</span><a href="#${selected.route}">Abrir demo ↗</a></div>
        <h2 id="fmv-selected-title" tabindex="-1">${escape(selected.benefit)}</h2>
        <p class="fmv-mechanism">${escape(selected.mechanism)}</p>
        <dl>
          <div><dt>Responsable propuesto</dt><dd>${escape(selected.owner)}</dd></div>
          <div><dt>Indicador principal</dt><dd>${escape(selected.metric)}</dd></div>
          <div><dt>Datos que debe controlar el equipo</dt><dd>${escape(selected.data)}</dd></div>
        </dl><button type="button" class="fmv-back" data-fmv-back>Elegir otra capacidad ↑</button>`;
      plan.innerHTML = `
        <header><div><h2 id="fmv-plan-title">Prueba de 90 días</h2><p>${escape(selected.name)} · Diseño propuesto para acordar con la FMF.</p></div><a href="#evidence">Consultar diagnóstico ↗</a></header>
        <ol>
          <li><div class="fmv-period">Días 1–30</div><h3>Medir la base</h3><p>${escape(selected.baseline)}</p></li>
          <li><div class="fmv-period">Días 31–60</div><h3>Probar el cambio</h3><p>${escape(selected.test)}</p></li>
          <li><div class="fmv-period">Días 61–90</div><h3>Decidir la inversión</h3><p>${escape(selected.gate)}</p></li>
        </ol>
        ${
          selected.id === "sponsorship"
            ? `<div class="fmv-rights">
          <h3>Aplicación a selecciones</h3>
          <p>En 2024 la FMF anunció diez años más de patrocinio oficial de la Selección Nacional con adidas, hasta 2034. Soccer United Marketing declara derechos exclusivos en Estados Unidos para MexTour y MexTour W. Para llevar el ejercicio de Liga MX a selecciones, Comercial y Jurídico deben verificar en contrato cada activo, territorio, titular, precio y reparto. <a href="${partnershipSources.fmf}" target="_blank" rel="noopener noreferrer">FMF y adidas ↗</a> · <a href="${partnershipSources.sum}" target="_blank" rel="noopener noreferrer">Soccer United Marketing ↗</a></p>
        </div>`
            : ""
        }`;
    }

    function exportMatrix() {
      const headers = [
        "Mesa",
        "Capacidad interna",
        "Decisión",
        "Retorno a comprobar",
        "Mecanismo",
        "Responsable propuesto",
        "Indicador",
        "Datos internos",
        "Línea base",
        "Prueba",
        "Decisión al cierre",
        "Evidencia requerida",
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
        "FMF-capacidades-y-retorno.csv",
        content,
        "text/csv;charset=utf-8",
      );
    }

    function handleClick(event) {
      if (event.target.closest("[data-fmv-pdf]")) {
        document.getElementById("value-pdf")?.click();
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
    root.ligaEvidence = () => ({
      title: "Caso de inversión · " + selected.name,
      observation:
        selected.decision +
        " Retorno a comprobar: " +
        selected.benefit +
        ". Indicador: " +
        selected.metric,
      method:
        "Responsable propuesto: " +
        selected.owner +
        " Línea base: " +
        selected.baseline +
        " Decisión a 90 días: " +
        selected.gate +
        " Evidencia interna requerida: " +
        selected.source,
      url: selected.id === "sponsorship" ? partnershipSources.fmf : "",
    });
    render();
    return () => {
      root.removeEventListener("click", handleClick);
      delete root.ligaEvidence;
    };
  }

  window.LigaModules ||= {};
  window.LigaModules.value = mount;
})();
