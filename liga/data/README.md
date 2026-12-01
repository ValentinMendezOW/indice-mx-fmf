# Archivo de partidos de Liga MX varonil

El archivo reúne 4,987 resultados del 23 de julio de 2010 al 25 de mayo de 2025. Incluye 30 torneos cortos, 28 identificadores de club, 4,545 marcadores de fase regular y 442 de fase final. En 29 torneos completos, cada pareja de clubes se enfrentó una vez en fase regular. El Clausura 2020 tiene 90 partidos con resultado. El Apertura 2019 tuvo 19 clubes, 19 jornadas y un descanso por equipo.

## Procedencia

Los 15 archivos de OpenFootball cubren las temporadas 2010/11 a 2024/25. La preparación fija la revisión `779121b5fadcdafa20430444c88dac6ce20afe81`. El repositorio ofrece los datos bajo CC0. Los identificadores distinguen los clubes tal como los nombra la fuente. Los colores y las abreviaturas pertenecen a la gráfica de la aplicación. [Archivos originales](https://github.com/openfootball/world/tree/779121b5fadcdafa20430444c88dac6ce20afe81/north-america/mexico) · [Licencia](https://github.com/openfootball/world/blob/779121b5fadcdafa20430444c88dac6ce20afe81/LICENSE.md)

El contraste utiliza `2016-2024_liga_mx.csv` de Gerardo Jaime Escareño en Kaggle. La descarga contiene otros dos CSV con periodos superpuestos. El cruce utiliza sólo el corte más amplio y comprueba su SHA-256 `3c26c4c39c5d87c25d48471c49d6f4a659d506a30b7fe02012bdeaf98ad5fe58`. El análisis minuto a minuto combina esos partidos con el catálogo separado de eventos mediante el ID de Kaggle. [Calendario y resultados](https://www.kaggle.com/datasets/gerardojaimeescareo/ligamx-matches-2016-2022) · [Eventos](https://www.kaggle.com/datasets/gerardojaimeescareo/ligamx-events)

## Validaciones y correcciones

El cruce une torneo, fase, local, visitante y fechas separadas por un máximo de un día para considerar el calendario UTC de Kaggle. Se enlazaron uno a uno los 2,813 encuentros con marcador. Las 63 filas restantes de Kaggle corresponden a calendario sin resultado. Coincidieron 2,811 marcadores a 90 minutos. En las filas que aportan el dato, todas las jornadas regulares y los resultados al descanso son consistentes.

| Encuentro | Tratamiento |
| --- | --- |
| Morelia–América, semifinal de ida del Apertura 2019 | OpenFootball repetía el partido de vuelta con los equipos invertidos. La ida se jugó el 5 de diciembre. Morelia ganó 2–0 tras llegar 1–0 al descanso. Contraste con Kaggle `291777` y la [transmisión de TV Azteca](https://www.tvazteca.com/aztecadeportes/liga-mx/notas-liga-mx/notas/2020-04-09-12-47/revive-la-semifinal-de-ida-del-apertura-2019-entre-monarcas-y-america). |
| Puebla–América, cuartos de final de ida del Clausura 2022 | Se ajustó la fecha del 10 al 11 de mayo, de acuerdo con Kaggle `861502` y la [previa oficial de Club América](https://www.clubamerica.com.mx/noticias/previo-puebla-vs-america-cuartos-de-final-ida). |
| Atlas–América, Clausura 2021 | Se conserva el 3–0 administrativo. Kaggle `652861` registra el 0–2 en cancha. |
| Querétaro–Atlas, Clausura 2022 | Se conserva el 0–3 administrativo. Kaggle `816403` registra el 0–1 al interrumpirse el partido. |

Los 17 partidos de Toluca en el Clausura 2025 reconstruyen sus 11 victorias, cuatro empates, dos derrotas, 41 goles y 37 puntos. El palmarés del club confirma esas cifras, el liderato y el título. La posición, los puntos y la diferencia de goles de los 18 clubes coinciden con la tabla de la jornada 17 publicada por TUDN. [Palmarés de Toluca](https://www.tolucafc.com/palmares-clausura-2025) · [Tabla de la jornada 17](https://www.tudn.com/futbol/liga-mx/donde-ver-jornada-17-clausura-2025-liga-mx-partidos-resultados-tabla-general)

## Interpretación

- `window.LIGA_DATA.matches` contiene un registro por encuentro, ordenado por fecha y clave. `date` es el día civil publicado. `round` indica la jornada asignada. Un aplazamiento puede invertir ese orden. Una reconstrucción por jornada incorpora los resultados de toda la jornada, incluso si se jugaron después.
- `tournament` identifica un torneo corto, por ejemplo `C2025`. `stage` toma `regular` o `playoff`. En fase final `round` es nulo y `phase` conserva el nombre de la eliminatoria.
- `home` y `away` son claves de `window.LIGA_DATA.clubs`. `gh` y `ga` son marcadores a 90 minutos con tiempo añadido, o adjudicados en los registros con `awarded: true`. `htH` y `htA` indican el descanso y son nulos en las dos adjudicaciones. En un 0–0 reglamentario se deduce el 0–0 del descanso cuando la fuente sólo consigna el resultado final.
- Veinte eliminatorias incluyen `scoreDetail` para conservar la anotación de tiempo extra o penales. El ganador de una serie depende también del acumulado y del reglamento correspondiente.
- `window.LIGA_DATA.tournaments` incluye año nominal, número de clubes, máxima jornada registrada y conteos por etapa. `complete` verifica el calendario regular. La fase de acceso a liguilla y los criterios de desempate variaron. Una tabla que suma resultados por encuentro requiere incorporar por separado los descuentos disciplinarios de puntos. El reglamento 2024/25 establece la clasificación directa de los seis primeros y el play-in de los puestos siete a diez. [Reglamento FMF 2024/25](https://fmf.mx/docs/reglamentos/435.pdf#page=9)

## Reproducción

Desde la raíz del proyecto, `python3 liga/data/prepare.py` descarga las fuentes fijadas y regenera `matches.js` con la biblioteca estándar de Python. `--cache /ruta/a/cache` conserva una copia por temporada para reconstrucciones sin red. Después de descargar el ZIP de partidos de Kaggle, `python3 liga/data/verify_kaggle.py /ruta/partidos.zip` genera `audit.js`. El verificador comprueba la huella del CSV y rechaza cruces duplicados.

## Ampliación de julio de 2025 a noviembre de 2026

`holdout.js` conserva una segunda colección, separada de `matches.js`. Contiene los 459 partidos de fase regular del Apertura 2025, Clausura 2026 y Apertura 2026, desde el 11 de julio de 2025 hasta el 22 de noviembre de 2026. Cada uno de los 153 encuentros de cada torneo incluye jornada, fecha, local, visitante, marcador, estadio y enlace al informe arbitral de Liga MX. Hay asistencia publicada en 458 encuentros. El cero de América–Pachuca en el Apertura 2025 corresponde a un encuentro a puerta cerrada. La ausencia de dato en San Luis–Juárez de la jornada 16 del Apertura 2026 se conserva como `null`.

Datos adaptados de los colaboradores de Wikipedia en español. Se extrajeron las tablas por jornada y se normalizaron equipos, fechas, nombres de estadio y cifras de espectadores. La adaptación `holdout.js` se comparte bajo **CC BY-SA 4.0**, con atribución, enlace a la licencia y las revisiones de origen. Las cifras de asistencia suman ingresos registrados a los encuentros. Una persona puede aparecer en el conteo de varios partidos. [Apertura 2025, revisión 175210291](https://es.wikipedia.org/w/index.php?title=Torneo_Apertura_2025_%28M%C3%A9xico%29&oldid=175210291) · [Clausura 2026, revisión 175234542](https://es.wikipedia.org/w/index.php?title=Torneo_Clausura_2026_%28M%C3%A9xico%29&oldid=175234542) · [Apertura 2026, revisión 176537513](https://es.wikipedia.org/w/index.php?title=Torneo_Apertura_2026_%28M%C3%A9xico%29&oldid=176537513) · [Licencia CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

En cada torneo, 17 jornadas aportan nueve resultados cada una. A partir de esos encuentros se reconstruyeron los partidos jugados, victorias, empates, derrotas, goles a favor, goles en contra, diferencia de goles y puntos para los 18 clubes. Los 432 valores coinciden con las tablas publicadas por Guadalajara. [Apertura 2025](https://www.chivasdecorazon.com.mx/en/estadisticas/tabla_general/Apertura-2025) · [Clausura 2026](https://www.chivasdecorazon.com.mx/en/estadisticas/tabla_general/Clausura-2026) · [Apertura 2026](https://www.chivasdecorazon.com.mx/en/estadisticas/tabla_general/Apertura-2026)

`python3 liga/data/prepare_holdout.py` reproduce la ampliación a partir de las revisiones fijadas y requiere `beautifulsoup4`. `--cache /ruta/a/cache` permite preservar las páginas por ID de revisión. El archivo usa los mismos identificadores de club que la base histórica. Cada uno de los 459 resultados conserva la referencia individual de la liga en `report`.
