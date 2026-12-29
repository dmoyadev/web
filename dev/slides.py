"""The slides of the talks, from their PDFs to src/assets/slides, for the console.

    git clone https://github.com/dmoyadev/talks /somewhere
    python3 dev/slides.py /somewhere

The mascot (dev/mugs.mjs) takes the place of the photos, and the dates in the examples turn into the first of January of
1970. It prints what each slide says, as src/data/slides.ts keeps it. It needs Pillow and PyMuPDF.
"""
import json
import re
import sys
from pathlib import Path

import pymupdf
from PIL import Image, ImageDraw, ImageFont

TALKS = Path(sys.argv[1])
HERE = Path(__file__).resolve().parent
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else HERE.parent / 'src' / 'assets' / 'slides'
WIDTH = 1280
ZOOM = 2
MONO = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono'
MUGS = {name: Image.open(HERE / 'raw' / 'slides' / f'mug-{name}.png').convert('RGBA') for name in ('hello', 'what')}

FOLDERS = {
    'slidev': '2026-03-17-code-first-slides-domina-slidev',
    'typescript': '2025-11-17-pildoras-ts',
    'vue': '2025-03-04-vuenvenidos-a-vue',
}
DATE = re.compile(r'\d\d/\d\d/\d{4}')
TALK_DAY = '17/11/2025'
EPOCH = '01/01/1970'


def disc(size):
    mask = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
    return mask.resize((size, size), Image.LANCZOS)


def portrait(size):
    """The mascot in front of a clear sky."""
    s = size * 2
    picture = Image.new('RGB', (s, s))
    draw = ImageDraw.Draw(picture)
    for y in range(s):
        k = max(0, (y / s - .45) / .55)
        draw.line((0, y, s, y), fill=tuple(round(a + (b - a) * k) for a, b in zip((94, 186, 255), (255, 240, 94))))
    mug = MUGS['hello'].resize((round(s * 1.02),) * 2, Image.LANCZOS)
    picture.paste(mug, ((s - mug.width) // 2, s - mug.height + round(s * .03)), mug)
    return picture.resize((size, size), Image.LANCZOS)


def wipe(slide, box):
    """Paints a box with the colour that is next to it."""
    x0, y0, x1, y1 = box
    ImageDraw.Draw(slide).rectangle((x0 - 3, y0 - 3, x1 + 3, y1 + 3), fill=slide.getpixel((x0 - 12, y0)))


def redate(slide, page, scale):
    """Turns the date of the example into the epoch, with digits cut from the same line."""
    lines = [[c for span in line['spans'] for c in span['chars']] for block in page.get_text('rawdict')['blocks'] for line in block.get('lines', [])]
    line = next(line for line in lines if len(set(DATE.findall(''.join(c['c'] for c in line)))) == 2)
    text = ''.join(c['c'] for c in line)
    old = next(m for m in DATE.finditer(text) if m.group() != TALK_DAY)
    box = lambda c: [round(v * scale) for v in c['bbox']]
    digits = {c['c']: box(c) for m in DATE.finditer(text) for c in line[m.start():m.end()]}
    # The ones from the other date go first, because they are cut the same as they are pasted
    digits |= {c['c']: box(c) for c in line[text.index(TALK_DAY):text.index(TALK_DAY) + len(TALK_DAY)]}
    crops = [slide.crop(digits[c]) for c in EPOCH]
    for c, crop in zip(line[old.start():old.end()], crops):
        slide.paste(crop, tuple(box(c)[:2]))
    return old.group()


def render(name, n, page):
    """One slide, twice as big as it will be."""
    scale = WIDTH * ZOOM / page.rect.width
    pixels = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
    slide = Image.frombytes('RGB', (pixels.width, pixels.height), pixels.samples)
    at = lambda *box: [round(v * ZOOM) for v in box]
    date = None

    if name in ('slidev', 'typescript') and n == 2:
        x0, y0, x1, _ = at(74, 147, 491, 564)
        slide.paste(portrait(x1 - x0), (x0, y0))
    if name == 'vue' and 2 <= n <= 5:
        box = at(297, 151, 457, 311)
        wipe(slide, box)
        size = box[2] - box[0]
        slide.paste(portrait(size), tuple(box[:2]), disc(size))
    if name == 'vue' and 11 <= n <= 14:
        # Evan You keeps his initials
        box = at(48, 524, 185, 661)
        wipe(slide, box)
        size = box[2] - box[0]
        badge = Image.new('RGB', (size, size), '#2f3a2a')
        ImageDraw.Draw(badge).text((size / 2, size / 2), 'EY', font=ImageFont.truetype(f'{MONO}.ttf', round(size * .36)), fill='#a6ce39', anchor='mm')
        slide.paste(badge, tuple(box[:2]), disc(size))
    if name == 'vue' and n == 34:
        box = x0, y0, x1, y1 = at(455, 130, 825, 445)
        wipe(slide, box)
        mug = MUGS['what'].resize((y1 - y0,) * 2, Image.LANCZOS)
        slide.paste(mug, ((x0 + x1 - mug.width) // 2, y0), mug)
        for spot in ((x0 + 30, y0 + 230), (x1 - 150, y0 + 90)):
            ImageDraw.Draw(slide).text(spot, '???', font=ImageFont.truetype(f'{MONO}-Bold.ttf', 76), fill='#a6ce39')
    if name == 'typescript' and n == 12:
        date = redate(slide, page, scale)
    return slide, date


def words(page, date):
    lines = [line.strip() for line in page.get_text().split('\n')]
    text = re.sub(r'\s+', ' ', ' '.join(line for line in lines if line and not re.fullmatch(r'\d{1,2}', line)))
    return text.replace(date, EPOCH) if date else text


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    says = {}
    for name, folder in FOLDERS.items():
        says[name] = []
        for n, page in enumerate(pymupdf.open(TALKS / folder / 'slides.pdf'), 1):
            slide, date = render(name, n, page)
            slide = slide.resize((WIDTH, round(WIDTH * slide.height / slide.width)), Image.LANCZOS)
            slide.save(OUT / f'{name}-{n:02}.webp', 'WEBP', quality=80, method=6)
            says[name].append(words(page, date))
    print(json.dumps(says, ensure_ascii=False, indent='\t'))
