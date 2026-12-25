"""Render the project's explanatory guide as a standalone personal HTML file.

Uses only the standard library. Supports the Markdown subset used by this guide:
headings, paragraphs, ordered lists, tables, fenced code, links and emphasis.
Run from any directory: python docs/renderizar_guia.py
"""

import re
import unicodedata
from html import escape
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs/guia-explicada.md"
DESTINATION = ROOT / "personal/marcador-por-dentro.html"


def slug(text):
    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", plain.lower()).strip("-")


def inline(text):
    tokens = []

    def protect(value):
        tokens.append(value)
        return f"\x00{len(tokens) - 1}\x00"

    text = re.sub(r"`([^`]+)`", lambda m: protect(f"<code>{escape(m[1])}</code>"), text)

    def link(match):
        label, target = match.groups()
        if not urlsplit(target).scheme and not target.startswith("#"):
            path, _, fragment = target.partition("#")
            resolved = (SOURCE.parent / path).resolve()
            if not resolved.is_file():
                raise ValueError(f"Broken guide link: {target}")
            target = resolved.as_uri() + (f"#{fragment}" if fragment else "")
        return protect(f'<a href="{escape(target, quote=True)}">{escape(label)}</a>')

    text = re.sub(r"\[([^]]+)\]\(([^)]+)\)", link, text)
    text = escape(text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    return re.sub(r"\x00(\d+)\x00", lambda m: tokens[int(m[1])], text)


def render(markdown):
    lines = markdown.splitlines()
    body, navigation = [], []
    i, section = 0, False
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
            continue
        if line.startswith("# "):
            i += 1
            continue
        if line.startswith("## "):
            if section:
                body.append("</section>")
            title = line[3:]
            anchor = slug(title)
            navigation.append(f'<a href="#{anchor}">{escape(title)}</a>')
            body.append(f'<section aria-labelledby="{anchor}"><h2 id="{anchor}">{escape(title)}</h2>')
            section = True
        elif line.startswith("### "):
            body.append(f"<h3>{escape(line[4:])}</h3>")
        elif line.startswith("```"):
            code = []
            i += 1
            while i < len(lines) and not lines[i].startswith("```"):
                code.append(lines[i])
                i += 1
            body.append('<pre tabindex="0" aria-label="Esquema de carpetas o datos"><code>' + escape("\n".join(code)) + "</code></pre>")
        elif line.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                cells = [cell.strip() for cell in lines[i].strip("|").split("|")]
                if not all(re.fullmatch(r":?-+:?", cell) for cell in cells):
                    rows.append(cells)
                i += 1
            title = f"Tabla {len([b for b in body if 'table-wrap' in b]) + 1}"
            body.append(f'<div class="table-wrap" role="region" tabindex="0" aria-label="{title}"><table><thead><tr>')
            body.extend(f'<th scope="col">{inline(cell)}</th>' for cell in rows[0])
            body.append("</tr></thead><tbody>")
            for row in rows[1:]:
                body.append("<tr>" + "".join(f"<td>{inline(cell)}</td>" for cell in row) + "</tr>")
            body.append("</tbody></table></div>")
            continue
        elif re.match(r"\d+\. ", line):
            body.append("<ol>")
            while i < len(lines) and re.match(r"\d+\. ", lines[i]):
                body.append(f"<li>{inline(re.sub(r'^\d+\. ', '', lines[i]))}</li>")
                i += 1
            body.append("</ol>")
            continue
        else:
            paragraph = [line]
            while i + 1 < len(lines) and lines[i + 1].strip() and not re.match(r"^(#|\||```|\d+\. )", lines[i + 1]):
                i += 1
                paragraph.append(lines[i])
            body.append(f"<p>{inline(' '.join(paragraph))}</p>")
        i += 1
    if section:
        body.append("</section>")
    return "\n".join(body), "\n".join(navigation)


CSS = """
:root{color-scheme:light;--bg:#edf3ef;--card:#fff;--ink:#172a23;--muted:#486156;--line:#c8d8ce;--accent:#126344;--soft:#e1eee6}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:24px}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.7 system-ui,-apple-system,'Segoe UI',sans-serif}a{color:var(--accent);text-underline-offset:3px}button,input{font:inherit}button{cursor:pointer}button,input{border:1px solid var(--line);border-radius:8px;padding:9px 12px;background:var(--card);color:var(--ink)}input{width:100%}:focus-visible{outline:3px solid var(--accent);outline-offset:3px}.shell{max-width:1450px;margin:auto;display:grid;grid-template-columns:290px minmax(0,1fr);gap:32px;padding:28px}.sidebar{position:sticky;top:24px;align-self:start;max-height:calc(100vh - 48px);overflow:auto;padding:20px;background:var(--card);border:1px solid var(--line);border-radius:14px}.sidebar strong{display:block;font-size:22px}nav{display:grid;gap:4px;margin-top:16px}nav a{font-size:14px;text-decoration:none;padding:7px;border-radius:6px}nav a:hover,nav a:focus-visible{background:var(--soft)}label{display:block;font-size:14px;font-weight:650;margin-top:20px}.tools{display:flex;gap:8px;margin-top:16px}.tools button{font-size:14px}main{min-width:0}header{background:#124d37;color:#fff;padding:36px;border-radius:16px;margin-bottom:24px}header h1{font-size:clamp(2rem,4vw,3rem);line-height:1.15;margin:10px 0 16px}header p{max-width:65ch}header a{color:#fff}.eyebrow{text-transform:uppercase;letter-spacing:.1em;font-size:12px}section{background:var(--card);border:1px solid var(--line);border-left:5px solid var(--accent);border-radius:12px;padding:28px;margin:24px 0}h2{font-size:1.65rem;line-height:1.25;margin:0 0 22px}h3{font-size:1.15rem;margin:28px 0 14px}p{margin:14px 0}li{margin:14px 0;padding-left:4px}li::marker{font-weight:750;color:var(--accent)}code{font: .85em/1.6 ui-monospace,Consolas,monospace;overflow-wrap:anywhere;background:var(--soft);padding:2px 5px;border-radius:4px}pre{overflow:auto;padding:20px;background:var(--soft);border:1px solid var(--line);border-radius:8px;font-size:13px}pre code{padding:0;white-space:pre;overflow-wrap:normal}.table-wrap{overflow:auto;border:1px solid var(--line);border-radius:8px;margin:20px 0}table{width:100%;border-collapse:collapse;font-size:15px;min-width:530px}th,td{text-align:left;vertical-align:top;padding:13px;border-bottom:1px solid var(--line)}th{background:var(--soft)}tr:last-child td{border-bottom:0}td{min-width:135px}td code{display:inline-block;margin:2px 0;max-width:100%}.muted{color:var(--muted);font-size:14px}[hidden]{display:none!important}.skip{position:absolute;left:12px;top:-100px;background:var(--card);padding:12px}.skip:focus{top:12px;z-index:5}body.dark{color-scheme:dark;--bg:#101c17;--card:#192a22;--ink:#eef5f0;--muted:#b6cabc;--line:#3a5143;--accent:#84d5a9;--soft:#263e30}body.dark header{background:#163e2b}@media(max-width:950px){.shell{grid-template-columns:1fr;padding:16px;gap:16px}.sidebar{position:static;max-height:none}nav{grid-template-columns:repeat(2,minmax(0,1fr))}section{padding:20px}header{padding:24px}}@media(max-width:500px){nav{grid-template-columns:1fr}body{font-size:16px}section{padding:18px}h2{font-size:1.4rem}}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}@media print{.sidebar,.skip{display:none}.shell{display:block;padding:0}body{background:white;color:black;font-size:11pt}section{break-inside:auto;border:0;border-bottom:1px solid #ccc;padding:12px 0}header{background:white;color:black;padding:0}header a{color:black}.table-wrap,pre{overflow:visible}table{min-width:0;font-size:9pt}a{color:inherit}}
"""

SCRIPT = """
const search=document.querySelector('#buscar');
const sections=[...document.querySelectorAll('main section')];
const links=[...document.querySelectorAll('nav a')];
const normalize=s=>s.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();
search.addEventListener('input',()=>{const q=normalize(search.value.trim());let count=0;sections.forEach((s,i)=>{const show=!q||normalize(s.textContent).includes(q);s.hidden=!show;links[i].hidden=!show;if(show)count++;});document.querySelector('#estado').textContent=q?`${count} secciones encontradas`:`${sections.length} secciones · presentación y guía paso a paso`;});
document.querySelector('#tema').addEventListener('click',e=>{const dark=document.body.classList.toggle('dark');e.currentTarget.setAttribute('aria-pressed',String(dark));e.currentTarget.textContent=dark?'Tema claro':'Tema oscuro';});
document.querySelector('#imprimir').addEventListener('click',()=>window.print());
"""


def main():
    body, navigation = render(SOURCE.read_text(encoding="utf-8-sig"))
    html = f'''<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Marcador por dentro · guía del proyecto</title><style>{CSS}</style></head>
<body><a class="skip" href="#contenido">Saltar a la guía</a><div class="shell">
<aside class="sidebar" aria-label="Índice y herramientas"><strong>Marcador por dentro</strong><p class="muted">Cómo funciona y dónde está cada cosa.</p><label for="buscar">Buscar un concepto o archivo</label><input id="buscar" type="search" placeholder="Ej.: xG, fotos, PGlite…"><p id="estado" class="muted" role="status">{len(navigation.splitlines())} secciones · presentación y guía paso a paso</p><nav aria-label="Secciones de la guía">{navigation}</nav><div class="tools"><button id="tema" aria-pressed="false">Tema oscuro</button><button id="imprimir">Imprimir</button></div></aside>
<main id="contenido"><header><span class="eyebrow">Guía personal · arquitectura y archivos</span><h1>Entiende Marcador, paso a paso.</h1><p>Primero sigue el recorrido de un dato. Después localiza la pantalla, el cálculo o el modelo que quieres entender.</p><a href="{(ROOT / 'docs/README.md').as_uri()}">Abrir el índice de documentación</a></header>{body}</main></div><script>{SCRIPT}</script></body></html>'''
    DESTINATION.parent.mkdir(exist_ok=True)
    DESTINATION.write_text(html, encoding="utf-8")
    print(f"Guía generada: {DESTINATION}")


if __name__ == "__main__":
    main()
