"""Turns the raw pictures of pictures.mjs into the icons, the sharing images and the posters.

    python3 dev/pictures.py [folder]    writes in the project, or in another folder to look at them first

It needs Pillow. The 32 px icon is the favicon.svg drawn at that size, so it is not made here.
"""
import re
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
RAW = HERE / 'raw'
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT
PINK = (255, 94, 214)


def there(name):
    return (RAW / name).exists()


def place(name):
    path = OUT / name
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def favicon():
    """The same drawing as the logo in the header, on a pink tile."""
    source = (ROOT / 'src/lib/mark.ts').read_text(encoding='utf8')
    neck = re.search(r"NECK = '(.*?)';", source).group(1)
    head = ''.join(re.findall(r"^\t'(<.*>)',$", source, flags=re.M))
    place('public/favicon.svg').write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><defs><clipPath id="a"><rect width="40" height="40" rx="10"/></clipPath></defs>'
        f'<g clip-path="url(#a)"><path fill="#ff5ed6" d="M0 0h40v40H0z"/><g transform="translate(1.600 3) scale(1.150)">{neck}{head}</g></g></svg>\n')


def icons():
    raw = Image.open(RAW / 'icon.png')

    def icon(box, size, name):
        side = box[2] - box[0]
        tile = Image.new('RGB', (side, side), PINK)
        tile.paste(raw, (-box[0], -box[1]), raw.split()[3])
        tile.resize((size, size), Image.LANCZOS).save(place(f'public/img/{name}.png'))

    close = (126, 82, 886, 842)
    for size in (512, 192, 180):
        icon(close, size, f'icon-{size}')
    icon((-24, -86, 1036, 974), 512, 'icon-maskable-512')


def share(lang):
    picture = Image.open(RAW / f'og-{lang}.png').convert('RGB').resize((1200, 630), Image.LANCZOS)
    picture.save(place(f'public/img/og-{lang}.jpg'), quality=86, optimize=True, progressive=True)


def poster(name):
    picture = Image.open(RAW / f'{name}.png')
    left, top, right, bottom = picture.getbbox()
    air = 12
    picture = picture.crop((max(0, left - air), max(0, top - air), min(picture.width, right + air), min(picture.height, bottom + air)))
    if name == 'dani':
        picture = picture.resize((1600, round(picture.height * 1600 / picture.width)), Image.LANCZOS)
    picture.save(place(f'src/assets/img/{name}.webp'), quality=82, alpha_quality=90, method=6)


favicon()
if there('icon.png'):
    icons()
for lang in ('es', 'en'):
    if there(f'og-{lang}.png'):
        share(lang)
for name in ('dani', 'ea'):
    if there(f'{name}.png'):
        poster(name)
