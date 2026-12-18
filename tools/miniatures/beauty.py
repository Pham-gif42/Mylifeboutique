"""Beauty room: a vanity corner seen close up (80 x 100 cm), dollhouse frame in front.
Writes out/beauty-back.jpg and out/beauty-front.png. Run from a folder that has out/."""
import numpy as np, cv2, sys
from PIL import Image, ImageDraw
sys.path.insert(0, __import__('os').path.dirname(__file__))
from mat import *

W, H = 1200, 1500
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

def box(x0, y0, x1, y1):
    return poly_mask(W, H, [[(x0, y0), (x1, y0), (x1, y1), (x0, y1)]])

def put(alb, m, colour):
    c = colour if np.ndim(colour) == 3 else np.array(colour, np.float32)
    return alb * (1 - m[..., None]) + c * m[..., None]

def marble(seed=3):
    """Carrara-like: ridged noise makes thin meandering grey veins, a few stronger ones."""
    base = np.array([0.95, 0.945, 0.93])
    n1 = noise(H, W, 260, seed, 4) + 0.35 * noise(H, W, 60, seed + 1, 3)
    n2 = noise(H, W, 140, seed + 5, 4)
    veins = np.exp(-np.abs(n1) * 60) * 0.55 + np.exp(-np.abs(n2) * 110) * 0.25
    cloud = cv2.GaussianBlur(noise(H, W, 80, seed + 2, 3), (0, 0), 6)
    t = 1 - 0.16 * veins - 0.025 * np.clip(cloud, 0, None) + 0.008 * noise(H, W, 3, seed + 3, 1)
    return base * t[..., None] * np.array([1, 1, 1.008])

alb = np.zeros((H, W, 3), np.float32); h = np.zeros((H, W), np.float32)

# --- wall: blush limewash with soft mottling
wall = np.array([0.89, 0.82, 0.79])
mott = 0.025 * noise(H, W, 140, 41, 3) + 0.01 * noise(H, W, 5, 42, 2) - 0.05 * (yy / H)
alb[:] = wall * (1 + mott)[..., None]
# thin picture rail moulding
pr = box(0, 118, W, 130); alb = put(alb, pr, wall * 1.04); h += 5 * dome((pr > 0.5).astype(np.float32), 4)

# --- arched mirror with a thin brass frame
cx, top, bot, rx = 600, 170, 900, 190
def arch(r_extra):
    m = Image.new('L', (W * 4, H * 4), 0); d = ImageDraw.Draw(m)
    x0, x1 = (cx - rx - r_extra) * 4, (cx + rx + r_extra) * 4
    d.ellipse([x0, (top - r_extra) * 4, x1, (top + 2 * rx + r_extra) * 4], fill=255)
    d.rectangle([x0, (top + rx) * 4, x1, (bot + r_extra) * 4], fill=255)
    return np.asarray(m.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
outer, glass = arch(16), arch(0)
frame = np.clip(outer - glass, 0, 1)
# mirror shadow on the wall (lower right)
sh = cv2.GaussianBlur(np.roll(np.roll(outer, 14, 0), 10, 1), (0, 0), 14)
alb *= (1 - 0.25 * sh * (1 - outer))[..., None]
BRASS = np.array([0.68, 0.59, 0.43])
metal = np.zeros((H, W), np.float32)  # where to add a metal highlight
alb = put(alb, frame, BRASS)
metal = np.maximum(metal, frame)
h += 9 * dome((frame > 0.5).astype(np.float32), 7) * frame
# the glass: a soft, slightly cool reflection of the room behind the viewer
g = np.clip((yy - top) / (bot - top), 0, 1)
refl = np.array([0.70, 0.68, 0.66]) * (1.04 - 0.22 * g)[..., None]
# blurred room behind the viewer: a doorway, a darker wall, a lamp glow
room = cv2.GaussianBlur(box(640, 380, 760, 900) * -0.16 + box(420, 600, 560, 900) * -0.06, (0, 0), 22)
refl += room[..., None] * np.array([1.0, 0.95, 0.9])
win = cv2.GaussianBlur(box(450, 250, 560, 520), (0, 0), 20)
refl += 0.16 * win[..., None] * np.array([1.0, 0.98, 0.95])
band = np.exp(-(((xx - cx) + (yy - 520) * 0.6 - 30) / 70) ** 2) * 0.05
refl += band[..., None]
# a little edge darkening where the silver meets the frame
inner_edge = cv2.GaussianBlur(glass, (0, 0), 10)
refl *= (0.9 + 0.1 * inner_edge)[..., None]
alb = put(alb, glass, np.clip(refl, 0, 1.2))

# --- glass shelves with brass brackets, left and right
def glass_shelf(x0, x1, y):
    global alb, h
    surf = poly_mask(W, H, [[(x0 + 10, y - 22), (x1 - 10, y - 22), (x1, y), (x0, y)]])
    edge = box(x0, y, x1, y + 12)
    # wall shadow under the shelf, slightly offset right (light from the upper left)
    s = cv2.GaussianBlur(box(x0 + 14, y + 8, x1 + 14, y + 90), (0, 0), 10) * np.exp(-np.clip(yy - (y + 12), 0, None) / 24)
    alb *= (1 - 0.22 * s)[..., None]
    # caustic glow: light passing through the glass
    c = np.exp(-((yy - (y + 40)) / 8) ** 2) * ((xx > x0 + 24) & (xx < x1 + 8))
    alb += (0.035 * c)[..., None] * np.array([0.92, 1.0, 0.96])
    alb = alb * (1 - 0.3 * surf[..., None]) + np.array([0.94, 0.97, 0.95]) * 0.3 * surf[..., None]
    alb = put(alb, edge, np.array([0.55, 0.70, 0.64]))
    hl = box(x0 + 2, y + 1, x1 - 2, y + 3); alb = put(alb, hl * 0.8, np.array([0.97, 1.0, 0.98]))
    for bx in (x0 + 34, x1 - 34):
        br = poly_mask(W, H, [[(bx - 6, y + 12), (bx + 6, y + 12), (bx + 6, y + 40), (bx - 6, y + 28)]])
        metal[:] = np.maximum(metal, br); alb = put(alb, br, BRASS * 0.95); h += 4 * dome((br > 0.5).astype(np.float32), 3) * br
for y in (560, 860):
    glass_shelf(88, 350, y)
    glass_shelf(850, 1112, y)

# --- vanity: marble top, painted cabinet with two drawers
TOP_BACK, TOP_FRONT, SLAB = 1150, 1192, 30
topm = poly_mask(W, H, [[(70, TOP_BACK), (1130, TOP_BACK), (1160, TOP_FRONT), (40, TOP_FRONT)]])
# shadow of the vanity on the wall
ws = np.exp(-np.clip(TOP_BACK - yy, 0, None) / 18) * (yy < TOP_BACK)
alb *= (1 - 0.22 * ws)[..., None]
mar = marble()
alb = put(alb, topm, mar * 0.99)
slab = box(40, TOP_FRONT, 1160, TOP_FRONT + SLAB)
alb = put(alb, slab, mar * 0.9)
h += 6 * dome((slab > 0.5).astype(np.float32), 6) * slab
cab = box(56, TOP_FRONT + SLAB, 1144, H)
SAGE = np.array([0.70, 0.74, 0.67])
paint = SAGE * (1 + 0.01 * noise(H, W, 5, 61, 2))[..., None]
alb = put(alb, cab, paint)
# shadow under the marble overhang
ov = np.exp(-np.clip(yy - (TOP_FRONT + SLAB), 0, None) / 14) * cab
alb *= (1 - 0.3 * ov)[..., None]
for (x0, x1) in ((96, 584), (616, 1104)):
    d = box(x0, TOP_FRONT + SLAB + 34, x1, H - 30)
    inner = box(x0 + 22, TOP_FRONT + SLAB + 56, x1 - 22, H - 52)
    h += 5 * dome((d > 0.5).astype(np.float32), 5) * d - 3 * dome((inner > 0.5).astype(np.float32), 3) * inner
    kx = (x0 + x1) / 2; ky = TOP_FRONT + SLAB + 120
    knob = poly_mask(W, H, [[(kx + 15 * np.cos(t), ky + 15 * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 40)]])
    metal[:] = np.maximum(metal, knob); alb = put(alb, knob, BRASS); h += 8 * dome((knob > 0.5).astype(np.float32), 8)
    ks = cv2.GaussianBlur(np.roll(np.roll(knob, 10, 0), 6, 1), (0, 0), 5) * (1 - knob)
    alb *= (1 - 0.35 * ks)[..., None]

top_ao = np.exp(-np.clip(yy - 72, 0, None) / 70)
alb *= (1 - 0.16 * top_ao)[..., None]
# --- window light from the upper left, and a darker floor-side corner
light = 0.92 + 0.14 * np.clip(1 - np.hypot(xx / 1400, yy / 1500), 0, 1)
alb *= light[..., None]
corner = np.exp(-xx / 90) + np.exp(-(W - xx) / 90)
alb *= (1 - 0.12 * np.clip(corner, 0, 1) * (yy < TOP_BACK))[..., None]

back = shade(np.clip(alb, 0, 1), h, np.ones((H, W), np.float32), strength=0.9, spec=0.03 + 0.55 * metal, shininess=24, ambient=0.62, ao=0.0)
Image.fromarray(back).convert('RGB').save('out/beauty-back.jpg', quality=92)

# --- front layer: the dollhouse frame (cream painted wood) that overlaps the edges
CREAM = np.array([0.90, 0.89, 0.87])
alb = np.zeros((H, W, 3), np.float32); h = np.zeros((H, W), np.float32); fm = np.zeros((H, W), np.float32)
def part(m, colour, depth=8, radius=8):
    global alb, h, fm
    alb = put(alb, m, colour); h += depth * dome((m > 0.5).astype(np.float32), radius); fm = np.maximum(fm, m)
grain = (1 + 0.012 * noise(H, W, 4, 71, 2))[..., None]
part(box(0, 0, 44, H), CREAM * grain, 10, 10)
part(box(W - 44, 0, W, H), CREAM * grain, 10, 10)
part(box(0, 0, W, 54), CREAM * grain, 10, 9)
part(box(0, 54, W, 72), CREAM * 0.97 * grain, 6, 5)
for x0 in (12, 26, W - 32, W - 18):
    h -= 3 * box(x0, 90, x0 + 4, H - 40)
front = shade(np.clip(alb, 0, 1), h, fm, strength=0.6, spec=0.02, shininess=12, ambient=0.62, ao=0.2)
Image.fromarray(front).save('out/beauty-front.png')
print('beauty scene ok')
