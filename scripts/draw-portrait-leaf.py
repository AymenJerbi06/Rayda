# Draws the first screen's leaf of Rayda's photo, and the branch it grows on (15 December 2026, night).
# Run: python3 scripts/draw-portrait-leaf.py > src/portrait-leaf.mjs
# Everything is drawn in one box, 100 wide and 118 tall, the shape of her photo's frame on every screen (flow.css), so
# the photo's mask, the line along its edge, the branch and the small leaves stay together at every size.
# A leaf grows from its base along a midrib that bends a little; its width swells from the base, is widest a little
# below the middle and narrows to a point. One side is a little fuller than the other. Her photo is the large leaf
# (its tip up and to the start side, its base below on the other side); the small leaves are the same leaf, smaller.
import math, json

W, H = 100, 118

def leaf_points(tilt, a, b, ratio, bend, asym, n=96):
    norm = (a / (a + b)) ** a * (b / (a + b)) ** b
    left, right, mid = [], [], []
    for i in range(n + 1):
        t = i / n
        x, y = bend * 4 * t * (1 - t), t
        dx, dy = bend * 4 * (1 - 2 * t), 1
        length = math.hypot(dx, dy); nx, ny = dy / length, -dx / length
        w = ratio / 2 * (t ** a * (1 - t) ** b) / norm
        mid.append((x, y))
        left.append((x - nx * w * (1 + asym), y - ny * w * (1 + asym)))
        right.append((x + nx * w * (1 - asym), y + ny * w * (1 - asym)))
    th = math.radians(tilt)
    def turn(p):  # tip upwards on screen, then turned by `tilt` (degrees, clockwise)
        x, y = p[0], -p[1]
        return (x * math.cos(th) - y * math.sin(th), x * math.sin(th) + y * math.cos(th))
    return [turn(p) for p in left], [turn(p) for p in right], [turn(p) for p in mid]

def curve(points, closed):
    # A smooth path through the points (Catmull-Rom as cubic Béziers), to one decimal.
    P = points; m = len(P)
    d = 'M%s %s' % (fmt(P[0][0]), fmt(P[0][1]))
    for i in range(m if closed else m - 1):
        p0 = P[(i - 1) % m] if (closed or i > 0) else P[i]
        p1, p2 = P[i], P[(i + 1) % m]
        p3 = P[(i + 2) % m] if (closed or i + 2 < m) else p2
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += 'C' + ' '.join(fmt(v) for v in (c1 + c2 + p2))
    return d + ('Z' if closed else '')

def fmt(v):
    s = ('%.1f' % v).rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s

# Her photo: the large leaf, fitted to the box.
L, R, M = leaf_points(tilt=-20, a=0.85, b=1.4, ratio=0.66, bend=0.12, asym=0.12)
outline = L + R[::-1][1:]
xs = [p[0] for p in outline]; ys = [p[1] for p in outline]
top, right_m, bottom, left_m = 1, 1, 3, 1
s = min((W - left_m - right_m) / (max(xs) - min(xs)), (H - top - bottom) / (max(ys) - min(ys)))
ox = left_m + ((W - left_m - right_m) - (max(xs) - min(xs)) * s) / 2 - min(xs) * s
oy = top + ((H - top - bottom) - (max(ys) - min(ys)) * s) / 2 - min(ys) * s
place = lambda p: (p[0] * s + ox, p[1] * s + oy)
photo = [place(p) for p in outline]
base = photo[0]
photo_path = curve(photo[:-1:4], True)
mirror = lambda pts: [(W - x, y) for x, y in pts]
photo_path_rtl = curve(mirror(photo)[:-1:4], True)

# The line along its edge, just outside it, from the base round to the base.
cx = sum(p[0] for p in photo) / len(photo); cy = sum(p[1] for p in photo) / len(photo)
edge = []
n = len(photo) - 1
for i in range(n):
    p0, p1, p2 = photo[i - 1], photo[i], photo[(i + 1) % n]
    tx, ty = p2[0] - p0[0], p2[1] - p0[1]; length = math.hypot(tx, ty) or 1
    nx, ny = ty / length, -tx / length
    if (p1[0] - cx) * nx + (p1[1] - cy) * ny < 0: nx, ny = -nx, -ny
    edge.append((p1[0] + nx * 2.2, p1[1] + ny * 2.2))
edge_path = curve(edge[::4] + [edge[0]], False)

# The branch: from her leaf's base down a little, then round and up along the end side, past her shoulder.
bx, by = base
branch = [(bx, by), (bx + 2.8, by + 5), (bx + 10.3, by + 8), (bx + 21.3, by + 5), (bx + 32.3, by - 3), (bx + 39.3, by - 16),
          (bx + 42.3, by - 31), (bx + 42.8, by - 45), (bx + 41.3, by - 59), (bx + 38.3, by - 69)]
branch_path = curve(branch, False)

# The small leaves: where each grows (its base), the way it points (degrees, 0 = up, 90 = towards the end side), its
# length, its green (1 darkest … 4 sage), whether it lies over her photo, and when it opens (the order the line
# reaches it).
small = [
    # along the branch, from her leaf's base outwards
    ((bx - 1, by + 2), 248, 13, 3, False),
    ((bx + 14, by + 8), 124, 19, 2, False),
    ((bx + 27, by + 2), 98, 24, 3, False),
    ((bx + 36.5, by - 10), 68, 24, 2, False),
    ((bx + 42.6, by - 38), -24, 16, 4, True),
    ((bx + 42.8, by - 47), 62, 21, 3, False),
    ((bx + 38.3, by - 69), 12, 19, 4, False),
    # behind her leaf: the plant's other leaves, peeking out
    ((34, 12), 28, 24, 1, False),
    ((26, 14), -42, 26, 2, False),
    ((19, 46), -84, 28, 1, False),
]
SL, SR, SM = leaf_points(tilt=0, a=1.0, b=1.12, ratio=0.4, bend=0.1, asym=0.12, n=48)
def small_leaf(at, angle, length):
    th = math.radians(angle)
    def put(p):
        x, y = p[0] * length, p[1] * length  # base at (0, 0), tip at (0, -length)
        return (at[0] + x * math.cos(th) - y * math.sin(th), at[1] + x * math.sin(th) + y * math.cos(th))
    left = [put(p) for p in SL]; right = [put(p) for p in SR]; mid = [put(p) for p in SM]
    half_a = curve(left[::4] + [left[-1]] + mid[::-4][1:], True)
    half_b = curve(right[::4] + [right[-1]] + mid[::-4][1:], True)
    return half_a, half_b

# The first seven grow on the branch and sway with it; the last three are the plant's other leaves, behind her photo.
ON_BRANCH = 7
leaves = []
for i, (at, angle, length, green, front) in enumerate(small):
    a_, b_ = small_leaf(at, angle, length)
    leaves.append({'a': a_, 'b': b_, 'x': fmt(at[0]), 'y': fmt(at[1]), 'green': green, 'front': front,
                   'branch': i < ON_BRANCH, 'fold': 1 if (angle % 360) > 180 else -1, 'i': i})

print('// Drawn by scripts/draw-portrait-leaf.py (run it again to change the drawing); see there for how.')
print('// Her photo as a leaf, the line along its edge, the branch it grows on and the small leaves, in a box 100 wide')
print('// and 118 tall (15 December 2026, night).')
print('export const leafBox = { width: %d, height: %d };' % (W, H))
print('export const photoLeaf = %s;' % json.dumps(photo_path))
print('export const photoLeafMirrored = %s;' % json.dumps(photo_path_rtl))
print('export const leafEdge = %s;' % json.dumps(edge_path))
print('export const leafBranch = %s;' % json.dumps(branch_path))
print('export const leafBase = %s;' % json.dumps([fmt(bx), fmt(by)]))
print('export const smallLeaves = %s;' % json.dumps(leaves, ensure_ascii=False))
