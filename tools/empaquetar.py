"""Build the meeting copy as one offline HTML file, including its downloadable PDF."""
import base64
import mimetypes
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def uri(path):
    kind = mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
    encoded = base64.b64encode(path.read_bytes()).decode('ascii')
    return f'data:{kind};base64,{encoded}'

def inline_style(match):
    path = ROOT / match[1]
    css = path.read_text()
    def asset_url(reference):
        asset = path.parent / reference[1]
        return f'url("{uri(asset)}")'
    css = re.sub(r'url\("([^"]+)"\)', asset_url, css)
    return '<style>\n' + css + '\n</style>'

def inline_script(match):
    code = (ROOT / match[1]).read_text().replace('</script', r'<\/script')
    return '<script>\n' + code + '\n</script>'

def build():
    html = (ROOT / 'entre-lineas.html').read_text()
    html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', inline_style, html)
    html = re.sub(r'<script src="([^"]+)"></script>', inline_script, html)
    pdf = ROOT / 'output/pdf/Diagnostico-IA-FMF.pdf'
    html = html.replace('href="output/pdf/Diagnostico-IA-FMF.pdf"', f'href="{uri(pdf)}"')
    html = html.replace('href="assets/indice-mx.svg"', f'href="{uri(ROOT / "assets/indice-mx.svg")}"')
    licenses = '\n\n'.join(p.read_text() for p in sorted((ROOT / 'assets/fonts').glob('*OFL.txt')))
    html = html.replace('</head>', f'<script type="text/plain" id="font-licenses">{licenses}</script>\n</head>')
    out = ROOT / 'output/Entre-lineas-FMF.html'
    out.write_text(html)
    print(f'{out.name} ({out.stat().st_size:,} bytes)')
    
if __name__ == '__main__':
    build()
