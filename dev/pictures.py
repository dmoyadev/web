"""Turns the raw pictures of pictures.mjs into the icons, the sharing images and the posters.

    python3 dev/pictures.py [folder]    writes in the project, or in another folder to look at them first

It needs Pillow.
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


def small():
    tile = Image.open(RAW / 'favicon.png')
    tile.save(place('public/favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48)])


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
    picture.save(place(f'public/img/og-{lang}.jpg'), quality=88, subsampling='4:4:4', optimize=True, progressive=True)


def first(name, small, large):
    """The name in the first frame of the 3D. It is not trimmed, because where it goes depends on its edges."""
    raw = Image.open(RAW / f'{name}.png')

    def at(width):
        return raw.resize((width, round(raw.height * width / raw.width)), Image.LANCZOS)

    for width in (small, large):
        at(width).save(place(f'src/assets/img/{name}-{width}.avif'), quality=46, subsampling='4:4:4')
    at(min(large, 1400)).save(place(f'src/assets/img/{name}.webp'), quality=80, alpha_quality=90, method=6)


def goodbye():
    picture = Image.open(RAW / 'ea.png')
    left, top, right, bottom = picture.getbbox()
    air = 12
    picture = picture.crop((max(0, left - air), max(0, top - air), min(picture.width, right + air), min(picture.height, bottom + air)))
    picture.save(place('src/assets/img/ea.webp'), quality=82, alpha_quality=90, method=6)


def projects():
    for path in sorted((RAW / 'og').glob('*.png')):
        picture = Image.open(path).convert('RGB').resize((1200, 630), Image.LANCZOS)
        picture.save(place(f'public/img/og/{path.stem}.jpg'), quality=84, subsampling='4:4:4', optimize=True, progressive=True)


favicon()
if there('favicon.png'):
    small()
if there('icon.png'):
    icons()
for lang in ('es', 'en'):
    if there(f'og-{lang}.png'):
        share(lang)
if there('dani-wide.png'):
    first('dani-wide', 1000, 1860)
if there('dani-tall.png'):
    first('dani-tall', 700, 1140)
if there('ea.png'):
    goodbye()
if there('og'):
    projects()
