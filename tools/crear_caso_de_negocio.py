"""Render both language editions of the decision-rights and investment memo."""
import json
from contextvars import ContextVar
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
OUTPUTS = {"es": "Capacidades-y-retorno-FMF.pdf", "en": "FMF-Capabilities-and-Value.pdf"}
language = ContextVar("memo_language", default="es")


def tr(spanish, english):
    return english if language.get() == "en" else spanish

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

SCOUT_SOURCE = "https://fmf.mx/noticia/las-visorias-el-camino-de-la-fmf-llegan-a-mas-estados-en-busca-de-talento_2311"


def capability_rows():
    return [
        (tr("Visoría nacional", "National scouting"), tr("Selecciones Nacionales de la FMF", "FMF National Teams"),
         tr("Decidir dónde volver, qué observaciones faltan y quién requiere seguimiento antes de un campamento.", "Decide where to return, which observations are missing and who needs follow-up before a camp."),
         tr("Tiempo hasta la segunda observación. Cobertura por estado, categoría y rama.", "Time to a second observation. Coverage by state, age group and gender.")),
        (tr("Preparar un rival", "Opponent preparation"), tr("Cuerpo técnico de la FMF y CITEC", "FMF technical staff and CITEC"),
         tr("Localizar jugadas, revisar el video y entregar al entrenador un informe validado antes de la sesión.", "Find relevant plays, review footage and deliver an approved briefing to the coach before training."),
         tr("Minutos por informe aprobado, correcciones y capacidad de cubrir más rivales.", "Minutes per approved briefing, corrections and capacity to cover more opponents.")),
        (tr("Derechos de selección", "National-team rights"), tr("Áreas comercial y financiera de la FMF", "FMF Commercial and Finance"),
         tr("Cotizar un activo de selección con titular, territorio y reparto confirmados. Comercial autoriza la oferta.", "Price a national-team asset with confirmed ownership, territory and revenue share. Commercial approves the offer."),
         tr("Margen incremental cobrado por oportunidad elegible, tras costos y ventas desplazadas.", "Incremental contribution collected per eligible opportunity after costs and displaced sales.")),
        (tr("Calendario y sedes", "Fixtures and venues"), tr("Operador del torneo de Liga MX", "Liga MX competition operator"),
         tr("Analizar el calendario, la clasificación y la asistencia para decidir con el organizador cómo operar una jornada.", "Analyse fixtures, standings and attendance with the competition organiser to plan matchday operations."),
         tr("Costo operativo por jornada comparable e incidencias del organizador.", "Operating costs per comparable matchday and incidents recorded by the organiser.")),
        (tr("Decisiones del club", "Club decisions"), tr("Dirección deportiva del club", "Club sporting director"),
         tr("El club gestiona el plantel y su academia. La FMF acuerda cualquier intercambio de datos para sus selecciones.", "The club manages its squad and academy. FMF agrees any data exchange needed for national-team decisions."),
         tr("Indicador del club para contratación o desarrollo. FMF mide el uso en su propio proceso.", "Club-owned recruitment or development metric. FMF measures use in its own process.")),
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
    text(c, RIGHT, 16, tr("FEDERACIÓN MEXICANA DE FUTBOL   /   DICIEMBRE 2026", "MEXICAN FOOTBALL FEDERATION   /   DECEMBER 2026"), 8, "Semibold", "#d7e3d4", "right")
    text(c, LEFT, 62, section.upper(), 8.5, "Semibold", TEAL)
    line(c, LEFT, 751, RIGHT)
    text(c, LEFT, 759, tr("Índice MX   /   Caso de negocio para discusión", "Índice MX   /   Investment case for discussion"), 8, "Sans", MUTED)
    text(c, RIGHT, 758, f"{page} / 2", 9, "Semibold", MUTED, "right")

def first_page(c):
    frame(c, tr("Decisiones de inversión", "Investment decisions"), 1)
    text(c, LEFT, 77, tr("¿Qué gana la Federación?", "Where can FMF create value?"), 43, "Headline")
    paragraph(c, LEFT, 137, 520, tr("La Federación puede mejorar decisiones de visoría, preparación de selecciones y comercialización de sus activos. Identificar quién decide, qué derechos controla y quién cobra o ahorra permite medir el beneficio atribuible.", "The federation can improve scouting, national-team preparation and the commercial use of its assets. Identify who decides, which rights they control and who collects revenue or saves cost to establish an attributable benefit."), 12.2, 16)
    top = 207
    box(c, LEFT, top, RIGHT-LEFT, 26, DARK)
    for x, label in [(LEFT+8, tr("Capacidad y responsable", "Capability and owner")), (190, tr("Decisión que cambia", "Decision affected")), (411, tr("Cómo comprobar el valor", "How to measure value"))]:
        text(c, x, top+6, label, 8.1, "Semibold", "#ffffff")
    top += 26
    for i, (name, owner, decision, kpi) in enumerate(capability_rows()):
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
    text(c, LEFT+14, 627, tr("La primera prueba con la FMF", "The first test with FMF"), 22, "Headline")
    paragraph(c, LEFT+14, 661, RIGHT-LEFT-28, tr("El Camino registraba 16 de 32 entidades visitadas al 19 de noviembre de 2026. En el taller, usar el calendario público para elegir una región y pedir al equipo una muestra autorizada de seguimientos. Documentar la cobertura y el tiempo hasta la siguiente observación.", "El Camino reported visits to 16 of 32 states on 19 November 2026. In the workshop, use the public schedule to select a region and request an authorised sample of follow-up records. Document coverage and time to the next observation."), 10.65, 14.5)
    link(c, LEFT+14, 708, tr("FMF / informe de El Camino", "FMF / El Camino scouting report"), SCOUT_SOURCE)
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
    frame(c, tr("Patrocinios  /  Ejercicio ilustrativo", "Liga MX sponsorship  /  Illustrative exercise"), 2)
    text(c, LEFT, 76, tr("¿A qué precio conviene vender?", "What price covers delivery costs?"), 39, "Headline")
    summary = (f"La mesa recrea la selección de {example['slots']} fechas de Apertura 2026 con datos de {example['training']} partidos anteriores. "
               f"Esas fechas reunieron {example['attendance']:,} entradas, frente a {example['baseline']:,} para las primeras fechas factibles "
               f"y {example['hostOnly']:,} para una regla basada solo en el club local. El contrato determina cuánto puede cobrar el operador.")
    if language.get() == "en":
        summary = (f"The league exercise selects {example['slots']} Apertura 2026 fixtures using {example['training']} earlier matches. "
                   f"The selected fixtures recorded {example['attendance']:,} admissions, against {example['baseline']:,} for the first feasible dates "
                   f"and {example['hostOnly']:,} for a home-club rule. The contract determines what the operator can collect.")
    paragraph(c, LEFT, 129, RIGHT-LEFT, summary, 10.9, 14.3)
    top=192
    box(c, LEFT, top, RIGHT-LEFT, 173, DARK)
    text(c, LEFT+14, top+13, tr("Cuenta del operador", "The operator’s economics"), 24, "Headline", "#fff9e7")
    text(c, RIGHT-14, top+21, tr("SUPUESTOS EDITABLES (MXN)", "ILLUSTRATIVE ASSUMPTIONS (MXN)"), 8.4, "Semibold", GOLD, "right")
    ledger=[(tr("Precio cotizado al patrocinador", "Sponsor fee quoted"), pesos(f["fee"])),
            (tr(f"Ingreso del operador según reparto ilustrativo del {f['sharePct']}%", f"Operator revenue at an illustrative {f['sharePct']}% share"), pesos(f["operatorRevenue"])),
            (tr(f"{example['slots']} activaciones a {pesos(f['perFixture'])} cada una", f"{example['slots']} activations at {pesos(f['perFixture'])} each"), pesos(-f["variableCost"])),
            (tr("Costos fijos de entrega y derechos adicionales", "Fixed delivery costs and additional rights fees"), pesos(-f["fixed"] - f["rights"]))]
    y=top+51
    for label, value in ledger:
        text(c, LEFT+15, y, label, 9.8, "Sans", "#e0e9dd")
        text(c, RIGHT-15, y-1, value, 11.3, "Semibold", "#f5f3e6", "right")
        y+=19
    line(c, LEFT+15, y+1, RIGHT-15, "#789489")
    text(c, LEFT+15, y+10, tr("Contribución antes de impuestos", "Pre-tax contribution"), 15.8, "Condensed", "#f5f3e6")
    text(c, RIGHT-15, y+3, pesos(f["contribution"]), 26, "Headline", GOLD, "right")
    y=383
    text(c, LEFT, y, tr("Precio de equilibrio", "Break-even price"), 19, "Headline")
    sensitivity = (f"Con ${f['totalCost'] / 1e6:.2f} millones de costo directo y una participación de {f['sharePct']}%, "
                   f"el precio bruto de equilibrio es ${f['breakEvenFee'] / 1e6:.2f} millones. "
                   f"Si el operador retiene 40% de la misma cotización, la contribución cae a {pesos(f['fee'] * .4 - f['totalCost'])}.")
    if language.get() == "en":
        sensitivity = (f"With MXN {f['totalCost']/1e6:.2f} million in direct costs and a {f['sharePct']}% share, "
                       f"the gross break-even fee is MXN {f['breakEvenFee']/1e6:.2f} million. "
                       f"At a 40% share of the same quote, the operator’s contribution falls to {pesos(f['fee']*.4-f['totalCost'])}.")
    paragraph(c, LEFT, y+30, 246, sensitivity, 10.2, 13.6)
    text(c, 320, y, tr("Qué validar en el contrato", "What to verify in the contract"), 19, "Headline")
    paragraph(c, 320, y+30, RIGHT-320, tr("Titular del activo, exclusividad, territorio, disponibilidad, reparto y costo del derecho. En eventos de selección, sustituir los datos de Liga MX por el calendario e inventario de la selección.", "Confirm the rights holder, exclusivity, territory, availability, revenue share and rights fees. For a national-team event, replace the league inputs with the national team’s schedule and verified inventory."), 10.2, 13.6)
    line(c, LEFT, 511, RIGHT)
    text(c, LEFT, 524, tr("La prueba que justificaría escalar", "The test for expansion"), 23, "Headline")
    paragraph(c, LEFT, 561, RIGHT-LEFT, tr("En 90 días, Comercial y Finanzas pueden registrar oportunidades elegibles, con precio, reparto y costo de entrega. Comparar propuestas habituales y nuevas para clientes semejantes. Incluir oportunidades perdidas, descuentos y ventas desplazadas. Conciliar el margen incremental cobrado y descontar el costo de la capacidad analítica antes de escalar.", "Over 90 days, Commercial and Finance can log eligible opportunities with price, revenue share and delivery costs. Compare existing and new proposals for similar clients. Include lost opportunities, discounts and displaced sales. Reconcile the incremental margin collected and deduct the cost of analytics before expanding."), 10.4, 14.1)
    text(c, LEFT, 636, tr("Contexto comercial y datos", "Commercial context and data"), 15, "Condensed")
    paragraph(c, LEFT, 661, RIGHT-LEFT, tr("FMF anunció la extensión de su alianza con adidas. SUM identifica derechos exclusivos de selecciones mexicanas en el mercado estadounidense. BBVA documenta un patrocinio de Liga MX. Las cifras del ejercicio son hipótesis de negociación, independientes de esos acuerdos.", "FMF announced an extension of its adidas partnership. SUM identifies exclusive Mexican national-team rights in the US market. BBVA documents a Liga MX sponsorship. The exercise uses negotiation assumptions independent of these agreements."), 9.1, 12.1, color=MUTED)
    x=LEFT
    for label,url in [("FMF / adidas", FMF_SOURCE), (tr("SUM / territorios", "SUM / territories"), SUM_SOURCE), ("BBVA / Liga MX", BBVA_SOURCE), (tr("Partidos y asistencia / Apertura 2026", "Fixtures and attendance / Apertura 2026"), DATA_SOURCE)]:
        x=link(c,x,715,label,url)
    c.showPage()

def build(lang):
    language.set(lang)
    out = ROOT / "output/pdf" / OUTPUTS[lang]
    out.parent.mkdir(parents=True, exist_ok=True)
    c=Canvas(str(out), pagesize=letter, pageCompression=True)
    c.setTitle(tr("¿Qué gana la Federación? Capacidades y retorno", "Where can FMF create value? Capabilities and returns"))
    c.setAuthor("Índice MX")
    c.setSubject(tr("Decisiones comerciales, deportivas y operativas para la FMF", "Commercial, sporting and operating decisions for FMF"))
    first_page(c)
    second_page(c, featured_package())
    c.save()
    print(out)
if __name__=="__main__":
    for lang in OUTPUTS:
        build(lang)
