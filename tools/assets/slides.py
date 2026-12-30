"""Slides of the talks, from their PDFs to src/assets/slides.

    git clone https://github.com/dmoyadev/talks /somewhere
    python3 tools/assets/slides.py /somewhere

Swaps the photos for the mascot (mugs.mjs) and the dates in the examples for 01/01/1970, and prints
the text of each slide for src/data/slides.ts. Needs Pillow and PyMuPDF.
"""
import json
import re
import sys
from pathlib import Path

import pymupdf
from PIL import Image, ImageDraw, ImageFont

TALKS = Path(sys.argv[1])
HERE = Path(__file__).resolve().parent
OUT = (
	Path(sys.argv[2])
	if len(sys.argv) > 2
	else HERE.parent.parent / 'src' / 'assets' / 'slides'
)
WIDTH = 1280
ZOOM = 2
MONO = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono'
MUGS = {
	name: Image.open(HERE / 'raw' / 'slides' / f'mug-{name}.png').convert('RGBA')
	for name in ('hello', 'what')
}
SKY = (94, 186, 255)
SUN = (255, 240, 94)

FOLDERS = {
	'slidev': '2026-03-17-code-first-slides-domina-slidev',
	'typescript': '2025-11-17-pildoras-ts',
	'vue': '2025-03-04-vuenvenidos-a-vue',
}
DATE = re.compile(r'\d\d/\d\d/\d{4}')
TALK_DAY = '17/11/2025'
EPOCH = '01/01/1970'


def disc(size):
	side = size * 4
	mask = Image.new('L', (side, side), 0)
	ImageDraw.Draw(mask).ellipse((0, 0, side - 1, side - 1), fill=255)
	return mask.resize((size, size), Image.LANCZOS)


def portrait(size):
	"""The mascot in front of a clear sky."""
	side = size * 2
	picture = Image.new('RGB', (side, side))
	draw = ImageDraw.Draw(picture)
	for y in range(side):
		amount = max(0, (y / side - .45) / .55)
		color = tuple(round(sky + (sun - sky) * amount) for sky, sun in zip(SKY, SUN))
		draw.line((0, y, side, y), fill=color)
	mug = MUGS['hello'].resize((round(side * 1.02),) * 2, Image.LANCZOS)
	picture.paste(mug, ((side - mug.width) // 2, side - mug.height + round(side * .03)), mug)
	return picture.resize((size, size), Image.LANCZOS)


def wipe(slide, box):
	"""Paints a box with the colour next to it."""
	x0, y0, x1, y1 = box
	color = slide.getpixel((x0 - 12, y0))
	ImageDraw.Draw(slide).rectangle((x0 - 3, y0 - 3, x1 + 3, y1 + 3), fill=color)


def text_of(line):
	return ''.join(char['c'] for char in line)


def redate(slide, page, scale):
	"""Changes the date to the epoch, with digits cut from the same line."""
	lines = [
		[char for span in line['spans'] for char in span['chars']]
		for block in page.get_text('rawdict')['blocks']
		for line in block.get('lines', [])
	]
	line = next(line for line in lines if len(set(DATE.findall(text_of(line)))) == 2)
	text = text_of(line)
	dates = list(DATE.finditer(text))
	old = next(match for match in dates if match.group() != TALK_DAY)

	def box(char):
		return [round(value * scale) for value in char['bbox']]

	digits = {
		char['c']: box(char)
		for match in dates
		for char in line[match.start():match.end()]
	}
	# Digits from the other date go first, they're cut the same way they're pasted
	talk_day = text.index(TALK_DAY)
	digits |= {char['c']: box(char) for char in line[talk_day:talk_day + len(TALK_DAY)]}
	crops = [slide.crop(digits[digit]) for digit in EPOCH]
	for char, crop in zip(line[old.start():old.end()], crops):
		slide.paste(crop, tuple(box(char)[:2]))
	return old.group()


def render(name, number, page):
	"""One slide, twice as big as it will be."""
	scale = WIDTH * ZOOM / page.rect.width
	pixels = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), alpha=False)
	slide = Image.frombytes('RGB', (pixels.width, pixels.height), pixels.samples)
	date = None

	def at(*box):
		return [round(value * ZOOM) for value in box]

	if name in ('slidev', 'typescript') and number == 2:
		x0, y0, x1, _ = at(74, 147, 491, 564)
		slide.paste(portrait(x1 - x0), (x0, y0))
	if name == 'vue' and 2 <= number <= 5:
		box = at(297, 151, 457, 311)
		wipe(slide, box)
		size = box[2] - box[0]
		slide.paste(portrait(size), tuple(box[:2]), disc(size))
	if name == 'vue' and 11 <= number <= 14:
		# Evan You keeps his initials
		box = at(48, 524, 185, 661)
		wipe(slide, box)
		size = box[2] - box[0]
		badge = Image.new('RGB', (size, size), '#2f3a2a')
		ImageDraw.Draw(badge).text(
			(size / 2, size / 2),
			'EY',
			font=ImageFont.truetype(f'{MONO}.ttf', round(size * .36)),
			fill='#a6ce39',
			anchor='mm',
		)
		slide.paste(badge, tuple(box[:2]), disc(size))
	if name == 'vue' and number == 34:
		box = x0, y0, x1, y1 = at(455, 130, 825, 445)
		wipe(slide, box)
		mug = MUGS['what'].resize((y1 - y0,) * 2, Image.LANCZOS)
		slide.paste(mug, ((x0 + x1 - mug.width) // 2, y0), mug)
		font = ImageFont.truetype(f'{MONO}-Bold.ttf', 76)
		for spot in ((x0 + 30, y0 + 230), (x1 - 150, y0 + 90)):
			ImageDraw.Draw(slide).text(spot, '???', font=font, fill='#a6ce39')
	if name == 'typescript' and number == 12:
		date = redate(slide, page, scale)
	return slide, date


def words(page, date):
	lines = [line.strip() for line in page.get_text().split('\n')]
	kept = [line for line in lines if line and not re.fullmatch(r'\d{1,2}', line)]
	text = re.sub(r'\s+', ' ', ' '.join(kept))
	return text.replace(date, EPOCH) if date else text


if __name__ == '__main__':
	OUT.mkdir(parents=True, exist_ok=True)
	says = {}
	for name, folder in FOLDERS.items():
		says[name] = []
		for number, page in enumerate(pymupdf.open(TALKS / folder / 'slides.pdf'), 1):
			slide, date = render(name, number, page)
			height = round(WIDTH * slide.height / slide.width)
			slide = slide.resize((WIDTH, height), Image.LANCZOS)
			slide.save(OUT / f'{name}-{number:02}.webp', 'WEBP', quality=80, method=6)
			says[name].append(words(page, date))
	print(json.dumps(says, ensure_ascii=False, indent='\t'))
