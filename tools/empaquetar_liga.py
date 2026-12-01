"""Produce the standalone, network-independent Liga MX workbench."""
from pathlib import Path
import re
from empaquetar import ROOT, uri, inline_style, inline_script

def main():
    html=(ROOT/'liga.html').read_text()
    html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',inline_style,html)
    html=re.sub(r'<script src="([^"]+)"></script>',inline_script,html)
    for pdf_name in ("Diagnostico-IA-FMF.pdf", "Capacidades-y-retorno-FMF.pdf", "FMF-AI-Assessment.pdf", "FMF-Capabilities-and-Value.pdf"):
        pdf_path = Path("output/pdf") / pdf_name
        html = html.replace(f'href="{pdf_path}"', f'href="{uri(ROOT / pdf_path)}"')
    html = html.replace('href="assets/indice-mx.svg"', f'href="{uri(ROOT / "assets/indice-mx.svg")}"')
    licenses=list((ROOT/'assets/fonts').glob('*OFL.txt'))+list((ROOT/'liga/vendor').glob('*.txt'))
    legal='\n\n'.join(p.name+'\n'+p.read_text() for p in licenses)
    html=html.replace('</head>','<script type="text/plain" id="asset-licenses">'+legal+'</script>\n</head>')
    path=ROOT/'output/Observatorio-Liga-MX.html'
    path.write_text(html)
    print(f'{path.name} ({path.stat().st_size:,} bytes)')
if __name__=='__main__':main()
