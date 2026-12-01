"""Render the two-page Spanish investment memo for the FMF workbench."""
import json
from pathlib import Path
import subprocess
from xml.sax.saxutils import escape

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output/pdf/Capacidades-y-retorno-FMF.pdf"
FONT_DIR = ROOT / "assets/fonts"
W, H = letter
LEFT, RIGHT = 38, W - 38
INK, MUTED, TEAL = "#183631", "#476154", "#087465"
DARK, PALE, GOLD, RULE = "#112e31", "#eaf0e6", "#efc371", "#b9c8b9"
for face, file_name in {
    "Headline": "barlow-condensed-700.ttf",
    "Condensed": "barlow-condensed-600.ttf",
    "Sans": "dm-sans-400.ttf",
    "Semibold": "dm-sans-600.ttf",
}.items():
    pdfmetrics.registerFont(TTFont(face, FONT_DIR / file_name))

FMF_SOURCE = "https://fmf.mx/noticia/10-anos-mas-al-lado-del-corazon-adidas-anuncia-la-extension-de-su-alianza-con-la-federacion-mexicana-de-futbol_2139"
SUM_SOURCE = "https://www.mlssoccer.com/sum/"
BBVA_SOURCE = "https://www.bbva.com/es/mx/bbva-mexico-y-la-liga-mx-renuevan-su-alianza-por-tres-anos-mas-hasta-el-torneo-clausura-2027/"
HOLDOUT = json.loads((ROOT / "liga/data/holdout.js").read_text().split("=", 1)[1].strip().removesuffix(";"))
DATA_SOURCE = next(source["url"] for source in HOLDOUT["sources"] if source["id"] == "A2026")

ROWS = [
    ("Patrocinios", "Comercial + Finanzas",
     "Armar y cotizar un paquete de derechos. Un contrato adicional aporta margen si cubre el reparto, la ejecución y las ventas que desplaza.",
     "Contribución incremental cobrada por oportunidad. Incluir también las propuestas perdidas."),
    ("Análisis de partido", "CITEC + selecciones",
     "Encontrar precedentes de una jugada y preparar el informe al entrenador en menos tiempo. Las horas liberadas permiten cubrir más rivales.",
     "Minutos por informe aprobado, correcciones y horas reasignadas. Registrar cualquier reducción de gasto."),
    ("Clasificación", "Competencia + Comunicación",
     "Verificar un desempate antes de publicar. Reducir rectificaciones evita repetir el trabajo de cálculo, revisión y comunicación.",
     "Rectificaciones por jornada y horas entre el último resultado y la tabla homologada."),
    ("Rendimiento", "Dirección Deportiva + CITEC",
     "Decidir qué modelo o proveedor merece inversión. Comparar el valor de una herramienta más costosa con una referencia sencilla.",
     "Error en partidos posteriores, costo por equipo usuario y gasto efectivo de renovación."),
    ("Territorio", "Operaciones + sedes",
     "Anticipar jornadas de mayor afluencia y ajustar personal o recursos contratados. El ahorro corresponde a quien paga la operación.",
     "Costo extraordinario por evento comparable, tiempo de espera e incidencias de servicio."),
]

def box(c, x, top, w, h, color):
    c.setFillColor(HexColor(color))
    c.rect(x, H - top - h, w, h, fill=1, stroke=0)

def text(c, x, top, value, size=11, font="Sans", color=INK, align="left"):
    c.setFillColor(HexColor(color))
    c.setFont(font, size)
    draw = c.drawRightString if align == "right" else c.drawString
    draw(x, H - top - size, value)

def paragraph(c, x, top, width, value, size=10.1, leading=13.1, font="Sans", color=INK):
    block = Paragraph(escape(value), ParagraphStyle("copy", fontName=font, fontSize=size,
                      leading=leading, textColor=HexColor(color), splitLongWords=False))
    _, height = block.wrap(width, H)
    block.drawOn(c, x, H - top - height)
    return top + height

def line(c, x, top, x2, color=RULE):
    c.setStrokeColor(HexColor(color))
    c.setLineWidth(0.65)
    c.line(x, H-top, x2, H-top)

def link(c, x, top, label, url):
    text(c, x, top, label, 8.1, "Semibold", TEAL)
    width = pdfmetrics.stringWidth(label, "Semibold", 8.1)
    c.linkURL(url, (x, H-top-11, x+width, H-top), relative=0, thickness=0)
    return x+width+16

def frame(c, section, page):
    box(c, 0, 0, W, 45, DARK)
    text(c, LEFT, 9, "ÍNDICE MX", 21, "Headline", "#fff9e7")
    text(c, RIGHT, 16, "FEDERACIÓN MEXICANA DE FUTBOL   /   NOVIEMBRE 2026", 8, "Semibold", "#d7e3d4", "right")
    text(c, LEFT, 62, section.upper(), 8.5, "Semibold", TEAL)
    line(c, LEFT, 751, RIGHT)
    text(c, LEFT, 759, "Índice MX   /   Caso de negocio para discusión", 8, "Sans", MUTED)
    text(c, RIGHT, 758, f"{page} / 2", 9, "Semibold", MUTED, "right")

def first_page(c):
    frame(c, "Decisiones de inversión", 1)
    text(c, LEFT, 77, "¿Qué gana la Federación?", 43, "Headline")
    paragraph(c, LEFT, 137, 520, "La oportunidad comercial es vender o renovar derechos con margen. El valor deportivo y operativo se comprueba en horas liberadas, menos rectificaciones y mejores decisiones de compra. Cada beneficio necesita un responsable y una línea base.", 12.2, 16)
    top = 207
    box(c, LEFT, top, RIGHT-LEFT, 26, DARK)
    for x, label in [(LEFT+8, "Capacidad y responsable"), (190, "Decisión que cambia"), (411, "Cómo comprobar el valor")]:
        text(c, x, top+6, label, 8.1, "Semibold", "#ffffff")
    top += 26
    for i, (name, owner, decision, kpi) in enumerate(ROWS):
        if i % 2 == 0:
            box(c, LEFT, top, RIGHT-LEFT, 71, "#f1f4ed")
        text(c, LEFT+8, top+8, name, 16.4, "Condensed")
        a = paragraph(c, LEFT+8, top+30, 136, owner, 8.5, 11, color=MUTED)
        b = paragraph(c, 190, top+9, 210, decision, 9.15, 11.8)
        d = paragraph(c, 411, top+9, RIGHT-419, kpi, 9.15, 11.8)
        assert max(a,b,d) <= top+69, name
        top += 71
        line(c, LEFT, top, RIGHT)
    box(c, LEFT, 615, RIGHT-LEFT, 102, PALE)
    box(c, LEFT, 615, 4, 102, TEAL)
    text(c, LEFT+14, 627, "Qué conviene controlar internamente", 22, "Headline")
    paragraph(c, LEFT+14, 661, RIGHT-LEFT-28, "Comercial mantiene el inventario y las reglas de precio. CITEC conserva definiciones, datos y pruebas de calidad. Finanzas fija el criterio de retorno y contrasta el resultado con contratos o facturas. Esa capacidad permite cambiar de proveedor conservando la evidencia y la autoridad para decidir.", 10.65, 14.5)
    c.showPage()

def featured_package():
    program = """
      global.window = global;
      require('./liga/data/holdout.js');
      require('./liga/commercial/model.js');
      const plan = LigaCommercial.plan();
      console.log(JSON.stringify({
        training: plan.forecastMeta.trainingCount,
        attendance: plan.preseason.totalAttendance,
        baseline: plan.baseline.totalAttendance,
        hostOnly: plan.hostOnly.totalAttendance,
        slots: plan.options.slots,
        finance: LigaCommercial.finance(plan.preseason)
      }));
    """
    return json.loads(subprocess.check_output(["node", "-e", program], cwd=ROOT, text=True))

def pesos(amount):
    return ("−" if amount < 0 else "") + f"${abs(amount):,.0f}"

def second_page(c, example):
    f = example["finance"]
    frame(c, "Patrocinios  /  Ejercicio ilustrativo", 2)
    text(c, LEFT, 76, "¿A qué precio conviene vender?", 39, "Headline")
    summary = (f"La mesa recrea la selección de {example['slots']} fechas de Apertura 2026 con datos de {example['training']} partidos anteriores. "
               f"Esas fechas reunieron {example['attendance']:,} entradas, frente a {example['baseline']:,} para las primeras fechas factibles "
               f"y {example['hostOnly']:,} para una regla basada solo en el club local. El contrato determina cuánto puede cobrar el operador.")
    paragraph(c, LEFT, 129, RIGHT-LEFT, summary, 10.9, 14.3)
    top=192
    box(c, LEFT, top, RIGHT-LEFT, 173, DARK)
    text(c, LEFT+14, top+13, "Cuenta del operador", 24, "Headline", "#fff9e7")
    text(c, RIGHT-14, top+21, "SUPUESTOS EDITABLES · MXN", 8.4, "Semibold", GOLD, "right")
    ledger=[("Precio cotizado al patrocinador", pesos(f["fee"])),
            (f"Ingreso del operador según reparto ilustrativo del {f['sharePct']}%", pesos(f["operatorRevenue"])),
            (f"{example['slots']} activaciones a {pesos(f['perFixture'])} cada una", pesos(-f["variableCost"])),
            ("Costos fijos de entrega y derechos adicionales", pesos(-f["fixed"] - f["rights"]))]
    y=top+51
    for label, value in ledger:
        text(c, LEFT+15, y, label, 9.8, "Sans", "#e0e9dd")
        text(c, RIGHT-15, y-1, value, 11.3, "Semibold", "#f5f3e6", "right")
        y+=19
    line(c, LEFT+15, y+1, RIGHT-15, "#789489")
    text(c, LEFT+15, y+10, "Contribución antes de impuestos", 15.8, "Condensed", "#f5f3e6")
    text(c, RIGHT-15, y+3, pesos(f["contribution"]), 26, "Headline", GOLD, "right")
    y=383
    text(c, LEFT, y, "Precio de equilibrio", 19, "Headline")
    sensitivity = (f"Con ${f['totalCost'] / 1e6:.2f} millones de costo directo y una participación de {f['sharePct']}%, "
                   f"el precio bruto de equilibrio es ${f['breakEvenFee'] / 1e6:.2f} millones. "
                   f"Si el operador retiene 40% de la misma cotización, la contribución cae a {pesos(f['fee'] * .4 - f['totalCost'])}.")
    paragraph(c, LEFT, y+30, 246, sensitivity, 10.2, 13.6)
    text(c, 320, y, "Qué validar en el contrato", 19, "Headline")
    paragraph(c, 320, y+30, RIGHT-320, "Titular del activo, exclusividad, territorio, disponibilidad, reparto y costo del derecho. En eventos de selección, sustituir los datos de Liga MX por el calendario e inventario de la selección.", 10.2, 13.6)
    line(c, LEFT, 511, RIGHT)
    text(c, LEFT, 524, "La prueba que justificaría escalar", 23, "Headline")
    paragraph(c, LEFT, 561, RIGHT-LEFT, "En 90 días, Comercial y Finanzas pueden registrar oportunidades elegibles, con precio, reparto y costo de entrega. Comparar propuestas habituales y nuevas para clientes semejantes. Incluir oportunidades perdidas, descuentos y ventas desplazadas. Conciliar el margen incremental cobrado y descontar el costo de la capacidad analítica antes de escalar.", 10.4, 14.1)
    text(c, LEFT, 636, "Contexto comercial y datos", 15, "Condensed")
    paragraph(c, LEFT, 661, RIGHT-LEFT, "FMF anunció la extensión de su alianza con adidas. SUM identifica derechos exclusivos de selecciones mexicanas en el mercado estadounidense. BBVA documenta un patrocinio de Liga MX. Las cifras del ejercicio son hipótesis de negociación, independientes de esos acuerdos.", 9.1, 12.1, color=MUTED)
    x=LEFT
    for label,url in [("FMF / adidas", FMF_SOURCE), ("SUM / territorios", SUM_SOURCE), ("BBVA / Liga MX", BBVA_SOURCE), ("Partidos y asistencia / Apertura 2026", DATA_SOURCE)]:
        x=link(c,x,715,label,url)
    c.showPage()

def build():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    c=Canvas(str(OUT), pagesize=letter, pageCompression=True)
    c.setTitle("¿Qué gana la Federación? · Capacidades y retorno")
    c.setAuthor("Índice MX")
    c.setSubject("Decisiones comerciales, deportivas y operativas para la FMF")
    first_page(c)
    second_page(c, featured_package())
    c.save()
    print(OUT)
if __name__=="__main__":
    build()
