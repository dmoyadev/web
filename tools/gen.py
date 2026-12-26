"""Generate the M-with-tufts mark, favicon and the zoom pixel layer."""
import math, sys
M = ("M20 0V10L40 17Q74 28 74 74V586Q74 606 69.5 618.0Q65 630 46 638L20 650V660H213L398 176L572 660H769V650L753 644"
     "Q734 637 727.0 624.5Q720 612 720 592V69Q720 49 725.0 38.0Q730 27 749 19L769 10V0H520V10L541 19Q560 27 565.0 38.0"
     "Q570 49 570 69V294L572 580L363 0H313L95 573L98 324V72Q98 50 104.5 36.5Q111 23 130 17L152 10V0Z")
# Tufts in font units, y up (baseline 0, cap height 660)
TUFTS = "M122 648C128 742 121 832 104 908C138 834 160 744 170 648ZM669 648C663 742 670 832 687 908C653 834 631 744 621 648Z"

def mark(fill="currentColor", tuft_w=30):
    return (f'<g transform="translate(0 880) scale(1 -1)">'
            f'<path fill="{fill}" d="{M}"/>'
            f'<path fill="{fill}" d="{TUFTS}"/></g>')

out = sys.argv[1]
# Header mark (inherits colour)
open(f"{out}/mark.svg.txt", "w").write(
    f'<svg class="mark" viewBox="0 0 791 900" aria-hidden="true" focusable="false">{mark()}</svg>')
# Favicon: ink M on lynx orange
fav = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">'
       f'<rect width="1000" height="1000" rx="220" fill="#ec9c5d"/>'
       f'<g transform="translate(104 40) scale(1)">{mark("#191919", 40)}</g></svg>')
open(f"{out}/favicon.svg", "w").write(fav)

# Pixel layer for the zoom: art px window [X0, X1) x [Y0, Y1), pill 240x48 r24 at (0,0)
X0, X1, Y0, Y1 = -40, 40, -16, 16
W, H, R = 240, 48, 24
BG, INK, SEL, WHITE = (0xFB, 0xF4, 0xE6), (0x19, 0x19, 0x19), (0x0A, 0x2B, 0xE0), (0xFF, 0xFF, 0xFF)
def sd(x, y):  # signed distance to the pill (stadium)
    cx = min(max(x, R), W - R)
    return math.hypot(x - cx, y - R) - R
def colour(x, y):
    # handle square centred on (-5,-5): border 1px
    if -8 <= x < -2 and -8 <= y < -2:
        return WHITE if (-7 <= x < -3 and -7 <= y < -3) else SEL
    d = sd(x, y)
    if 3 <= d <= 5:
        return SEL
    if d <= 0:
        return INK
    return BG
N = 8
rows = []
for py in range(Y0, Y1):
    row = []
    for px in range(X0, X1):
        acc = [0, 0, 0]
        for sy in range(N):
            for sx in range(N):
                c = colour(px + (sx + .5) / N, py + (sy + .5) / N)
                for i in range(3): acc[i] += c[i]
        row.append('#%02x%02x%02x' % tuple(round(a / N / N) for a in acc))
    rows.append(row)
rects = []
bg = '#%02x%02x%02x' % BG
for j, row in enumerate(rows):
    i = 0
    while i < len(row):
        k = i
        while k + 1 < len(row) and row[k + 1] == row[i]: k += 1
        if row[i] != bg:
            rects.append(f'<rect x="{i+X0}" y="{j+Y0}" width="{k-i+1}" height="1" fill="{row[i]}"/>')
        i = k + 1
grid = ''.join(f'M{X0} {y}H{X1}' for y in range(Y0, Y1 + 1)) + ''.join(f'M{x} {Y0}V{Y1}' for x in range(X0, X1 + 1))
svg = (f'<svg class="pixels" viewBox="{X0} {Y0} {X1-X0} {Y1-Y0}" aria-hidden="true" focusable="false">'
       f'<rect x="{X0}" y="{Y0}" width="{X1-X0}" height="{Y1-Y0}" fill="{bg}"/>{"".join(rects)}'
       f'<path d="{grid}" fill="none" stroke="#191919" stroke-opacity=".14" stroke-width=".05"/></svg>')
open(f"{out}/pixels.svg.txt", "w").write(svg)
print(len(rects), 'rects', len(svg), 'bytes')
