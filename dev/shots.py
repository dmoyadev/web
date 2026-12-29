"""
The screenshots of the projects, from dev/raw/shots (not in the repo) to src/assets/shots, in two widths each.

    python3 dev/shots.py            all of them
    python3 dev/shots.py lnx tram   the ones that start like that

Every one was taken by running the project with made-up data.
"""
import json
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).parent
RAW = HERE / 'raw' / 'shots'
OUT = HERE.parent / 'src' / 'assets' / 'shots'

# name: (file, kind, crop). The kind says how wide it gets and what frame it goes in
SHOTS = {
    'gobernansa-comunidad': ('gobx-comm', 'browser'),
    'gobernansa-morosidad': ('gobx-arrears', 'browser'),
    'gobernansa-junta': ('gobx-extra', 'browser'),
    'gobernansa-averias': ('gobx-issues', 'browser'),
    'gobernansa-obligaciones': ('gobx-obl', 'browser'),
    'gobernansa-inicio': ('gob-app-home', 'phone'),
    'gobernansa-convocatoria': ('gob-app-meeting', 'phone'),
    'gobernansa-aviso': ('gob-app-new', 'phone'),
    'gobernansa-reservas': ('gob-app-book', 'phone'),
    'gobernansa-incidencias': ('gob-app-issues', 'phone'),
    'lnx-inicio': ('lnx-home', 'browser'),
    'lnx-piezas': ('lnx-alive', 'browser'),
    'lnx-temas': ('lnx-builder', 'browser'),
    'lnx-docs': ('lnx-date', 'browser'),
    'inbox-calendar': ('inbox-calendar', 'panel'),
    'inbox-dark': ('inbox-calendar-dark', 'panel'),
    'inbox-nord': ('inbox-nord', 'panel'),
    'inbox-oled': ('inbox-oled', 'panel'),
    'inbox-slate': ('inbox-slate', 'panel'),
    'inbox-minimal': ('inbox-minimal', 'panel'),
    'inbox-resumen': ('inbox-summary', 'panel'),
    'inbox-summary': ('inbox-summary-en', 'panel'),
    'tranvia-inicio': ('tram-home', 'browser'),
    'tranvia-paradas': ('tram-stops', 'browser'),
    'tranvia-movil': ('tram-home-m', 'phone'),
    'tranvia-horario': ('tram-hours-m', 'phone'),
    'tranvia-mapa': ('tram-stops-m', 'phone'),
    'evenross-inicio': ('evenross-home', 'browser'),
    'evenross-tienda': ('evenross-shop', 'browser'),
    'evenross-proceso': ('evenross-proceso', 'browser'),
    'evenross-movil': ('evenross-home-m', 'phone'),
    'gitlab-chat': ('ext-gitlab', 'browser'),
    'bitbucket-cobertura': ('ext-dash', 'browser'),
    'bitbucket-tests': ('ext-junit', 'browser'),
    'gudbooks-buscar': ('gud-search', 'phone'),
    'gudbooks-libro': ('gud-book', 'phone'),
    'genoma-inicio': ('genoma-a', 'phone'),
    'genoma-zeus': ('genoma-zeus2', 'phone'),
    'gas-inicio': ('gas-home', 'phone'),
    'gas-repostaje': ('gas-refill', 'phone'),
    'ikamu-actividades': ('ikamu-home', 'browser'),
    'jaenrss-lector': ('rss-desk', 'browser'),
    'jaenrss-movil': ('rss-list', 'phone'),
    'solar-planetas': ('sol-big1', 'browser', (0, 165, 1400, 1040)),
    'mascotas-lista': ('adopt-list', 'browser'),
    # These two have a shape of their own
    'iartists-cuentas': ('iartists-accounts', 'browser'),
    'paytks-perfil': ('paytks-profile', 'phone'),
}
WIDTHS = {'browser': (1440, 760), 'phone': (720, 420), 'panel': (720, 420)}

only = sys.argv[1:]
total = 0
for name, (file, kind, *crop) in SHOTS.items():
    if only and not name.startswith(tuple(only)):
        continue
    source = RAW / f'{file}.png'
    if not source.exists():
        print('missing', source)
        continue
    image = Image.open(source).convert('RGB')
    if crop:
        image = image.crop(crop[0])
    for width in sorted({min(width, image.width) for width in WIDTHS[kind]}):
        small = image.resize((width, round(image.height * width / image.width)), Image.LANCZOS)
        target = OUT / f'{name}-{width}.webp'
        small.save(target, quality=80, method=6)
        total += target.stat().st_size
print(f'{total / 1e6:.2f} MB')
