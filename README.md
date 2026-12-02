# Índice MX para la FMF

Open [the standalone FMF observatory](output/Observatorio-Liga-MX.html) in a browser. [The walkthrough](output/Recorrido-Indice-MX.mp4) shows the earlier Liga MX edition with Spanish captions. Spanish is the default. The ES / EN switch remembers the viewer’s explicit choice on this browser. The bilingual workbench, sources, national-team replays, fitted performance model, and assessment and business-case PDFs in both languages are embedded in the standalone file. For the editable edition, open `index.html` or `liga.html`. The research build steps below update both offline editions.

## Meeting route

1. **Visorías.** The default landing follows FMF's El Camino programme. Explore the 32-state coverage map, select a state or play the calendar. The snapshot of 1 December 2026 shows 21 completed visits across 20 states, with a second visit in the State of Mexico. Future dates retain the scheduled label. Individual evaluations and camp invitations require FMF records. [FMF public calendar](https://elcamino.fmf.mx/)
2. **Selección nacional.** Replay one of four event sequences involving Mexico at the 2018 World Cup. Select an event, read its tactical context and save a coaching observation. The source records annotated actions and their locations.
3. **Derechos comerciales.** Choose a national-team asset and territory, enter a collected fee, FMF's contractual share and fulfilment cost, and confirm the scenario's rights. The result shows modelled margin to FMF.
4. **Diagnóstico de IA.** Compare documented workflows, select the decision owner, then use the workshop to record evidence, assign ownership and choose a pilot. Open **Casos de inversión** to see who would own the capability, which decision it changes and what result to measure. The framework distinguishes the federation, shared operations, league and club.
5. **Liga MX.** Open this section for worked examples of league operations, match analysis and sponsorship. Their data show how a capability works. The federation's own rights, costs and decision process establish any FMF benefit.

## Player digital twins

Open **Gemelos digitales** in the federation menu. Start with Edson Álvarez in Mexico’s 2026 World Cup squad. Filter his passing network by opponent, switch between passes sent and received, or select a teammate. In the substitution simulator, choose the incoming player, the minute and the metric. The two distributions compare one shared position over 90 minutes. The percentage below the chart is the simulated chance of reaching the count you specify.

**Explorar red de jugadores** opens a separate squad workspace. Search the starter and replacements by name, shirt number or position. Compare up to four alternatives at the same substitution minute, or choose a second change to simulate three consecutive players occupying one position. They share one match-intensity draw and exactly 90 minutes. Solid edges use identified FIFA passes in 2026 and documented appearances in the same fixture for the other cohorts. Dashed edges show proposed rotations. The full-squad explorer exposes each player's observed links, including goalkeepers and unused reserves. A scenario link restores the squad, players, metric, substitution times and graph layer.

Select the 2018 World Cup for a replay of actual player events. Select Guadalajara or Tapatío for regular-season appearance timelines and same-competition goal scenarios. Seven players appeared on matchday lists for both clubs. The comparison links their records by league player ID. For any cohort, **Partido a partido** opens the match ledger, and **Validación y fuentes** includes out-of-sample results, source reports and an export of the scenario. The cohort snapshot contains observations from those competitions. It needs new source data to reflect subsequent matches.

The simulation uses partial pooling by position, seeded paired draws, and match-level variation. The evidence and reference populations stay within the edition under review. Participation minutes from FIFA include stoppage time. The 2018 and club series use regulation-minute exposure. The holdout evaluates actions given actual playing time. It does not test prospective selection, lineup interactions or medical outcomes.

To refresh the embedded observations, run the following from the repository root. The FIFA extractor needs Poppler’s `pdftotext`. The club extractor uses `uv` for its pinned Python dependency. Preserve the source caches to reproduce a snapshot offline.

```sh
python3 liga/twins/prepare_events.py
python3 liga/twins/prepare_fifa.py
uv run liga/twins/prepare_club.py
node liga/twins/audit_model.cjs
node liga/twins/audit_graph.cjs
python3 tools/empaquetar_liga.py
```

The 2026 national-team sources are FIFA technical and full-time reports. The 2018 national-team event records are an adaptation of Wyscout data released by Pappalardo and Massucco under CC BY 4.0. Club appearances, substitutions and goals were transcribed from Liga MX and Liga de Expansión referee reports. [FIFA Training Centre](https://www.fifatrainingcentre.com/en/fifa-world-cup-2026/tournament-page--fifa-world-cup-2026.php), [Wyscout source collection](https://doi.org/10.6084/m9.figshare.c.4415000.v5), [club match manifest](liga/twins/club_reports.json)

## League analytics demonstrations

1. **Pulso del partido.** Start at Pumas–Cruz Azul, minute 44. Open **Ver 3 victorias locales** to see every earlier home win from this two-goal deficit. Jump to the next goal at 46′, then 62′ and 84′. Search the archive by player, referee, club, venue or date. The CSV retains the match IDs and scores behind the selected frequency.
2. **Carrera a la liguilla.** Apply the 1–2 scenario to Atlas–Guadalajara on the last day of Clausura 2025. Guadalajara moves into tenth, replacing Pumas. Try the Tigres–Pumas example to change the same qualification place through a different match.
3. **Rendimiento.** Inspect Cruz Azul's 42 points against 29.7 expected in Apertura 2024. Click another club, brush a run of jornadas, then inspect the fixture forecast that produced its expected points. Open the out-of-time validation to inspect forecast calibration on a later tournament.
4. **Patrocinios.** Start with Apertura 2026. The preseason selection uses 306 prior matches. Compare its six fixtures with the early-calendar and host-only policies, then adjust the operator’s contractual share from 60% to 40%. The same illustrative MXN 4 million quote moves from a positive contribution of MXN 760,000 to a loss of MXN 40,000. The match records are observed. Contract terms, costs and availability of sponsorship inventory must be supplied by the operator.
5. **Sedes y asistencia.** Click Monterrey, choose goals, then inspect the 76–80 minute group. Open a linked match to see its event log. Switch to **Asistencia 2025–26** and change the crowd threshold to see the qualifying matches and their referee reports.

Under **Diagnóstico de IA**, open **Referentes internacionales** and select Belgium for a measured commercial result. Use **Evaluación interna** to record workshop evidence, **Plan a 90 días** to select a pilot and **Casos de inversión** to export the five-row matrix or download [the FMF business case](output/pdf/Capacidades-y-retorno-FMF.pdf). Save meeting findings to **Cuaderno** and download them. Rebuild the business case with `python3 tools/crear_caso_de_negocio.py` in a Python environment with ReportLab and Node on PATH.

## Source coverage

OpenFootball supplies 4,987 results, including 4,545 regular-season results and 442 postseason results, across 30 short tournaments. The two Kaggle datasets supply 2,876 fixture listings, including 63 without a final score, and 32,517 events. The 2,813 scored Kaggle fixtures overlap OpenFootball. The game-state explorer uses 2,095 regular-season games after reconciliation and administrative exclusions. The event log runs through May 2023 and the archival results through May 2025. An additional 459 scored regular-season fixtures cover Apertura 2025, Clausura 2026 and Apertura 2026 through 22 November 2026. This brings the workbench to 5,446 distinct scored matches. The newer matches come from three pinned Spanish Wikipedia revisions under CC BY-SA 4.0 and each includes a link to the Liga MX referee report. Of those 459, 458 list attendance. The performance view documents its forward-test sample separately.

The prep scripts and embedded data are in `liga/`. To rebuild the Kaggle file from the published ZIP archives, run `python3 liga/pulse/prepare.py <fixtures.zip> <events.zip>`. This checks both archive revisions against their SHA-256 hashes. [Kaggle fixtures](https://www.kaggle.com/datasets/gerardojaimeescareo/ligamx-matches-2016-2022), [Kaggle events](https://www.kaggle.com/datasets/gerardojaimeescareo/ligamx-events), [OpenFootball](https://github.com/openfootball/world/tree/779121b5fadcdafa20430444c88dac6ce20afe81/north-america/mexico)

# Entre líneas (estudio anterior)

Open **output/Entre-lineas-FMF.html** in Chrome, Safari or Edge. The studio, its data and models, and the research PDF are contained in one offline file. The [executive diagnostic](output/pdf/Diagnostico-IA-FMF.pdf) is also available separately. Original source links require internet access.

## An eight-minute meeting route

**1. Reconstruct the play.** Press **Reproducir la jugada**. The seven annotated actions from Héctor Herrera’s duel to Hirving Lozano’s goal in Moscow span 13.2 seconds. Select Hernández at **34:27**, choose **Probar otro destino**, and click a receiving zone or move it with the arrow keys. One grid column forward raises the gain in modeled expected threat from 1.35 to 3.15 percentage points, conditional on pass completion. Ask which video angles or tracking data a coach would need to judge whether the alternate pass was available. Save the finding.

**2. Challenge the camp decision.** Open **Atlas de sedes**. Play a round trip, then select **Fase de grupos** for Russia 2018. Moscow minimizes group-stage travel among the candidate host cities. Switch to the complete historical campaign and choose Samara on the map. The modeled total drops from 6,463 to 5,259 km, a saving of 1,204 km. The knockout path only became certain after the group stage. Ask what scenarios the logistics team would plan for and what hotel capacity or recovery constraints it would add. Save the scenario.

**3. Optimize for the federation.** Open **Mesa de competición** with Chivas selected. The club’s published Apertura 2026 draw anchors the six fixtures. **Completar liga** produces a compatible 54-match proposal. Return to the club controls, choose **Recorrido conjunto** and press **Optimizar cruces**. The club and its three visitors save 2,156 modeled km, yet the minimum league-wide completion rises by 293 km. Choose **Minimizar toda la liga** to find the 62,790 km proposal across all 18 clubs. Click a matrix cell to see its fixture and download the 54-row CSV. The model generates intergroup opponent assignments. Match dates, stadium availability, broadcast commitments and negotiated scheduling preferences are additional inputs for a production pilot. Save the finding.

**4. Leave with a decision.** Open **Cuaderno**, add the staff’s decision or open question next to each saved scenario, then export the session. The exported HTML retains the view, interpretation and source, and can be printed to PDF. Open **Diagnóstico** to inspect the Mexican evidence, international comparisons, assessment tests and three proposed 90-day pilots.

## Analytical scope

| Studio | What is observed | What is calculated |
| --- | --- | --- |
| Replay | Wyscout actors, times and locations for four 2018 World Cup attacks | Ball interpolation between events and a learned expected-threat surface trained on 1,630,193 actions in five leagues. Alternative destinations assume completion. |
| Atlas | Thirteen Mexico fixtures across the 2014, 2018 and 2026 World Cups and nine host cities | Geodesic round trips between a candidate base and each fixture city. Flight paths, team hotels and actual itineraries are outside the model. |
| Competing draws | Public Apertura 2026 reference opponents for Chivas, América and Atlas, the league’s intergroup rules, and club city coordinates | Exhaustive local assignments and reciprocal, constrained league completions. Distances represent city-center round trips. The full league draws are proposals. |

Each studio includes its methods, assumptions and original links. [Wyscout event data and license](https://doi.org/10.6084/m9.figshare.c.4415000.v5), [FIFA schedules](https://www.fifa.com/en/articles/match-schedule-fixtures-results-teams-stadiums), [FMF intergroup rules, article 23](https://fmf.mx/docs/reglamentos/532.pdf#page=13)

## Working files

- `entre-lineas.html` opens the editable edition of Entre líneas. `studio/replay`, `studio/atlas` and `studio/competition` hold their respective data preparation scripts and browser implementations.
- [Mexican cases](liga/evidence/mexico.js), [international peers](liga/evidence/peers.js) and [assessment and pilots](liga/evidence/fieldwork.js) are the shared source records for both apps and the PDF. [INVESTIGACION.md](INVESTIGACION.md) summarizes the management decision and how to interpret the evidence.
- `output/Recorrido-FMF.mp4` is a recorded walkthrough of the actual application, with Spanish captions.

## Rebuild the research deliverables

From the repository root, use Python 3 with ReportLab installed. Regenerate the Spanish and English assessment and business-case PDFs, then embed the relevant files in each standalone edition.

```sh
python3 tools/crear_informe.py
python3 tools/crear_caso_de_negocio.py
python3 tools/empaquetar_liga.py
python3 tools/empaquetar.py
```

The research cutoff is 1 December 2026. Each case has a stable ID, named actor, evidence stage, reference period, finding, boundary, artifact request, proposed KPI and source links. Keep proposal thresholds distinct from observed results. Update the Markdown summary when the conclusions change.

## Archival photographs

Dmitri Sadovnikov / soccer.ru photographed Mexico–Germany on 17 June 2018. The earlier Entre líneas opening uses original match photographs of Lozano and the Mexican celebration. Cropping and color treatment were applied for display. The photographs and the visual adaptations retain the CC BY-SA 3.0 license. [Lozano](https://commons.wikimedia.org/wiki/File:Ger-Mex_(10).jpg), [Celebration](https://commons.wikimedia.org/wiki/File:Ger-Mex_(13).jpg), [License](https://creativecommons.org/licenses/by-sa/3.0/)

The walkthrough includes the same photographs. Cartographic and statistical credits are available under each studio’s method and source controls.
