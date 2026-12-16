# Her photo for the leaf of the homepage's first screen: a closer crop, so that she is what one sees (Rayda, 16
# December 2026: « keep the shape and let only my picture show, without the car »; Aymen: « put the focus on her, crop
# it »). Nothing is retouched: it is a plain crop of her own photo, as she sent it, and it ends before the car parked
# outside, so no car is in the file at all.
#
#   git show 340d72d:assets/brand/rayda.jpg > own.jpg     (her own photo; assets/brand/rayda.jpg has carried the car
#                                                           she asked for since 14 December and stays as it is)
#   python3 scripts/crop-portrait-for-leaf.py own.jpg assets/brand/rayda-feuille.jpg
#
# The window, in her 1080 x 1080 photo: x 64 to 686, y 64 to 928 (622 x 864). flow.css shows it at 6.8 photo pixels
# per unit of the leaf's 100 x 118 box, from y 98 down: the 34 pixels above and the 28 below are room for the photo's
# slow drift while the page scrolls (src/home.js). The car starts at x 692; the leaf never shows past x 675.
import sys
from PIL import Image
LEFT, TOP, RIGHT, BOTTOM = 64, 64, 686, 928
own = Image.open(sys.argv[1]).convert('RGB')
assert own.size == (1080, 1080), 'the window is measured on her 1080 x 1080 photo'
own.crop((LEFT, TOP, RIGHT, BOTTOM)).save(sys.argv[2], quality=93, subsampling='4:2:0', progressive=True, optimize=True)
print(sys.argv[2], RIGHT - LEFT, 'x', BOTTOM - TOP)
