"""Render the executive diagnostic from the same research records as the website."""

import json
from contextvars import ContextVar
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

ROOT = Path(__file__).resolve().parents[1]
PDFS = {"es": "Diagnostico-IA-FMF.pdf", "en": "FMF-AI-Assessment.pdf"}
language = ContextVar("report_language", default="es")


def tr(spanish, english):
    return english if language.get() == "en" else spanish

WIDTH, HEIGHT = letter
LEFT, RIGHT = 41, WIDTH - 41
CONTENT = RIGHT - LEFT
PAPER, DARK, INK = "#FFFEF8", "#102E31", "#193C3B"
TEAL, SECOND, RULE = "#00685E", "#435D59", "#A7B7AE"
LIME, LIGHT = "#D8ED75", "#E9F1E9"
STAGES_ES = ("Propósito", "Acceso", "Uso", "Impacto")
CRITERIA_ES = ("Finalidad o compromiso publicado.", "Herramienta disponible, contrato o piloto.",
            "Trabajo realizado en un proceso identificable.",
            "Resultado medido frente a una línea base comparable.")

STAGES_EN = ("Purpose", "Access", "Use", "Impact")
CRITERIA_EN = ("Published purpose or commitment.", "Available tool, contract or pilot.",
               "Documented work within an identifiable process.",
               "Result measured against a comparable baseline.")


def read_data(name):
    source = (ROOT / f"liga/evidence/{name}{tr('', '.en')}.js").read_text()
    return json.loads(source.split(" = ", 1)[1].strip().removesuffix(";"))


def register_fonts():
    for name, filename in {
        "Display": "barlow-condensed-700.ttf", "Body": "dm-sans-400.ttf",
        "Medium": "dm-sans-500.ttf", "Bold": "dm-sans-700.ttf",
    }.items():
        pdfmetrics.registerFont(TTFont(name, ROOT / "assets/fonts" / filename))


def paragraph(value, size=10.4, face="Body", color=INK, leading=None, markup=False):
    return Paragraph(value if markup else escape(str(value)), ParagraphStyle(
        name=face, fontName=face, fontSize=size, leading=leading or size * 1.38,
        textColor=colors.HexColor(color), splitLongWords=True,
    ))


def place(pdf, block, x, top, width):
    _, height = block.wrap(width, HEIGHT)
    if pdf is not None:
        block.drawOn(pdf, x, HEIGHT - top - height)
    return top + height


def text(pdf, word, x, top, width, **style):
    return place(pdf, paragraph(word, **style), x, top, width)


def rule(pdf, x, top, right, color=RULE, weight=.65):
    if pdf is None:
        return
    pdf.setStrokeColor(colors.HexColor(color))
    pdf.setLineWidth(weight)
    pdf.line(x, HEIGHT - top, right, HEIGHT - top)


def rect(pdf, x, top, width, height, color):
    pdf.setFillColor(colors.HexColor(color))
    pdf.rect(x, HEIGHT - top - height, width, height, fill=1, stroke=0)


def field(pdf, label, value, x, top, width):
    y = text(pdf, label, x, top, width, size=8.3, face="Bold", color=TEAL)
    return text(pdf, value, x, y+2, width, size=10.1, leading=13.6)


def paired(pdf, left, right, top, full=CONTENT):
    width = (full-18)/2
    return max(field(pdf, *left, LEFT, top, width),
               field(pdf, *right, LEFT+width+18, top, width))


def source_row(pdf, source, x, top, width):
    link = escape(source['url'], {'"': '&quot;'})
    date = source.get('date', '')
    title = f"{source['publisher']}, {source['title']}"
    if date:
        title += f" ({date})"
    markup = f'<link href="{link}" color="{TEAL}"><u>{escape(title)}</u></link>'
    return text(pdf, markup, x, top, width, size=8.4, leading=10.8, markup=True)


def case_block(pdf, item, top):
    rule(pdf, LEFT, top, RIGHT, TEAL, 1.2)
    line = f"{item['country']}, {item['actor']}    /    {item['when']}    /    {tr(STAGES_ES, STAGES_EN)[item['stage']-1]}"
    y = text(pdf, line, LEFT, top+7, CONTENT, size=8.7, face="Bold", color=SECOND)
    y = text(pdf, item['title'], LEFT, y+3, CONTENT, size=22, leading=24, face="Display", color=DARK)
    y = text(pdf, item['finding'], LEFT, y+4, CONTENT, size=10.7, leading=14.6)
    y = field(pdf, tr("Alcance de la evidencia", "What the evidence establishes"), item['boundary'], LEFT, y+6, CONTENT)
    y = paired(pdf, (tr("Qué pedir a la FMF", "Evidence to request from FMF"), item['request']), (tr("Indicador que conviene medir", "Proposed indicator"), item['kpi']), y+7)
    for source in item['sources']:
        y = source_row(pdf, source, LEFT, y+4, CONTENT)
    return y


def comparison_block(pdf, item, top):
    rule(pdf, LEFT, top, RIGHT, TEAL, 1.2)
    width = (CONTENT-18)/2
    headings = []
    for x, case, destination in ((LEFT, item['peer_case'], 'peers'),
                                 (LEFT+width+18, item['mexico_case'], 'mexico')):
        y = text(pdf, case['country'], x, top+6, width, size=8.8, face="Bold", color=TEAL)
        y = text(pdf, case['title'], x, y+2, width, size=17, leading=18, face="Display", color=DARK)
        if pdf is not None:
            pdf.linkRect('', destination+"-"+case['id'], (x, HEIGHT-y-2, x+width, HEIGHT-top-6), relative=0)
        headings.append(y)
    return paired(pdf, (tr("Medida comparable", "Comparable measure"), item['measure']),
                  (tr("Diferencias por controlar", "Differences to account for"), item['caveat']), max(headings)+6)


def dimension_block(pdf, item, top):
    rule(pdf, LEFT, top, RIGHT, TEAL, 1.2)
    y = text(pdf, item['owner'], LEFT, top+7, CONTENT, size=9.2, face="Bold", color=SECOND)
    y = text(pdf, item['title'], LEFT, y+3, CONTENT, size=22, leading=24, face="Display", color=DARK)
    y = text(pdf, item['question'], LEFT, y+4, CONTENT, size=11.4, face="Medium")
    y = paired(pdf, (tr("Documento o registro", "Document or record"), item['artifact']), (tr("Comprobación", "Field test"), item['test']), y+8)
    return paired(pdf, (tr("Medición", "Measurement"), item['metric']), (tr("Decisión", "Decision"), item['decision']), y+7)


def pilot_block(pdf, item, top):
    rule(pdf, LEFT, top, RIGHT, TEAL, 1.2)
    y = text(pdf, item['owner'], LEFT, top+7, CONTENT, size=9.2, face="Bold", color=SECOND)
    y = text(pdf, item['title'], LEFT, y+3, CONTENT, size=22, leading=24, face="Display", color=DARK)
    y = text(pdf, item['value'], LEFT, y+4, CONTENT, size=10.8, face="Medium")
    y = paired(pdf, (tr("Línea base", "Baseline"), item['baseline']), (tr("Prueba", "Test"), item['test']), y+8)
    return paired(pdf, (tr("Criterio para ampliar", "Decision to expand"), item['gate']), (tr("Control mínimo", "Required control"), item['control']), y+7)


def paginate(records, render, limit=3):
    """Measure actual text before allocating pages. Keep each dossier together."""
    pages, page, y = [], [], 139
    for record in records:
        end = render(None, record, y)
        if page and (end > 725 or len(page) >= limit):
            pages.append(page)
            page, y = [], 139
            end = render(None, record, y)
        if end > 725:
            raise ValueError(f"Record too long for one page: {record.get('id')}")
        page.append(record)
        y = end+19
    if page:
        pages.append(page)
    return pages


def chrome(pdf, page, total, heading=None):
    rect(pdf, 0, 0, WIDTH, HEIGHT, PAPER)
    if heading:
        text(pdf, tr("ÍNDICE MX   /   INTELIGENCIA FEDERATIVA", "ÍNDICE MX   /   FEDERATION OPERATIONS"), LEFT, 23, 320, size=8.5, face="Bold", color=TEAL)
        text(pdf, tr("1 DICIEMBRE 2026", "1 DECEMBER 2026"), RIGHT-86, 23, 86, size=8.5, face="Bold", color=SECOND)
        rule(pdf, LEFT, 41, RIGHT)
        text(pdf, heading[0], LEFT, 51, CONTENT, size=33, leading=36, face="Display", color=DARK)
        end = text(pdf, heading[1], LEFT, 94, CONTENT, size=10.5, leading=14.5, color=SECOND)
        if end > 131:
            raise ValueError("Section introduction overflows.")
    rule(pdf, LEFT, 746, RIGHT)
    text(pdf, tr("Federación Mexicana de Futbol   /   Diagnóstico preliminar de IA", "Mexican Football Federation   /   Preliminary AI assessment"), LEFT, 755, 410, size=8.3, color=SECOND)
    text(pdf, f"{page:02d}  /  {total:02d}", RIGHT-41, 755, 45, size=8.3, face="Bold", color=TEAL)


def cover(pdf, mx, peers, fieldwork):
    rect(pdf, 0, 0, WIDTH, 277, DARK)
    text(pdf, tr("ÍNDICE MX   /   FEDERACIÓN MEXICANA DE FUTBOL", "ÍNDICE MX   /   MEXICAN FOOTBALL FEDERATION"), LEFT, 29, 390, size=9.8, face="Bold", color=LIME)
    text(pdf, tr("1 DIC 2026", "1 DEC 2026"), RIGHT-69, 29, 80, size=9.7, face="Medium", color="#B8CEC1")
    rule(pdf, LEFT, 54, RIGHT, "#4C6D67")
    text(pdf, tr("Inteligencia artificial<br/>en la Federación", "Artificial intelligence<br/>at the federation"), LEFT, 76, CONTENT, size=53, leading=52, face="Display", color=PAPER, markup=True)
    text(pdf, tr("Diagnóstico de capacidades y decisiones de inversión", "An assessment of capabilities and investment decisions"), LEFT, 210, CONTENT, size=17, face="Medium", color=LIME)
    for j, (number, label) in enumerate([
        (len(mx), tr("casos en México", "Mexican cases")), (len(peers), tr("casos internacionales", "international cases")),
        (len(fieldwork['dimensions']), tr("áreas por evaluar", "areas to assess")), (len(fieldwork['pilots']), tr("pilotos propuestos", "proposed pilots")),
    ]):
        x = LEFT+j*(CONTENT/4)
        text(pdf, str(number), x, 297, 110, size=31, leading=32, face="Display", color=TEAL)
        text(pdf, label, x, 334, CONTENT/4-8, size=9.7, face="Medium", color=INK)
        pdf.linkRect('', ('mexico', 'peers', 'dimensions', 'pilots')[j],
                     (x, HEIGHT-352, x+CONTENT/4-7, HEIGHT-294), relative=0)
    rule(pdf, LEFT, 361, RIGHT)
    y = text(pdf, tr("Qué sabemos hoy", "What the public record shows"), LEFT, 379, CONTENT, size=25, leading=28, face="Display", color=DARK)
    y = text(pdf, tr("El Camino utiliza visores de Selecciones Nacionales para observar a futbolistas sub-14 y sub-15. El 19 de noviembre de 2026 la FMF informó que había visitado 16 de 32 entidades. La primera ficha identifica esta actividad y la fuente. La documentación pública deja pendiente comprobar el uso de IA en el programa.", "Through El Camino, national-team scouts observe U14 and U15 players. On 19 November 2026, FMF reported visits to 16 of 32 states. The first case identifies the activity and its source. The programme’s current AI use requires internal verification."), LEFT, y+8, CONTENT, size=12.3, leading=17.2)
    y = text(pdf, tr("Qué decisión proponemos", "The proposed starting decision"), LEFT, y+22, CONTENT, size=25, leading=28, face="Display", color=DARK)
    y = text(pdf, tr("Empezar por una decisión de la FMF. Selecciones puede revisar la cobertura de visoría y decidir dónde volver. Comercial puede evaluar el margen de activaciones con derechos confirmados. Acordar un responsable, una línea base y un criterio de continuidad antes de invertir.", "Start with a decision FMF owns. National Teams can review scouting coverage and decide where to return. Commercial can test contribution margin on activations with confirmed rights. Agree on an owner, a baseline and a decision rule before investing."), LEFT, y+8, CONTENT, size=12.3, leading=17.2)
    y = text(pdf, tr("Cómo leer los casos", "How to read the cases"), LEFT, y+18, CONTENT, size=17, leading=19, face="Display", color=TEAL)
    y = text(pdf, tr("Cada ficha identifica al actor, fecha, estado documentado, alcance y fuente. Una prueba, un contrato o una competición organizada por un tercero aportan evidencias diferentes. La documentación pública disponible deja por validar la madurez global, las tasas de uso y el retorno financiero de la FMF.", "Each case identifies the operator, date, documented stage, scope and source. A trial, a contract and a competition run by another organisation provide different evidence. Federation-wide maturity, adoption and attributable financial returns require internal validation."), LEFT, y+6, CONTENT, size=10.3, leading=14.2, color=SECOND)
    if y > 730:
        raise ValueError("Cover overflows.")


def method(pdf, mexico, peers, references):
    y = 139
    for i, (name, criterion) in enumerate(zip(tr(STAGES_ES, STAGES_EN), tr(CRITERIA_ES, CRITERIA_EN)), 1):
        rule(pdf, LEFT, y, RIGHT)
        text(pdf, name, LEFT, y+8, 95, size=17, leading=19, face="Display", color=TEAL)
        y = max(y+45, text(pdf, criterion, LEFT+102, y+10, CONTENT-111, size=10.6)+13)
    y = text(pdf, tr("Qué observamos en la muestra", "What the sample shows"), LEFT, y+12, CONTENT, size=22, leading=24, face="Display", color=DARK)
    labels = (tr("Selección de casos", "Case selection"),) + tr(STAGES_ES, STAGES_EN)
    col = (CONTENT-150)/4
    rect(pdf, LEFT, y+8, CONTENT, 24, DARK)
    for j, label in enumerate(labels):
        x = LEFT+8 if j==0 else LEFT+150+(j-1)*col+5
        text(pdf, label, x, y+14, 130 if j==0 else col-8, size=8.9, face="Bold", color=PAPER)
    y += 34
    for label, cases in ((tr("México", "Mexico"), mexico), (tr("Referentes internacionales", "International benchmarks"), peers)):
        text(pdf, label, LEFT+8, y+2, 139, size=9.5, face="Medium")
        for idx in range(4):
            count = sum(c['stage'] == idx+1 for c in cases)
            text(pdf, str(count), LEFT+155+idx*col, y+1, col-8, size=11, face="Bold", color=TEAL)
        y += 23
        rule(pdf, LEFT, y, RIGHT)
    y = text(pdf, tr("Cada caso cuenta una vez, en el último hito acreditado. La selección es intencional y corresponde a procesos publicados con fuentes primarias. Una cifra de cobertura, los años de contrato o la precisión técnica anunciada requieren un indicador de negocio y una comparación para acreditar impacto.", "Each case is counted once at its most advanced documented stage. We selected published processes supported by primary sources. Reported reach, contract duration and stated technical accuracy require an operational measure and a comparison before impact can be established."), LEFT, y+9, CONTENT, size=10, leading=14, color=SECOND)
    y = text(pdf, tr("De la fuente al trabajo de campo", "From the source to fieldwork"), LEFT, y+17, CONTENT, size=22, leading=24, face="Display", color=DARK)
    y = text(pdf, tr("Registrar cada dimensión como pendiente, declarada en entrevista, verificada con evidencia o medida contra línea base. Identificar al dueño y la fecha del documento revisado. Cuando varios actores comparten una solución, documentar quién opera, quién aprueba y qué derechos de uso conserva la Federación.", "Record each dimension as pending, reported in interview, verified against evidence or measured against a baseline. Identify the record owner and review date. If several organisations share a tool, document who operates it, who approves its use and which rights the federation holds."), LEFT, y+6, CONTENT, size=10.4, leading=14.4)
    if references:
        y = text(pdf, tr("Referencias de método", "Method references"), LEFT, y+13, CONTENT, size=12, face="Bold", color=TEAL)
        for source in references:
            y = source_row(pdf, source, LEFT, y+4, CONTENT)
    if y > 730:
        raise ValueError(f"Method page overflows at {y:.1f}.")


def scope_page(pdf, work):
    y = 132
    governance = work["governance"]
    y = text(pdf, governance["title"], LEFT, y, CONTENT, size=22, face="Display", color=DARK)
    y = text(pdf, governance["body"], LEFT, y+5, CONTENT, size=10.7, leading=14.4)
    for source in governance["sources"]:
        y = source_row(pdf, source, LEFT, y+4, CONTENT)
    roles = [
        (tr("FMF | Selecciones Nacionales", "FMF | National Teams"),
         tr("El Camino determina la cobertura de visoría y el seguimiento de futbolistas jóvenes. El cuerpo técnico valida observaciones y decide convocatorias. La preparación de rivales es otra decisión federativa.", "El Camino sets scouting coverage and follow-up for young players. National-team staff validate observations and make call-up decisions. Opponent preparation is another federation decision.")),
        (tr("FMF | Comercial y Finanzas", "FMF | Commercial and Finance"),
         tr("Evaluar únicamente derechos confirmados de selecciones. Verificar el titular, territorio, exclusividad y reparto antes de cotizar una activación o imputar margen a la FMF.", "Assess national-team assets with confirmed rights. Verify ownership, territory, exclusivity and revenue share before quoting an activation or attributing margin to FMF.")),
        (tr("Liga MX | Operación de la competencia", "Liga MX | Competition operations"),
         tr("La carrera a la liguilla, las tablas y la asistencia muestran lo que se puede calcular con datos de la liga. Una inversión en operaciones del torneo debe justificarse con su operador.", "The playoff race, standings and attendance show what league records can support. Investment in competition operations requires a business case agreed with the competition operator.")),
        (tr("Clubes | Plantel y academia", "Clubs | Squad and academy"),
         tr("El club decide su contratación, entrenamiento diario y operación local. La FMF puede usar información autorizada para sus selecciones o coordinar estándares a través del CITEC.", "Clubs make recruitment, day-to-day training and local operating decisions. FMF can use authorised inputs for its national teams or coordinate standards through CITEC.")),
    ]
    for label, value in roles:
        rule(pdf, LEFT, y+12, RIGHT)
        y = text(pdf, label, LEFT, y+19, CONTENT, size=16, face="Display", color=TEAL)
        y = text(pdf, value, LEFT, y+3, CONTENT, size=10.5, leading=14)
    if y > 729:
        raise ValueError(f"Scope page overflows at {y:.1f}.")


def render_edition(lang):
    language.set(lang)
    out = ROOT / "output/pdf" / PDFS[lang]
    mexico, peers, work = read_data("mexico"), read_data("peers"), read_data("fieldwork")
    cases = {case['id']: case for case in mexico+peers}
    comparisons = [dict(pair, id=pair['peer'], title=cases[pair['peer']]['title'],
                        peer_case=cases[pair['peer']], mexico_case=cases[pair['mexico']])
                   for pair in work['comparisons']]
    sections = [
        ((tr("México | Evidencia pública", "Mexico | Public evidence"), tr("Capacidades documentadas en la FMF y su ecosistema. El responsable y el ámbito del caso delimitan cada conclusión.", "Documented capabilities within FMF and Mexican football. Each conclusion is limited to the organisation and process identified.")), mexico, case_block, 2),
        ((tr("Referentes internacionales", "International benchmarks"), tr("Comparar tareas equivalentes, su estado de implantación y la evidencia de uso. Los indicadores de las fichas son propuestas de medición para la FMF.", "Compare equivalent tasks, their implementation stage and the evidence of use. The metrics in these cases are proposed measures for FMF.")), peers, case_block, 2),
        ((tr("Qué comparar con México", "How to compare with Mexico"), tr("Cada par comparte una decisión de trabajo. Abrir el título de cualquiera de los casos para consultar las fuentes y el ámbito documentado.", "Each pair shares an operational decision. Select either case title to inspect the sources and the documented scope.")), comparisons, comparison_block, 5),
        ((tr("Evaluación con los equipos", "Assessment with federation teams"), tr("Usar una entrega real y sus registros para responder cada pregunta. Los responsables y las métricas son propuestas para acordar durante el trabajo de campo.", "Use a real deliverable and its records to answer each question. The owners and metrics are proposals to confirm during fieldwork.")), work['dimensions'], dimension_block, 3),
        ((tr("Pilotos y decisiones de inversión", "Pilots and investment decisions"), tr("Acordar la línea base, el responsable, el control y la regla de continuidad antes de probar. Los umbrales son criterios propuestos para la evaluación.", "Agree on a baseline, accountable owner, control and decision rule before testing. The thresholds are proposed evaluation criteria.")), work['pilots'], pilot_block, 3),
    ]
    pages = [(section, heading, group, render, index == 0)
             for section, (heading, records, render, limit) in zip(
                 ("mexico", "peers", "crosswalk", "dimensions", "pilots"), sections)
             for index, group in enumerate(paginate(records, render, limit))]
    out.parent.mkdir(parents=True, exist_ok=True)
    pdf = canvas.Canvas(str(out), pagesize=letter, pageCompression=True)
    pdf.setTitle(tr("Inteligencia artificial en la Federación | Diagnóstico de capacidades", "Artificial Intelligence at the Federation | Capability Assessment"))
    pdf.setAuthor("Índice MX")
    pdf.setSubject(tr("Evidencia mexicana, referentes comparables, trabajo de campo y decisiones de inversión", "Mexican evidence, international benchmarks, fieldwork and investment decisions"))
    total = len(pages)+3
    pdf.bookmarkPage("exec")
    pdf.addOutlineEntry(tr("Resumen ejecutivo", "Executive summary"), "exec")
    chrome(pdf, 1, total)
    cover(pdf, mexico, peers, work)
    pdf.showPage()
    pdf.bookmarkPage("mandate")
    heading = (tr("Mandato y derechos de decisión", "Mandate and decision rights"),
               tr("Definir quién encarga el trabajo, quién puede actuar y quién recibe el beneficio.", "Identify who commissions the work, who can act and who receives the benefit."))
    pdf.addOutlineEntry(heading[0], "mandate")
    chrome(pdf, 2, total, heading)
    scope_page(pdf, work)
    pdf.showPage()
    pdf.bookmarkPage("method")
    pdf.addOutlineEntry(tr("Cómo valorar la evidencia", "Assessing the evidence"), "method")
    chrome(pdf, 3, total, (tr("Cómo valorar la evidencia", "Assessing the evidence"), tr("El hito clasifica una actividad y su actor. La evaluación organizacional requiere entrevistas, registros de trabajo y resultados comparables.", "The stage applies to a specific activity and its operator. Assessing the organisation requires interviews, operational records and comparable results.")))
    method(pdf, mexico, peers, work['references'])
    pdf.showPage()
    for number, (section, heading, records, render, first) in enumerate(pages, 4):
        if first:
            pdf.bookmarkPage(section)
            pdf.addOutlineEntry(heading[0], section, closed=True)
        chrome(pdf, number, total, heading)
        y = 139
        for record in records:
            bookmark = section+"-"+record["id"]
            pdf.bookmarkHorizontalAbsolute(bookmark, HEIGHT-y+10)
            pdf.addOutlineEntry(record["title"], bookmark, level=1)
            y = render(pdf, record, y)+19
        if number == total and y+181 < 731:
            rect(pdf, LEFT, y, CONTENT, 181, DARK)
            inner, span = LEFT+16, CONTENT-32
            pos = text(pdf, tr("Acuerdo de cierre", "Decision record"), inner, y+12, span, size=23, leading=25, face="Display", color=LIME)
            for label, value in (
                (tr("Responsable", "Accountable owner"), tr("Nombrar a quien acepta el resultado y puede suspender el uso.", "Name the person who accepts the result and can suspend the workflow.")),
                (tr("Evidencia", "Evidence"), tr("Anexar la muestra, la línea base, los costos de revisión y las correcciones.", "Attach the sample, baseline, review costs and corrections.")),
                (tr("Decisión", "Decision"), tr("Registrar si se amplía, se ajusta o se cierra la prueba, con fecha y presupuesto.", "Record whether to expand, adjust or close the pilot, with a date and budget.")),
            ):
                pos += 9
                text(pdf, label, inner, pos, 88, size=10.1, face="Bold", color=LIME)
                pos = text(pdf, value, inner+95, pos, span-95, size=10.2, leading=13.5, color=PAPER)
        pdf.showPage()
    pdf.save()
    print(f"{out} ({total} pages)")


if __name__ == "__main__":
    register_fonts()
    for lang in PDFS:
        render_edition(lang)
