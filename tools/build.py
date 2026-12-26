"""Build dist/ from src/: fill the SVG placeholders and inline the CSS. Usage: build.py SRC DIST [--preview]"""
import re, shutil, sys
from pathlib import Path

src, dist = Path(sys.argv[1]), Path(sys.argv[2])
preview = '--preview' in sys.argv
gen = Path(__file__).resolve().parent.parent / 'gen'

M = open(gen / 'mark.svg.txt').read()
M_PATH = re.search(r'<path fill="currentColor" d="([^"]+)"', M).group(1)
T_L = "M122 648C128 742 121 832 104 908C138 834 160 744 170 648Z"
T_R = "M669 648C663 742 670 832 687 908C653 834 631 744 621 648Z"
MARK = ('<svg class="mark" viewBox="0 0 791 900" aria-hidden="true" focusable="false">'
        '<g transform="translate(0 880) scale(1 -1)">'
        f'<path fill="currentColor" d="{M_PATH}"/>'
        f'<path fill="currentColor" d="{T_L}"/>'
        f'<path class="tufts-r" fill="currentColor" d="{T_R}"/>'
        '</g></svg>')
flip = lambda d: re.sub(r'(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)', lambda m: f'{m.group(1)} -{m.group(2)}', d)
TUFTS = ('<svg class="tufts" viewBox="0 -900 791 900" aria-hidden="true" focusable="false">'
         f'<path class="t-l" d="{flip(T_L)}"/><path class="t-r" d="{flip(T_R)}"/></svg>')
EYE = ('<svg class="eye" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
       '<g class="eye__shut" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">'
       '<path d="M3 11c2.6 3.4 5.6 5 9 5s6.4-1.6 9-5"/><path d="M6.5 14.6 5 16.8M12 16v2.6M17.5 14.6l1.5 2.2"/></g>'
       '<g class="eye__open"><path d="M2 12c2.6-4.3 6-6.5 10-6.5s7.4 2.2 10 6.5c-2.6 4.3-6 6.5-10 6.5S4.6 16.3 2 12Z" '
       'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'
       '<circle cx="12" cy="12" r="3.6" fill="#f5a668"/><ellipse cx="12" cy="12" rx="1.3" ry="3" fill="#191919"/></g></svg>')
PIXELS = open(gen / 'pixels.svg.txt').read()
LYNX = open(gen / 'lynx.svg.txt').read()

def lynx(suffix, cls):
    s = LYNX.replace('lynx-iris', f'lynx-iris-{suffix}').replace('lynx-eye-l', f'lynx-eye-l-{suffix}').replace('lynx-eye-r', f'lynx-eye-r-{suffix}')
    return s.replace('<svg class="lynx"', f'<svg class="{cls}"', 1)

def inline_css(html):
    def repl(m):
        css = (src / m.group(1)).read_text()
        css = css.replace('url("../fonts/', 'url("fonts/')
        return f'<style data-from="{m.group(1)}">\n{css}\n</style>'
    return re.sub(r'<link rel="stylesheet" href="([^"]+)" data-inline>', repl, html)

if dist.exists():
    shutil.rmtree(dist)
dist.mkdir(parents=True)
for page in ('index.html', '404.html'):
    h = (src / page).read_text()
    h = h.replace('<!--@mark-->', MARK).replace('<!--@tufts-->', TUFTS).replace('<!--@eye-->', EYE)
    h = h.replace('<!--@pixels-->', PIXELS)
    if page == 'index.html':
        h = h.replace('<!--@lynx-->', lynx('lnx', 'lynx'), 1)
        h = h.replace('<!--@lynx-footer-->', lynx('pie', 'lynx lynx--outlined lynx--looks'), 1)
    else:
        h = h.replace('<!--@lynx-->', lynx('404', 'lynx lynx--looks'), 1)
    h = re.sub(r'[ \t]*<!--@base-->\n?', '' if preview else '\t<base href="/">\n', h)
    h = inline_css(h)
    assert '<!--@' not in h, page
    (dist / page).write_text(h)
for d in ('js', 'fonts', 'img'):
    shutil.copytree(src / d, dist / d)
for f in src.iterdir():
    if f.is_file() and f.suffix in {'.svg', '.ico', '.png', '.jpg', '.txt', '.xml', '.webmanifest'}:
        shutil.copy(f, dist / f.name)
print('built', dist)
