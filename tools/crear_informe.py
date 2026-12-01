"""Render the executive diagnostic from the same research records as the website."""

import json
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
OUT = ROOT / "output/pdf/Diagnostico-IA-FMF.pdf"
WIDTH, HEIGHT = letter
LEFT, RIGHT = 41, WIDTH - 41
CONTENT = RIGHT - LEFT
PAPER, DARK, INK = "#FFFEF8", "#102E31", "#193C3B"
TEAL, SECOND, RULE = "#00685E", "#435D59", "#A7B7AE"
LIME, LIGHT = "#D8ED75", "#E9F1E9"
STAGES = ("Propósito", "Acceso", "Uso", "Impacto")
CRITERIA = ("Finalidad o compromiso publicado.", "Herramienta disponible, contrato o piloto.",
            "Trabajo realizado en un proceso identificable.",
            "Resultado medido frente a una línea base comparable.")


def read_data(name):
    source = (ROOT / f"liga/evidence/{name}.js").read_text()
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
    title = ' · '.join(str(s) for s in (source['publisher'], source['title'], date) if s)
    markup = f'<link href="{link}" color="{TEAL}"><u>{escape(title)}</u></link>'
    return text(pdf, markup, x, top, width, size=8.4, leading=10.8, markup=True)


def case_block(pdf, item, top):
    rule(pdf, LEFT, top, RIGHT, TEAL, 1.2)
    line = f"{item['country']} · {item['actor']}    /    {item['when']}    /    {STAGES[item['stage']-1]}"
    y = text(pdf, line, LEFT, top+7, CONTENT, size=8.7, face="Bold", color=SECOND)
    y = text(pdf, item['title'], LEFT, y+3, CONTENT, size=22, leading=24, face="Display", color=DARK)
    y = text(pdf, item['finding'], LEFT, y+4, CONTENT, size=10.7, leading=14.6)
    y = field(pdf, "Alcance de la evidencia", item['boundary'], LEFT, y+6, CONTENT)
    y = paired(pdf, ("Qué pedir a la FMF", item['request']), ("Indicador que conviene medir", item['kpi']), y+7)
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
    return paired(pdf, ("Medida comparable", item['measure']),
                  ("Diferencias por controlar", item['caveat']), max(headings)+6)


def dimension_block(pdf, item, top):
    rule(pdf, LEFT, top, RIGHT, TEAL, 1.2)
    y = text(pdf, item['owner'], LEFT, top+7, CONTENT, size=9.2, face="Bold", color=SECOND)
    y = text(pdf, item['title'], LEFT, y+3, CONTENT, size=22, leading=24, face="Display", color=DARK)
    y = text(pdf, item['question'], LEFT, y+4, CONTENT, size=11.4, face="Medium")
    y = paired(pdf, ("Documento o registro", item['artifact']), ("Comprobación", item['test']), y+8)
    return paired(pdf, ("Medición", item['metric']), ("Decisión", item['decision']), y+7)


def pilot_block(pdf, item, top):
    rule(pdf, LEFT, top, RIGHT, TEAL, 1.2)
    y = text(pdf, item['owner'], LEFT, top+7, CONTENT, size=9.2, face="Bold", color=SECOND)
    y = text(pdf, item['title'], LEFT, y+3, CONTENT, size=22, leading=24, face="Display", color=DARK)
    y = text(pdf, item['value'], LEFT, y+4, CONTENT, size=10.8, face="Medium")
    y = paired(pdf, ("Línea base", item['baseline']), ("Prueba", item['test']), y+8)
    return paired(pdf, ("Criterio para ampliar", item['gate']), ("Control mínimo", item['control']), y+7)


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
        text(pdf, "ÍNDICE MX   /   INTELIGENCIA FEDERATIVA", LEFT, 23, 320, size=8.5, face="Bold", color=TEAL)
        text(pdf, "1 DICIEMBRE 2026", RIGHT-86, 23, 86, size=8.5, face="Bold", color=SECOND)
        rule(pdf, LEFT, 41, RIGHT)
        text(pdf, heading[0], LEFT, 51, CONTENT, size=33, leading=36, face="Display", color=DARK)
        end = text(pdf, heading[1], LEFT, 94, CONTENT, size=10.5, leading=14.5, color=SECOND)
        if end > 131:
            raise ValueError("Section introduction overflows.")
    rule(pdf, LEFT, 746, RIGHT)
    text(pdf, "Federación Mexicana de Futbol   /   Diagnóstico preliminar de IA", LEFT, 755, 410, size=8.3, color=SECOND)
    text(pdf, f"{page:02d}  /  {total:02d}", RIGHT-41, 755, 45, size=8.3, face="Bold", color=TEAL)


def cover(pdf, mx, peers, fieldwork):
    rect(pdf, 0, 0, WIDTH, 277, DARK)
    text(pdf, "ÍNDICE MX   /   FEDERACIÓN MEXICANA DE FUTBOL", LEFT, 29, 390, size=9.8, face="Bold", color=LIME)
    text(pdf, "1 DIC 2026", RIGHT-69, 29, 80, size=9.7, face="Medium", color="#B8CEC1")
    rule(pdf, LEFT, 54, RIGHT, "#4C6D67")
    text(pdf, "Inteligencia artificial<br/>en la Federación", LEFT, 76, CONTENT, size=53, leading=52, face="Display", color=PAPER, markup=True)
    text(pdf, "Diagnóstico de capacidades y decisiones de inversión", LEFT, 210, CONTENT, size=17, face="Medium", color=LIME)
    for j, (number, label) in enumerate([
        (len(mx), "casos en México"), (len(peers), "casos internacionales"),
        (len(fieldwork['dimensions']), "áreas por evaluar"), (len(fieldwork['pilots']), "pilotos propuestos"),
    ]):
        x = LEFT+j*(CONTENT/4)
        text(pdf, str(number), x, 297, 110, size=31, leading=32, face="Display", color=TEAL)
        text(pdf, label, x, 334, CONTENT/4-8, size=9.7, face="Medium", color=INK)
        pdf.linkRect('', ('mexico', 'peers', 'dimensions', 'pilots')[j],
                     (x, HEIGHT-352, x+CONTENT/4-7, HEIGHT-294), relative=0)
    rule(pdf, LEFT, 361, RIGHT)
    y = text(pdf, "Qué sabemos hoy", LEFT, 379, CONTENT, size=25, leading=28, face="Display", color=DARK)
    y = text(pdf, "En septiembre de 2026, Sportian reportó que 51 clubes tenían acceso a su plataforma de análisis. El alcance contratado abre una pregunta de gestión. ¿Cuántos equipos la usan para una decisión recurrente, quién valida el resultado y cuánto esfuerzo evita? La primera ficha identifica la publicación y la evidencia que conviene solicitar.", LEFT, y+8, CONTENT, size=12.3, leading=17.2)
    y = text(pdf, "Qué decisión proponemos", LEFT, y+22, CONTENT, size=25, leading=28, face="Display", color=DARK)
    y = text(pdf, "Nombrar un responsable por decisión y llevar a la primera sesión una entrega real, los registros que la originaron y su costo completo. Elegir el piloto con datos utilizables, línea base y criterio de continuidad acordados. La adopción, el ahorro y los ingresos atribuibles requieren medición interna.", LEFT, y+8, CONTENT, size=12.3, leading=17.2)
    y = text(pdf, "Cómo leer los casos", LEFT, y+18, CONTENT, size=17, leading=19, face="Display", color=TEAL)
    y = text(pdf, "Cada ficha identifica al actor, fecha, estado documentado, alcance y fuente. Una prueba, un contrato o una competición organizada por un tercero aportan evidencias diferentes. La documentación pública disponible deja por validar la madurez global, las tasas de uso y el retorno financiero de la FMF.", LEFT, y+6, CONTENT, size=10.3, leading=14.2, color=SECOND)
    if y > 730:
        raise ValueError("Cover overflows.")


def method(pdf, mexico, peers, references):
    y = 139
    for i, (name, criterion) in enumerate(zip(STAGES, CRITERIA), 1):
        rule(pdf, LEFT, y, RIGHT)
        text(pdf, name, LEFT, y+8, 95, size=17, leading=19, face="Display", color=TEAL)
        y = max(y+45, text(pdf, criterion, LEFT+102, y+10, CONTENT-111, size=10.6)+13)
    y = text(pdf, "Qué observamos en la muestra", LEFT, y+12, CONTENT, size=22, leading=24, face="Display", color=DARK)
    labels = ("Selección de casos",) + STAGES
    col = (CONTENT-150)/4
    rect(pdf, LEFT, y+8, CONTENT, 24, DARK)
    for j, label in enumerate(labels):
        x = LEFT+8 if j==0 else LEFT+150+(j-1)*col+5
        text(pdf, label, x, y+14, 130 if j==0 else col-8, size=8.9, face="Bold", color=PAPER)
    y += 34
    for label, cases in (("México", mexico), ("Referentes internacionales", peers)):
        text(pdf, label, LEFT+8, y+2, 139, size=9.5, face="Medium")
        for idx in range(4):
            count = sum(c['stage'] == idx+1 for c in cases)
            text(pdf, str(count), LEFT+155+idx*col, y+1, col-8, size=11, face="Bold", color=TEAL)
        y += 23
        rule(pdf, LEFT, y, RIGHT)
    y = text(pdf, "Cada caso cuenta una vez, en el último hito acreditado. La selección es intencional y corresponde a procesos publicados con fuentes primarias. Una cifra de cobertura, los años de contrato o la precisión técnica anunciada requieren un indicador de negocio y una comparación para acreditar impacto.", LEFT, y+9, CONTENT, size=10, leading=14, color=SECOND)
    y = text(pdf, "De la fuente al trabajo de campo", LEFT, y+17, CONTENT, size=22, leading=24, face="Display", color=DARK)
    y = text(pdf, "Registrar cada dimensión como pendiente, declarada en entrevista, verificada con evidencia o medida contra línea base. Identificar al dueño y la fecha del documento revisado. Cuando varios actores comparten una solución, documentar quién opera, quién aprueba y qué derechos de uso conserva la Federación.", LEFT, y+6, CONTENT, size=10.4, leading=14.4)
    if references:
        y = text(pdf, "Referencias de método", LEFT, y+13, CONTENT, size=12, face="Bold", color=TEAL)
        for source in references:
            y = source_row(pdf, source, LEFT, y+4, CONTENT)
    if y > 730:
        raise ValueError(f"Method page overflows at {y:.1f}.")


def main():
    register_fonts()
    mexico, peers, work = read_data("mexico"), read_data("peers"), read_data("fieldwork")
    cases = {case['id']: case for case in mexico+peers}
    comparisons = [dict(pair, id=pair['peer'], title=cases[pair['peer']]['title'],
                        peer_case=cases[pair['peer']], mexico_case=cases[pair['mexico']])
                   for pair in work['comparisons']]
    sections = [
        (("México | Evidencia pública", "Capacidades documentadas en la FMF y su ecosistema. El responsable y el ámbito del caso delimitan cada conclusión."), mexico, case_block, 2),
        (("Referentes internacionales", "Comparar tareas equivalentes, su estado de implantación y la evidencia de uso. Los indicadores de las fichas son propuestas de medición para la FMF."), peers, case_block, 2),
        (("Qué comparar con México", "Cada par comparte una decisión de trabajo. Abrir el título de cualquiera de los casos para consultar las fuentes y el ámbito documentado."), comparisons, comparison_block, 5),
        (("Evaluación con los equipos", "Usar una entrega real y sus registros para responder cada pregunta. Los responsables y las métricas son propuestas para acordar durante el trabajo de campo."), work['dimensions'], dimension_block, 3),
        (("Pilotos y decisiones de inversión", "Acordar la línea base, el responsable, el control y la regla de continuidad antes de probar. Los umbrales son criterios propuestos para la evaluación."), work['pilots'], pilot_block, 3),
    ]
    pages = [(section, heading, group, render, index == 0)
             for section, (heading, records, render, limit) in zip(
                 ("mexico", "peers", "crosswalk", "dimensions", "pilots"), sections)
             for index, group in enumerate(paginate(records, render, limit))]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    pdf = canvas.Canvas(str(OUT), pagesize=letter, pageCompression=True)
    pdf.setTitle("Inteligencia artificial en la Federación | Diagnóstico de capacidades")
    pdf.setAuthor("Índice MX")
    pdf.setSubject("Evidencia mexicana, referentes comparables, trabajo de campo y decisiones de inversión")
    total = len(pages)+2
    pdf.bookmarkPage("exec")
    pdf.addOutlineEntry("Resumen ejecutivo", "exec")
    chrome(pdf, 1, total)
    cover(pdf, mexico, peers, work)
    pdf.showPage()
    pdf.bookmarkPage("method")
    pdf.addOutlineEntry("Cómo valorar la evidencia", "method")
    chrome(pdf, 2, total, ("Cómo valorar la evidencia", "El hito clasifica una actividad y su actor. La evaluación organizacional requiere entrevistas, registros de trabajo y resultados comparables."))
    method(pdf, mexico, peers, work['references'])
    pdf.showPage()
    for number, (section, heading, records, render, first) in enumerate(pages, 3):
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
            pos = text(pdf, "Acuerdo de cierre", inner, y+12, span, size=23, leading=25, face="Display", color=LIME)
            for label, value in (
                ("Responsable", "Nombrar a quien acepta el resultado y puede suspender el uso."),
                ("Evidencia", "Anexar la muestra, la línea base, los costos de revisión y las correcciones."),
                ("Decisión", "Registrar si se amplía, se ajusta o se cierra la prueba, con fecha y presupuesto."),
            ):
                pos += 9
                text(pdf, label, inner, pos, 88, size=10.1, face="Bold", color=LIME)
                pos = text(pdf, value, inner+95, pos, span-95, size=10.2, leading=13.5, color=PAPER)
        pdf.showPage()
    pdf.save()
    print(f"{OUT} ({total} páginas)")


if __name__ == "__main__":
    main()
