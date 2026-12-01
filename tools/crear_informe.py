"""Genera el informe ejecutivo en PDF a partir del diagnóstico de la FMF."""
import json
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.utils import ImageReader
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / "research.js").read_text().split(" = ", 1)[1].strip().removesuffix(";"))
SOURCES = {source["id"]: source for source in DATA["sources"]}
FONTS = ROOT / "assets" / "fonts"
for name, filename in {
    "Display": "barlow-condensed-600.ttf", "Heavy": "barlow-condensed-700.ttf",
    "Body": "dm-sans-400.ttf", "Medium": "dm-sans-500.ttf", "Bold": "dm-sans-700.ttf",
}.items():
    pdfmetrics.registerFont(TTFont(name, FONTS / filename))

PAPER, MIDNIGHT, INK, MUTED = "#FFFFFF", "#12232D", "#182D37", "#4D636D"
FAINT, LINE, GOLD, TEAL = "#EDF4F4", "#C8D7DB", "#D59C43", "#087F77"
W, H = letter
LEFT, RIGHT = 40, W - 40
OUT = ROOT / "output" / "pdf" / "Diagnostico-IA-FMF.pdf"
OUT.parent.mkdir(parents=True, exist_ok=True)
pdf = canvas.Canvas(str(OUT), pagesize=letter, pageCompression=True)
pdf.setTitle("La IA en el futbol mexicano | Diagnóstico preliminar de la FMF")
pdf.setAuthor("Equipo de diagnóstico")
pdf.setSubject("Capacidades, referentes internacionales y plan propuesto de 90 días")

def box(x, top, width, height, color):
    pdf.setFillColor(colors.HexColor(color))
    pdf.rect(x, H - top - height, width, height, fill=1, stroke=0)

def rule(x, top, right=RIGHT, color=LINE, width=0.65):
    pdf.setStrokeColor(colors.HexColor(color))
    pdf.setLineWidth(width)
    pdf.line(x, H - top, right, H - top)

def label(x, top, value, size=10, face="Body", color=INK, right=False):
    pdf.setFillColor(colors.HexColor(color))
    pdf.setFont(face, size)
    draw = pdf.drawRightString if right else pdf.drawString
    draw(x, H - top - size, value)

def para(x, top, width, value, size=11.4, leading=16, face="Body", color=INK):
    block = Paragraph(escape(value), ParagraphStyle(name=face, fontName=face, fontSize=size,
                      leading=leading, textColor=colors.HexColor(color), splitLongWords=False))
    _, height = block.wrap(width, H)
    block.drawOn(pdf, x, H - top - height)
    return top + height

def cite(x, top, ids):
    for item in ids:
        source = SOURCES[item]
        phrase = source["publisher"] + ", " + source["date"]
        font_size = 8.7
        width = pdfmetrics.stringWidth(phrase, "Medium", font_size)
        label(x, top, phrase, font_size, "Medium", MIDNIGHT)
        rule(x, top + 11.5, x + width, TEAL, .45)
        pdf.linkURL(source["url"], (x - 1, H-top-14, x+width+1, H-top+1), relative=0)
        x += width + 13

def footer(num):
    rule(LEFT, 746)
    label(LEFT, 755, "FMF  /  Diagnóstico preliminar de IA", 8.6, "Medium", MUTED)
    label(RIGHT, 755, f"{num} / 5", 8.6, "Medium", MUTED, right=True)

def page_base(num, section):
    box(0, 0, W, H, PAPER)
    label(LEFT, 27, section, 10.1, "Bold", MIDNIGHT)
    label(RIGHT, 27, "30 noviembre 2026", 9.3, "Medium", MUTED, right=True)
    rule(LEFT, 47)
    footer(num)

def page_heading(title, description):
    label(LEFT, 61, title, 39, "Heavy", MIDNIGHT)
    return para(LEFT, 121, RIGHT-LEFT-12, description, 11.3, 16, "Body", MUTED)

def finish():
    pdf.showPage()

# Apertura
box(0, 0, W, H, PAPER)
box(0, 0, W, 254, MIDNIGHT)
label(LEFT, 30, "Federación Mexicana de Futbol", 13, "Medium", "#B6DEDB")
label(RIGHT, 34, "30 noviembre 2026", 10, "Medium", "#B6DEDB", right=True)
rule(LEFT, 61, color="#49706F")
label(LEFT, 72, "La IA en el", 64, "Heavy", PAPER)
label(LEFT, 134, "futbol mexicano", 64, "Heavy", PAPER)
label(LEFT, 222, "Diagnóstico preliminar y referentes internacionales", 14, "Medium", PAPER)
photo = ImageReader(str(ROOT/"studio"/"assets"/"mexico-moscu.jpg"))
image_width, image_height = photo.getSize()
scaled_height = image_height * W/image_width
photo_top, banner_height = 254, 221
# The uniform scale retains the original aspect ratio. Show faces and shoulders.
pdf.saveState()
clip_path = pdf.beginPath()
clip_path.rect(0, H-photo_top-banner_height, W, banner_height)
pdf.clipPath(clip_path, stroke=0, fill=0)
pdf.drawImage(photo, 0, H-photo_top-scaled_height+(scaled_height-banner_height)*0.34,
              width=W, height=scaled_height)
pdf.restoreState()
credit = "México, Moscú 2018. Foto recortada: D. Sadovnikov / soccer.ru."
label(LEFT,480,credit,7.6,"Body",MUTED)
for phrase, url, x in [
    ("Original en Wikimedia", "https://commons.wikimedia.org/wiki/File:Ger-Mex_(13).jpg", 414),
    ("CC BY-SA 3.0", "https://creativecommons.org/licenses/by-sa/3.0/", 510)
]:
    width=pdfmetrics.stringWidth(phrase,"Medium",7.6)
    label(x,480,phrase,7.6,"Medium",TEAL)
    rule(x,490,x+width,TEAL,.4)
    pdf.linkURL(url,(x-1,H-492,x+width+1,H-478),relative=0)
label(LEFT, 505, "La decisión para la FMF", 29, "Heavy", MIDNIGHT)
para(LEFT, 551, RIGHT-LEFT, "El CITEC reúne desde 2018 datos, video y herramientas de rendimiento. Las fuentes públicas acreditan uso de IA en procesos deportivos concretos. La madurez del conjunto de la FMF sigue por validar. Conviene medir qué decisiones mejoran y dónde persiste el trabajo manual.", 13.1, 18.8)
cite(LEFT, 636, ["citec18", "citec26", "fifapro", "saot"])
box(LEFT, 666, 4, 55, GOLD)
para(LEFT+15, 671, RIGHT-LEFT-23, "Para la primera reunión, pedir un informe de partido reciente. Seguir un pase desde el evento y el video hasta la nota que recibe el cuerpo técnico. Cronometrar la revisión con el analista.", 11.3, 16.5, "Medium")
footer(1)
finish()

# Evidencia mexicana
page_base(2, "México")
page_heading("Qué ya está en marcha", "En la FMF conviven una capacidad institucional, servicios contratados y procesos en operación. Cada uno exige una pregunta distinta en la entrevista.")
rows = [
 ("Infraestructura", "El CITEC reúne a siete aliados", "La FMF identificó responsables de implementación y alianzas en 2025. En agosto de 2026 sumó siete socios que cubren datos, video, rendimiento y gestión de atletas.", "¿Qué fuentes se pueden cruzar y reutilizar?", ["citec25","citec26"]),
 ("Selecciones", "Una experiencia de torneo y un despliegue más amplio", "Lenovo reporta que las 48 selecciones del Mundial 2026 usaron FIFA AI Pro, una herramienta del torneo. Sportian proporcionó su plataforma a la varonil y anunció acceso para 51 clubes y su incorporación a la selección femenil.", "¿Qué módulos usan los analistas semana a semana?", ["fifapro","sportian"]),
 ("Liga MX", "El fuera de lugar semiautomático llegó al VAR", "Genius Sports sitúa el inicio en el Clausura 2026. El sistema alerta al VAR. El reglamento de esa temporada reservó la decisión final al árbitro.", "¿Cuánto duran las revisiones y qué alertas se corrigen?", ["saot","reg25"]),
 ("Afición", "La FMF declara finalidades comerciales de IA", "El aviso de Fan Engagement contempla estimar intereses y evaluar servicios digitales. Corresponde a las áreas comercial y de datos confirmar qué modelos se usan y qué beneficio aportan.", "¿Qué campañas permiten medir un efecto incremental?", ["fan"])
]
for i,(area,title,body,question,ids) in enumerate(rows):
    top=174+i*137
    rule(LEFT,top)
    label(LEFT,top+12,area,11.1,"Bold",MUTED)
    label(155,top+9,title,21,"Display",MIDNIGHT)
    end=para(155,top+42,RIGHT-155,body,10.7,14.3)
    end=para(155,end+5,RIGHT-155,question,10.4,13.4,"Bold",INK)
    cite(155,end+3,ids)
finish()

# Comparación por hito, incluida una fila por caso mexicano.
page_base(3, "Benchmark internacional")
page_heading("Qué vale la pena comparar", "La escala describe el avance de un proceso en la fecha de su fuente. Los puntos llenos señalan hitos documentados y los vacíos indican qué falta verificar.")
start=179
box(LEFT,start,RIGHT-LEFT,37,MIDNIGHT)
label(LEFT+10,start+10,"Institución y proceso",10.4,"Bold",PAPER)
columns=[338,400,459,532]
for center,heading in zip(columns,["Propósito","Acceso","Uso","Impacto"]):
    half=pdfmetrics.stringWidth(heading,"Bold",9.3)/2
    label(center-half,start+11,heading,9.3,"Bold",PAPER)
cases=[
 ("México", "FIFA AI Pro en el Mundial varonil", "fifapro",3),
 ("México", "Sportian para 51 clubes", "sportian",2),
 ("Liga MX", "Fuera de lugar semiautomático", "saot",3),
 ("México", "Perfil de intereses de aficionados", "fan",1),
 ("Alemania", "Visoría juvenil con cámaras de IA", "dfb",3),
 ("Brasil", "Analítica de la selección femenil", "cbf",2),
 ("EE. UU.", "Catalogación del archivo audiovisual", "ussf",3),
 ("Japón", "Uso de IA en la práctica del entrenador", "jfa",2),
]
for i,(country,case,key,level) in enumerate(cases):
    top=start+37+i*38
    if i%2==0: box(LEFT,top,RIGHT-LEFT,38,FAINT)
    label(LEFT+10,top+3,country+"   /   "+SOURCES[key]["publisher"]+", "+SOURCES[key]["date"],8.5,"Bold",MUTED)
    case_width = pdfmetrics.stringWidth(case,"Medium",10.1)
    label(LEFT+10,top+17,case,10.1,"Medium",MIDNIGHT)
    rule(LEFT+10,top+29,LEFT+10+case_width,TEAL,.42)
    pdf.linkURL(SOURCES[key]["url"],(LEFT+9,H-top-31,LEFT+12+case_width,H-top-12),relative=0)
    for j,center in enumerate(columns):
        hit=j<level
        pdf.setFillColor(colors.HexColor(MIDNIGHT if hit else (FAINT if i%2==0 else PAPER)))
        pdf.setStrokeColor(colors.HexColor(MIDNIGHT if hit else "#8FA4AA"))
        pdf.setLineWidth(.85)
        pdf.circle(center,H-top-19,4.1,stroke=1,fill=1)
    rule(LEFT,top+38)
label(LEFT,537,"Qué trasladar al diagnóstico",23,"Heavy",MIDNIGHT)
lessons=[
 ("Alemania", "El DFB filmó torneos sub-14 a sub-16. Medir cobertura de sedes y tiempo para localizar un clip."),
 ("Brasil", "La CBF contrató Driblab hasta 2027. Medir ligas femeniles cubiertas y horas por informe de rival."),
 ("EE. UU.", "U.S. Soccer renovó su archivo con Veritone. Cronometrar búsquedas de clips y seguir las licencias."),
 ("Japón", "La JFA publicó un curso práctico de IA. Comprobar si el entrenador aplica la tarea un mes después."),
]
for i,(place,lesson) in enumerate(lessons):
    col=i%2; row=i//2; x=LEFT+col*277; top=582+row*72
    label(x,top,place,11,"Bold",MIDNIGHT)
    para(x,top+18,249,lesson,10.7,15)
finish()

# Diagnóstico
page_base(4, "Evaluación interna")
page_heading("Qué revisar con el equipo", "Seguir una secuencia desde el video hasta la sesión técnica. Completar el diagnóstico con quienes preparan, revisan y utilizan la evidencia de cada partido.")
checks = [
 ("Estrategia", "¿Quién responde por el resultado?", "Revisar cartera, presupuesto y decisiones recientes con Dirección y CITEC."),
 ("Datos", "¿Es posible cruzar dos fuentes?", "Tomar un partido de prueba. Comprobar identificadores, exportación, cobertura y permisos de reutilización."),
 ("Adopción", "¿Qué cambia en una jornada real?", "Observar a analistas y operadores. Contrastar registros de uso con una entrega reciente de la varonil y la femenil."),
 ("Supervisión", "¿Quién puede corregir una salida?", "Seguir una nota de partido hasta su aprobación. Revisar permisos, referencias y cambios con Jurídico y el responsable de inteligencia deportiva del club."),
 ("Formación", "¿Puede repetir la tarea otro equipo?", "Pedir el mismo entregable a un usuario nuevo y uno habitual. Observar autonomía y esfuerzo de revisión."),
 ("Valor", "¿Qué se gana después de revisar?", "Comparar tiempo, correcciones y costo por entrega. Acordar quién revisará esos indicadores cada mes.")
]
for i,(scope,question,action) in enumerate(checks):
    col=i%2; row=i//2; x=LEFT+col*275; top=176+row*135
    rule(x,top,x+253)
    label(x,top+9,scope,10.1,"Bold",MUTED)
    para(x,top+29,251,question,19.2,22.1,"Display",MIDNIGHT)
    para(x,top+61,247,action,10.9,15.3)
box(LEFT,592,RIGHT-LEFT,138,FAINT)
label(LEFT+16,606,"Finalidad, consentimiento y acceso de terceros",21,"Display",MIDNIGHT)
end=para(LEFT+16,638,RIGHT-LEFT-32,"En julio de 2026, la Secretaría Anticorrupción y Buen Gobierno anunció una sanción por el tratamiento de datos personales en FAN ID, un proyecto distinto de Fan Engagement. Para cada piloto, verificar con Jurídico la finalidad, la evidencia de consentimiento cuando corresponda y qué proveedores pueden acceder a los datos.",10.7,14.7)
cite(LEFT+16,end+4,["fanid","fan"])
finish()

# Plan
page_base(5, "Incorporación al trabajo diario")
page_heading("Una decisión en 90 días", "Comparar una nota de jugada elaborada con el flujo actual del CITEC y otra con la repetición por eventos. El analista valida la evidencia y el cuerpo técnico decide cómo utilizarla.")
steps=[
 ("1 a 30", "Medir la entrega actual", "CITEC y analistas de selecciones", "Cronometrar desde la selección del pase hasta la aprobación de la nota. Comprobar permisos y herramientas. Si el CITEC ya cubre la tarea, adoptar esa función y cerrar el piloto."),
 ("31 a 60", "Contrastar 20 secuencias", "Dos analistas de selecciones y CITEC", "Alternar analistas y métodos. Incluir cinco destinos hipotéticos de pase. Cotejar con video, reloj y evento. Ante una discrepancia, devolver la nota al analista."),
 ("61 a 90", "Decidir sobre la incorporación", "Dirección deportiva y responsable de análisis", "Repetir con otro analista. Contar tiempo de revisión, correcciones y costo por nota aceptada. Con los resultados, integrar con el flujo vigente, ajustar o cerrar.")
]
for i,(period,title,owner,action) in enumerate(steps):
    top=169+i*115
    rule(LEFT,top)
    label(LEFT,top+10,"Días",9.3,"Bold",MUTED)
    label(LEFT,top+25,period,24,"Heavy",MIDNIGHT)
    label(137,top+9,title,23,"Display",MIDNIGHT)
    label(137,top+40,owner,10.4,"Bold",MUTED)
    para(137,top+58,RIGHT-137,action,10.8,15)
box(LEFT,521,RIGHT-LEFT,203,MIDNIGHT)
label(LEFT+18,535,"Umbrales propuestos para el piloto",23,"Display",PAPER)
criteria=[
 ("19 de 20", "Notas aceptadas en primera revisión. El analista contrasta actores, instante y conclusión con video y evento."),
 ("5 de 5", "Destinos alternativos identificados como hipótesis. Su valor supone que el pase se completa."),
 ("30 %", "Reducción mínima de la mediana de tiempo hasta aprobar la nota, con revisión y retrabajo incluidos.")
]
for i,(number,text) in enumerate(criteria):
    x=LEFT+18+i*168
    label(x,578,number,27,"Heavy","#FFCE80")
    para(x,618,154,text,10.4,14.8,"Body",PAPER)
rule(LEFT+18,690,RIGHT-18,color="#557778")
para(LEFT+18,697,RIGHT-LEFT-36,"Detener ante datos sin autorización o escenarios presentados como hechos. Ampliar con calidad sostenida y responsable asignado.",9.4,13.1,"Medium",PAPER)
finish()
pdf.save()
print(OUT)
