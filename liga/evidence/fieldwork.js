window.FMF_FIELDWORK = {
  "dimensions": [
    {
      "id": "cartera", "title": "Cartera y responsables", "owner": "Dirección y CITEC",
      "question": "¿Quién puede ampliar, renegociar o cerrar un servicio de IA?",
      "artifact": "Cartera de contratos y pilotos, costo anual, titular del presupuesto y acta de la última decisión.",
      "test": "Elegir dos servicios que se solapen. Seguir cada factura hasta el equipo usuario y la decisión que habilita.",
      "metric": "Servicios con costo, responsable y revisión de resultados / servicios activos.",
      "decision": "Consolidar licencias duplicadas. Priorizar una inversión cuando su responsable pueda mostrar qué decisión mejorará."
    },
    {
      "id": "datos", "title": "Calidad e intercambio", "owner": "CITEC y responsables de inteligencia deportiva de los clubes",
      "question": "¿Llega a selecciones un expediente de rendimiento utilizable dentro del plazo?",
      "artifact": "Registros de carga de cuatro jornadas consecutivas, catálogo de identificadores y una exportación autorizada de dos clubes.",
      "test": "Reconciliar partido, jugador, minutos y unidades. Contar cargas tardías, archivos duplicados y registros que requieran corrección manual.",
      "metric": "Cargas válidas en 24 h / cargas esperadas. Medir también el tiempo de conciliación.",
      "decision": "Corregir identificadores y exportaciones en el origen antes de comprar otra herramienta de análisis."
    },
    {
      "id": "adopcion", "title": "Adopción en el vestidor", "owner": "CITEC, cuerpos técnicos y analistas de selecciones",
      "question": "¿Qué entregable de IA utiliza un técnico al preparar un partido?",
      "artifact": "Dos informes recientes con historial de revisión, registro de actividad por rol y agenda de la reunión técnica.",
      "test": "Reconstruir un informe desde el evento o video hasta la decisión del entrenador. Repetir con un segundo analista.",
      "metric": "Informes utilizados en reunión / informes entregados. Mediana de minutos hasta aprobación, incluida la revisión.",
      "decision": "Ampliar a otra selección si el flujo se puede repetir con igual calidad y menor tiempo."
    },
    {
      "id": "control", "title": "Derechos y supervisión", "owner": "Jurídico, protección de datos y responsable de cada proceso",
      "question": "¿Puede el equipo demostrar el derecho de uso y corregir una salida errónea?",
      "artifact": "Finalidad autorizada, derechos sobre datos y video, permisos vigentes, un ejemplo de corrección y su registro.",
      "test": "Tomar una fuente del piloto y seguir quién la recibió, para qué fin, quién validó la salida y cómo podría retirarse o corregirse.",
      "metric": "Insumos con finalidad y permisos verificados / insumos del piloto. Salidas sensibles revisadas / salidas sensibles.",
      "decision": "Excluir los insumos sin derechos acreditados y asignar revisión humana antes de la siguiente prueba."
    },
    {
      "id": "personas", "title": "Capacidad interna", "owner": "Formación, CITEC y analistas de clubes",
      "question": "¿Puede el equipo repetir el trabajo sin asistencia del proveedor?",
      "artifact": "Guía de operación, ejemplos de fallos frecuentes, materiales de formación y responsable de soporte interno.",
      "test": "Pedir a un usuario nuevo y a uno habitual que resuelvan el mismo caso. Observar dónde solicitan ayuda y qué errores detectan.",
      "metric": "Tareas aceptadas sin asistencia / tareas intentadas por rol. Minutos de soporte por tarea.",
      "decision": "Invertir en formación o simplificar el flujo donde la dependencia del proveedor impida repetirlo."
    },
    {
      "id": "valor", "title": "Retorno y atribución", "owner": "Finanzas, Comercial y dueño del proceso",
      "question": "¿Qué ingreso, ahorro o mejora de calidad se puede atribuir al cambio?",
      "artifact": "Costo total del proceso, registro de ventas o entregas aprobadas y línea base comparable en el mismo periodo.",
      "test": "Incluir licencias, integración, revisión y correcciones. Contrastar con el proceso vigente y documentar cambios de rival, sede o inventario.",
      "metric": "Margen incremental cobrado por activación o costo completo por entrega aprobada, según el proceso.",
      "decision": "Financiar la ampliación cuando la mejora se sostiene con el costo completo y una persona responde por ella."
    }
  ],
  "pilots": [
    {
      "id": "deportivo", "title": "Informe de rival", "owner": "Dirección de selecciones y CITEC",
      "value": "Liberar tiempo de analista para preparar entrenamientos y sesiones de video.",
      "baseline": "Días 1–30. Cronometrar selección de jugadas, redacción, revisión y correcciones del informe vigente. Registrar licencias y horas por informe aceptado.",
      "test": "Días 31–60. Preparar 20 notas de jugada por ambos métodos. Alternar el orden y los analistas. Un revisor contrasta la nota con el video y el evento fuente.",
      "gate": "Días 61–90. Se propone exigir 19 de 20 notas aceptadas en primera revisión y una reducción de al menos 30 % en la mediana de tiempo total. Repetir con otro analista antes de ampliar.",
      "control": "El entrenador decide. Etiquetar las alternativas de pase como hipótesis y detener la prueba si faltan derechos de video."
    },
    {
      "id": "comercial", "title": "Inventario de patrocinio", "owner": "Comercial, Finanzas y titular de derechos",
      "value": "Vender inventario con margen y verificar que el patrocinador recibió la activación contratada.",
      "baseline": "Días 1–30. Elegir un formato con derechos confirmados. Reunir precio cobrado, descuentos, costos y comprobantes de entrega de operaciones comparables.",
      "test": "Días 31–60. Probar propuestas asistidas y habituales en inventario comparable. Registrar rival, sede, capacidad y tipo de cliente. Conservar también propuestas rechazadas.",
      "gate": "Días 61–90. Comparar margen cobrado por oportunidad elegible, incluida la no vendida, y cumplimiento de entrega. Ampliar si el margen incremental cubre operación, venta y tecnología. Si la muestra es insuficiente, extender la prueba.",
      "control": "Acordar derechos con la liga, el club o el estadio según el inventario. Usar asistencia agregada. Las entradas al estadio por sí solas no miden exposición ni ingreso."
    },
    {
      "id": "archivo", "title": "Licencias del archivo", "owner": "Contenidos, Jurídico y Comercial",
      "value": "Recuperar clips utilizables más rápido y convertir solicitudes de terceros en licencias facturables.",
      "baseline": "Días 1–30. Seleccionar solicitudes reales de búsqueda y documentar tiempo, derechos por territorio, vigencia y ventas cobradas cuando existan.",
      "test": "Días 31–60. Buscar el mismo material con etiquetado asistido y con el catálogo actual. Un editor verifica identidad, evento, calidad y derechos de cada clip entregado.",
      "gate": "Días 61–90. Exigir derechos verificados en todas las entregas. Contrastar costo por clip aprobado; contabilizar margen por licencias sólo cuando haya ventas cobradas.",
      "control": "Registrar restricciones territoriales, de vigencia y de uso. Los clips con derechos dudosos quedan fuera del catálogo comercial."
    }
  ],
  "comparisons": [
    {"peer":"bel-rbfa-boletos","mexico":"mx-fan-engagement","measure":"Boletos comprados por cada mil aficionados elegibles contactados, frente a una audiencia de control.","caveat":"Emparejar canal, precio, rival y sede. La asistencia de dos partidos distintos no identifica el efecto de la segmentación."},
    {"peer":"eng-fa-preparacion","mexico":"mx-ai-pro","measure":"Mediana de minutos por informe de rival aprobado, incluida la revisión humana.","caveat":"Usar el mismo entregable, cobertura de video y criterios de aceptación. Separar tiempo de cómputo y tiempo de trabajo."},
    {"peer":"ven-fvf-visoria","mexico":"mx-captura","measure":"Jugadores con video evaluado por un visor / universo elegible, por región, edad y rama.","caveat":"En México se documenta la captura. Para comparar cobertura de visoría hace falta enlazar cada grabación con una evaluación."},
    {"peer":"ita-figc-resumenes","mexico":"mx-contenidos","measure":"Partidos con resumen aprobado y publicado dentro de la ventana editorial / partidos con derechos disponibles.","caveat":"Italia documenta una competición y México un club. Igualar rama, derechos y número de partidos antes de comparar."},
    {"peer":"usa-ussf-derechos","mexico":"mx-contenidos","measure":"Costo por clip localizado con derechos verificados y margen cobrado por licencia.","caveat":"Publicar en canales propios y vender licencias son flujos distintos. Verificar los derechos que permiten pasar de uno a otro."},
    {"peer":"bra-cbf-arbitraje","mexico":"mx-arbitraje","measure":"Mediana de segundos desde la alerta hasta la resolución. Separar revisiones con corrección humana.","caveat":"Igualar definición de inicio y fin, tipo de jugada y cobertura de cámaras. Revisar discrepancias junto con el árbitro."},
    {"peer":"deu-dfb-torneos","mexico":"mx-captura","measure":"Partidos juveniles con video utilizable revisado por un visor / partidos programados en el mismo torneo.","caveat":"Comparar categorías y condiciones de captura equivalentes. Contabilizar las jugadas que requieren revisión manual."},
    {"peer":"bra-cbf-femenil","mexico":"mx-sportian","measure":"Ligas femeniles con seguimiento activo y jugadoras con informe revisado antes de una convocatoria.","caveat":"Verificar módulos activados, licencias y minutos cubiertos en cada liga. Un contrato establece acceso, no frecuencia de uso."},
    {"peer":"jpn-jfa-formacion","mexico":"mx-citec","measure":"Entrenadores o analistas que repiten una tarea sin ayuda a los 30 días / participantes formados.","caveat":"Japón publica formación para entrenadores y el CITEC coordina proveedores y usuarios. Alinear tarea y rol para probar transferencia."}
  ],
  "references": [
    {"publisher":"NIST","title":"AI Risk Management Framework 1.0 · funciones y resultados","date":"2023","url":"https://airc.nist.gov/airmf-resources/airmf/5-sec-core/"},
    {"publisher":"FIFA","title":"EPTS · formato de intercambio de datos de seguimiento","date":"2026","url":"https://inside.fifa.com/en/innovation/standards/epts/research-development-epts-standard-data-format"},
    {"publisher":"FIFPRO","title":"Carta de derechos sobre los datos de los futbolistas profesionales","date":"2022","url":"https://www.fifpro.org/en/articles/2022/09/charter-of-player-data-rights-launched-for-professional-footballers"}
  ]
};
