// Fuentes y propuestas del diagnóstico preliminar de la FMF.
window.FMF_RESEARCH = {
  "asOf": "30 de noviembre de 2026",
  "title": "La IA en la Federación Mexicana de Futbol",
  "takeaway": "La FMF ya coordina tecnología deportiva a través del CITEC. Hay uso documentado de herramientas con IA en el futbol mexicano. La siguiente decisión es identificar qué procesos ya mejoran, para quién y a qué costo, antes de ampliar la inversión.",
  "method": "La comparación toma como unidad un proceso concreto. Un anuncio acredita intención, un contrato acredita acceso y una descripción de trabajo realizado acredita uso. Para acreditar impacto hacen falta una línea base y resultados comparables. La madurez del conjunto de la FMF queda abierta a la validación interna.",
  "findings": [
    {
      "title": "El CITEC ya tiene un mandato y una red de aliados",
      "status": "Capacidad institucional",
      "body": "La FIFA documentó el lanzamiento del centro en 2018. La FMF identificó responsables de implementación y alianzas en 2025. En agosto de 2026 incorporó siete socios para datos, video, rendimiento y gestión de atletas.",
      "question": "¿Qué integraciones funcionan entre proveedores y qué derechos conserva la FMF sobre sus datos?",
      "sources": ["citec18", "citec25", "citec26"]
    },
    {
      "title": "Las selecciones ya tuvieron acceso a IA deportiva",
      "status": "Uso en torneo y ampliación anunciada",
      "body": "Lenovo reportó uso de FIFA AI Pro por las 48 selecciones del Mundial 2026, incluida México. Sportian proporcionó su plataforma a la selección varonil para ese torneo y anunció acceso para 51 clubes en 2026/27 y la incorporación de la selección femenil. La frecuencia de uso por club y por módulo sigue por medir.",
      "question": "¿Qué parte del informe de partido cambió y cuánto tiempo ganó el cuerpo técnico?",
      "sources": ["fifapro", "sportian"]
    },
    {
      "title": "Liga MX ofrece un caso de IA en operación",
      "status": "Uso documentado en la liga",
      "body": "Genius Sports reportó que el fuera de lugar semiautomático operaba desde el Clausura 2026. El sistema identifica el momento del pase y alerta al VAR. El reglamento de esa temporada asignó la decisión final al árbitro.",
      "question": "¿Con qué frecuencia se corrige una alerta y cómo cambia el tiempo de revisión?",
      "sources": ["saot", "reg25"]
    },
    {
      "title": "El uso comercial tiene un propósito declarado",
      "status": "Finalidad publicada",
      "body": "El aviso de privacidad de Fan Engagement contempla analítica e IA para estimar intereses de aficionados y evaluar servicios digitales. La publicación permite identificar un interlocutor y preguntas sobre datos. Hace falta confirmar qué modelos operan y cómo se mide su efecto.",
      "question": "¿Qué campañas usan estos modelos, con qué permisos y contra qué grupo de comparación?",
      "sources": ["fan"]
    }
  ],
  "peers": [
    {
      "code": "GER", "country": "Alemania", "federation": "Deutscher Fußball-Bund (DFB)", "focus": "Visoría juvenil",
      "status": "Uso documentado", "body": "En 2023 el DFB utilizó cámaras con IA y una herramienta de análisis en torneos de visorías sub-14, sub-15 y sub-16. Los visores podían recuperar secuencias para revisar a los jugadores.",
      "lesson": "Medir cuántos partidos y sedes se cubren, y cuánto tarda un visor en encontrar una jugada.", "sources": ["dfb"]
    },
    {
      "code": "BRA", "country": "Brasil", "federation": "Confederação Brasileira de Futebol (CBF)", "focus": "Selección femenil",
      "status": "Servicio contratado", "body": "En julio de 2026 la CBF contrató Driblab hasta el Mundial de 2027. El acuerdo incluye datos de ligas femeniles y recursos de IA para seguir posibles convocadas y preparar el análisis de rivales.",
      "lesson": "Medir cobertura de ligas y horas de preparación del informe de rival con la selección femenil.", "sources": ["cbf"]
    },
    {
      "code": "USA", "country": "Estados Unidos", "federation": "U.S. Soccer", "focus": "Archivo y derechos audiovisuales",
      "status": "Uso documentado", "body": "En 2023 U.S. Soccer renovó su acuerdo con Veritone para catalogar y licenciar videos de sus selecciones. La plataforma usa IA para enriquecer el archivo y permite buscar y licenciar materiales.",
      "lesson": "Cronometrar la búsqueda de clips con derechos disponibles y seguir las licencias concedidas.", "sources": ["ussf"]
    },
    {
      "code": "JPN", "country": "Japón", "federation": "Japan Football Association (JFA)", "focus": "Formación de entrenadores",
      "status": "Material formativo publicado", "body": "En noviembre de 2026 la JFA publicó con Google un video que enseña a usar IA en tres tareas del entrenador, entre ellas preparar ejercicios y explicar a las familias lo ocurrido en un partido.",
      "lesson": "Observar si los entrenadores incorporan una tarea aprendida a su práctica un mes después.", "sources": ["jfa"]
    }
  ],
  "dimensions": [
    {"name": "Estrategia y responsables", "signal": "El CITEC tiene funciones de implementación y alianzas identificadas.", "verify": "Revisar con Dirección el presupuesto, la cartera de casos, quién decide prioridades y quién responde por el resultado."},
    {"name": "Datos e integración", "signal": "Siete aliados cubren distintas etapas del trabajo deportivo.", "verify": "Cruzar un partido de prueba entre dos proveedores. Revisar identificadores, cobertura, exportación, calidad y derechos de reutilización."},
    {"name": "Uso en el trabajo diario", "signal": "El Mundial y el Clausura 2026 ofrecen dos procesos observables.", "verify": "Ver un informe real, entrevistar a sus autores y medir uso semanal por rol, selección y competencia."},
    {"name": "Controles y supervisión", "signal": "Liga MX ya asignaba responsables de acceso al CITEC. En un proyecto distinto de Fan Engagement, la Secretaría anunció en julio de 2026 una sanción por el tratamiento de datos personales en FAN ID.", "verify": "Para cada piloto, documentar la finalidad, cómo se obtiene y acredita el consentimiento cuando corresponde, qué proveedores acceden a los datos y quién revisa y corrige las salidas.", "sources": ["reg25", "fanid"]},
    {"name": "Personas y formación", "signal": "El CITEC reunió a analistas y preparadores en su taller de proveedores de 2025.", "verify": "Observar la misma tarea con usuarios nuevos y habituales. Medir autonomía, esfuerzo de revisión y necesidades de formación."},
    {"name": "Valor y sostenibilidad", "signal": "Los comunicados describen el alcance. El beneficio neto por proceso requiere datos internos.", "verify": "Comparar tiempo, correcciones, costo por entrega y recurrencia frente al método actual. Asignar un responsable de seguimiento."}
  ],
  "roadmap": [
    {"period": "Días 1 a 30", "title": "Medir la entrega actual", "owner": "CITEC y analistas de selecciones", "action": "Seguir un pase desde el video y el registro de eventos hasta la nota que recibe el cuerpo técnico. Medir el tiempo, las correcciones y las funciones que ya ofrece la plataforma contratada.", "gate": "Acordar una brecha y una línea base con su responsable. Si el flujo existente ya cubre la tarea, cerrar el piloto y adoptar esa función."},
    {"period": "Días 31 a 60", "title": "Contrastar 20 secuencias", "owner": "Dos analistas de selecciones y CITEC", "action": "Comparar dos formas de preparar la misma nota. Alternar analistas y herramientas. Incluir cinco escenarios con un destino de pase hipotético. Un revisor coteja cada nota con el video y el evento fuente.", "gate": "Metas propuestas: 19 de 20 notas aceptadas en primera revisión y 5 de 5 escenarios identificados como hipótesis condicionadas a completar el pase. Una discrepancia vuelve al analista."},
    {"period": "Días 61 a 90", "title": "Decidir sobre la incorporación", "owner": "Dirección deportiva y responsable de análisis", "action": "Repetir el ejercicio con otro analista. El revisor aprueba la evidencia y el cuerpo técnico decide su uso. Comparar minutos por nota aceptada, correcciones y costo con el flujo vigente del CITEC.", "gate": "Ampliar si la mediana de tiempo hasta aprobación baja al menos 30 %, se conserva la calidad y existe un responsable. Detener ante datos sin autorización o escenarios presentados como hechos."}
  ],
  "sources": [
    {"id": "citec18", "publisher": "FIFA", "title": "Lanzamiento del centro tecnológico mexicano", "date": "19 ago 2018", "url": "https://inside.fifa.com/innovation/news/mexican-football-technological-innovation-centre"},
    {"id": "citec25", "publisher": "FMF", "title": "Primer taller de proveedores estratégicos del CITEC", "date": "4 sep 2025", "url": "https://fmf.mx/noticia/citec-de-la-fmf-impulsa-la-innovacion-tecnologica-en-el-futbol-mexicano-con-el-primer-taller-de-proveedores-estrategicos_2224"},
    {"id": "citec26", "publisher": "FMF", "title": "Nueva etapa del Centro de Innovación Tecnológica", "date": "26 ago 2026", "url": "https://fmf.mx/noticia/nueva-etapa-del-centro-de-innovacion-tecnologica_2294"},
    {"id": "fifapro", "publisher": "Lenovo", "title": "Uso de FIFA AI Pro por las 48 selecciones", "date": "16 jul 2026", "url": "https://news.lenovo.com/pressroom/press-releases/all-48-teams-use-fifa-ai-pro-world-cup-2026/"},
    {"id": "sportian", "publisher": "Sportian", "title": "Plataforma de rendimiento para la FMF", "date": "2 sep 2026", "url": "https://www.sportian.com/news/mexican-football-federation-liga-mx-sportian-performance-ai-tech-tactics-sports"},
    {"id": "saot", "publisher": "Genius Sports", "title": "Despliegue del fuera de lugar semiautomático en Liga MX", "date": "4 may 2026", "url": "https://www.geniussports.com/newsroom/genius-sports-and-liga-mx-strike-landmark-technology-and-ai-partnership-to-drive-future-of-mexican-soccer/"},
    {"id": "reg25", "publisher": "FMF", "title": "Reglamento de competencia de Liga MX, apéndices IV y V", "date": "Temporada 2025/26", "url": "https://fmf.mx/docs/reglamentos/458.pdf#page=82"},
    {"id": "fan", "publisher": "FMF", "title": "Aviso de privacidad integral de Fan Engagement", "date": "1 abr 2026", "url": "https://fmf.mx/privacidad/aviso-de-privacidad-integral-fan-engagement-de-la-fmf_113"},
    {"id": "fanid", "publisher": "SABG", "title": "Comunicado sobre el tratamiento de datos personales en FAN ID", "date": "12 jul 2026", "url": "https://www.gob.mx/buengobierno/prensa/buen-gobierno-sanciona-a-la-federacion-mexicana-de-futbol-con-42-8-millones-de-pesos-por-violaciones-a-la-proteccion-de-datos-personales"},
    {"id": "dfb", "publisher": "DFB", "title": "Cámaras de IA en los torneos de visorías juveniles", "date": "12 oct 2023", "url": "https://www.dfb.de/news/detail/sporttotal-wird-offizieller-partner-der-dfb-sichtungsturniere-255710"},
    {"id": "cbf", "publisher": "CBF", "title": "Driblab y la selección femenil de Brasil", "date": "21 jul 2026", "url": "https://www.cbf.com.br/selecao-brasileira/noticias/selecao-feminina-principal/a/cbf-contrata-driblab-para-fornecimento-de-dados-e-monitoramento-de-atletas-e-adversarios-a-selecao-feminina"},
    {"id": "ussf", "publisher": "U.S. Soccer", "title": "Renovación del archivo y licenciamiento con Veritone", "date": "6 sep 2023", "url": "https://www.ussoccer.com/stories/2023/09/us-soccer-and-veritone-renew-ai-and-monetization-partnership"},
    {"id": "jfa", "publisher": "JFA", "title": "Formación práctica en IA para entrenadores", "date": "30 nov 2026", "url": "https://jfa.jp/about_jfa/news/00037091/"}
  ]
};
