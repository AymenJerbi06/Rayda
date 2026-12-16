#!/usr/bin/env python3
"""Draws the site's arrow as a one-glyph font: assets/brand/issolatej-arrow.woff2.

Why a font: the pages write their arrow as the character U+2197 (north east arrow). No typeface of the site has it, so
each device picked its own: iPhones and iPads drew it as a blue emoji square, which matched nothing (Aymen, 16 December
2026). This font holds that one character, drawn exactly as the arrow of the buttons (standout.css, --arrow-mark:
the path M7 17 17 7 M9 7 h8 v8, stroke 2.3, round ends), so every arrow of the site is the same drawing on every device,
in the colour and at the size of the text around it.

guidance.css names it "Issolatej Arrow", second in each font stack, for that one character only (unicode-range).

    python3 scripts/draw-arrow-font.py          # writes the font, prints the @font-face block for guidance.css

Needs fontTools, shapely and brotli (pip install fonttools shapely brotli).
"""
import base64
import io
import pathlib

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from shapely.geometry import LineString
from shapely.ops import unary_union

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "brand" / "issolatej-arrow.woff2"

UPM = 1000
STROKE = 2.3          # as --arrow-mark
SCALE = 48            # font units for one unit of the 24-unit drawing: the stroke is 110 units, the arrow 590
SIDE = 70             # room on each side
MIDDLE = 350          # the arrow's middle, half-way up a capital letter (700)

# The two strokes of --arrow-mark, in its 24-unit box (y grows downwards there).
shaft = LineString([(7, 17), (17, 7)])
head = LineString([(9, 7), (17, 7), (17, 15)])
shape = unary_union([line.buffer(STROKE / 2, cap_style="round", join_style="round", quad_segs=10) for line in (shaft, head)])
assert shape.geom_type == "Polygon" and not shape.interiors, "the arrow is one outline without holes"

min_x, min_y, max_x, max_y = shape.bounds
size = (max_x - min_x) * SCALE
bottom = MIDDLE - size / 2


def to_font(x, y):
    return (round(SIDE + (x - min_x) * SCALE), round(bottom + (max_y - y) * SCALE))


points = [to_font(x, y) for x, y in list(shape.exterior.coords)[:-1]]
# Drop repeats left by rounding, and wind the outline clockwise (TrueType's outside direction).
outline = [p for i, p in enumerate(points) if p != points[i - 1]]
area = sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(outline, outline[1:] + outline[:1]))
if area > 0:
    outline.reverse()

pen = TTGlyphPen(None)
pen.moveTo(outline[0])
for point in outline[1:]:
    pen.lineTo(point)
pen.closePath()
arrow = pen.glyph()
advance = round(size + 2 * SIDE)

font = FontBuilder(UPM, isTTF=True)
font.setupGlyphOrder([".notdef", "arrow"])
font.setupCharacterMap({0x2197: "arrow"})
font.setupGlyf({".notdef": TTGlyphPen(None).glyph(), "arrow": arrow})
font.setupHorizontalMetrics({".notdef": (advance, 0), "arrow": (advance, SIDE)})
# Shorter than the site's typefaces, so a line that holds an arrow is never made taller by it.
font.setupHorizontalHeader(ascent=800, descent=-200)
font.setupNameTable({"familyName": "Issolatej Arrow", "styleName": "Regular"})
font.setupOS2(sTypoAscender=800, sTypoDescender=-200, sTypoLineGap=0, usWinAscent=800, usWinDescent=200, sxHeight=500, sCapHeight=700, fsType=0)
font.setupPost()

built = font.font
built.flavor = "woff2"
buffer = io.BytesIO()
built.save(buffer)
data = buffer.getvalue()
OUT.write_bytes(data)

block = (
    '@font-face{font-family:"Issolatej Arrow";'
    'src:url("data:font/woff2;base64,' + base64.b64encode(data).decode() + '") format("woff2"),'
    'url("/assets/brand/issolatej-arrow.woff2") format("woff2");'
    "font-weight:100 900;font-style:normal;font-display:block;unicode-range:U+2197}"
)
print(block)
