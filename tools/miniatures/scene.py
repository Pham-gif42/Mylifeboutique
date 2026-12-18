import numpy as np, cv2, sys
from PIL import Image, ImageDraw
sys.path.insert(0, __import__('os').path.dirname(__file__))
from mat import *

W, H = 1200, 1500
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
OAK = np.array([0.78, 0.66, 0.52])

def stretched(seed, along, across, horizontal):
    rng = np.random.default_rng(seed)
    if horizontal:
        small = rng.standard_normal((H // across + 2, W // along + 2)).astype(np.float32)
    else:
        small = rng.standard_normal((H // along + 2, W // across + 2)).astype(np.float32)
    return cv2.resize(small, (W, H), interpolation=cv2.INTER_CUBIC)

def wood(direction='h', seed=0, base=OAK, scale=1.0):
    hz = direction == 'h'
    across = yy if hz else xx
    warp = 2.2 * stretched(seed, 220, 40, hz) + 0.6 * stretched(seed + 1, 60, 12, hz)
    rings = np.sin(across * 0.55 + warp * 3.0)
    rings = np.sign(rings) * np.abs(rings) ** 3            # thin dark latewood lines
    streak = stretched(seed + 2, 300, 6, hz)                # long colour streaks
    pores = np.clip(stretched(seed + 3, 14, 1, hz), 0, None)
    t = 1 - 0.06 * np.clip(rings, 0, 1) + 0.035 * streak - 0.03 * pores
    return base * t[..., None] * scale

def box(x0, y0, x1, y1, r=0):
    return poly_mask(W, H, [[(x0, y0), (x1, y0), (x1, y1), (x0, y1)]]) if r == 0 else None

def bevel(m, depth=6, radius=6):
    return dome((m > 0.5).astype(np.float32), radius) * depth

# ----- back layer -------------------------------------------------------
alb = np.zeros((H, W, 3), np.float32); h = np.zeros((H, W), np.float32)
# wall: warm greige paint with panel mouldings
wall = np.array([0.91, 0.87, 0.82])
alb[:] = wall * (1 + 0.012 * noise(H, W, 3, 1, 2))[..., None]
for (x0, x1) in ((0, 70), (1130, 1200)):
    for y0 in (180, 760):
        pm = Image.new('L', (W, H), 0); ImageDraw.Draw(pm).rectangle([x0 + 10, y0, x1 - 10, y0 + 500], outline=255, width=6)
        pm = cv2.GaussianBlur(np.asarray(pm).astype(np.float32) / 255, (0, 0), 1.5); h += 4 * pm
# floor: oak boards
floor = (yy > 1380).astype(np.float32)
fb = wood('h', 5, np.array([0.70, 0.53, 0.37]))
boards = (np.mod(yy - 1380, 40) < 2) * floor
alb = alb * (1 - floor[..., None]) + fb * floor[..., None]
alb *= (1 - 0.3 * boards)[..., None]
# skirting board
sk = ((yy > 1340) & (yy < 1380)).astype(np.float32)
alb = alb * (1 - sk[..., None]) + np.array([0.94, 0.92, 0.88]) * sk[..., None]; h += 6 * sk

# wardrobe carcass (outer oak)
carcass = box(90, 140, 1110, 1390)
alb = alb * (1 - carcass[..., None]) + wood('v', 11) * carcass[..., None]
h += carcass * 4
# interior: linen-lined back with vertical boards
inner = box(140, 160, 1060, 1330)
linen = np.array([0.89, 0.85, 0.79]) * (1 + 0.035 * (np.sin(xx * 2.6) * np.sin(yy * 2.6)) + 0.02 * noise(H, W, 2, 13, 1))[..., None]
alb = alb * (1 - inner[..., None]) + linen * inner[..., None]
h = h * (1 - inner) - 18 * inner
vb = (np.mod(xx - 140, 153) < 2) * inner
alb *= (1 - 0.12 * vb)[..., None]
# interior side walls in perspective (slightly darker trapezoids)
for side in (-1, 1):
    x_out = 140 if side < 0 else 1060
    x_in = 172 if side < 0 else 1028
    sw = poly_mask(W, H, [[(x_out, 160), (x_in, 186), (x_in, 1306), (x_out, 1330)]])
    alb = alb * (1 - sw[..., None]) + wood('h', 17 + side, OAK * 0.86) * sw[..., None]
# ceiling of interior (top board seen from below)
ceil = poly_mask(W, H, [[(140, 160), (1060, 160), (1028, 186), (172, 186)]])
alb = alb * (1 - ceil[..., None]) + OAK * 0.62 * ceil[..., None]

def shelf(top, thick=24):
    global alb, h
    surf = poly_mask(W, H, [[(172, top - 14), (1028, top - 14), (1060, top), (140, top)]])
    front = box(140, top, 1060, top + thick)
    alb = alb * (1 - surf[..., None]) + wood('h', top, OAK * 1.04) * surf[..., None]
    alb = alb * (1 - front[..., None]) + wood('h', top + 1, OAK * 0.95) * front[..., None]
    h += bevel(front, 8, 5) + surf * 2
    # soft shadow under the shelf on the back panel
    sh = np.exp(-np.clip(yy - (top + thick), 0, None) / 26) * ((yy > top + thick) & (xx > 140) & (xx < 1060))
    alb *= (1 - 0.28 * sh)[..., None]

shelf(400)   # bag shelf above the rail
shelf(1210)  # shoe shelf
# wardrobe floor (bottom inside) as a shelf surface at 1330
surf = poly_mask(W, H, [[(172, 1306), (1028, 1306), (1060, 1330), (140, 1330)]])
alb = alb * (1 - surf[..., None]) + wood('h', 99, OAK * 1.0) * surf[..., None]

# brass rail with end brackets
rail_y = 460
rail = box(150, rail_y - 7, 1050, rail_y + 7)
radial = np.clip(1 - ((yy - rail_y) / 7) ** 2, 0, 1)
brass = np.array([0.80, 0.63, 0.34])
alb = alb * (1 - rail[..., None]) + brass * rail[..., None]
h += rail * 7 * np.sqrt(radial)
for bx in (150, 1050):
    br = poly_mask(W, H, [[(bx - 16, rail_y - 18), (bx + 16, rail_y - 18), (bx + 16, rail_y + 18), (bx - 16, rail_y + 18)]])
    alb = alb * (1 - br[..., None]) + brass * 0.9 * br[..., None]; h += bevel(br, 5, 4)
# rail cast shadow on the back panel
rs = np.exp(-((yy - rail_y - 26) / 8) ** 2) * ((xx > 150) & (xx < 1050))
alb *= (1 - 0.18 * rs)[..., None]

# ambient occlusion in the inner corners
corner = np.zeros((H, W), np.float32)
corner += np.exp(-np.clip(xx - 172, 0, None) / 60) * inner + np.exp(-np.clip(1028 - xx, 0, None) / 60) * inner
corner += np.exp(-np.clip(yy - 186, 0, None) / 50) * inner
alb *= (1 - 0.22 * np.clip(corner, 0, 1))[..., None]
# window light falling from the upper left across everything
light = 0.9 + 0.16 * np.clip(1 - np.hypot((xx - 0) / 1500, (yy - 0) / 1300), 0, 1)
alb *= light[..., None]

m = np.ones((H, W), np.float32)
back = shade(alb, h, m, strength=0.5, spec=0.0, ambient=0.62, ao=0.0)
# brass sheen on rail
Image.fromarray(back).convert('RGB').save('out/wardrobe-back.jpg', quality=92)

# ----- front layer: stiles, cornice, plinth -----------------------------
alb = np.zeros((H, W, 3), np.float32); h = np.zeros((H, W), np.float32); fm = np.zeros((H, W), np.float32)
def part(mask, a, depth=8, radius=8):
    global alb, h, fm
    alb = alb * (1 - mask[..., None]) + a * mask[..., None]
    h += bevel(mask, depth, radius); fm = np.maximum(fm, mask)
part(box(90, 140, 140, 1390), wood('v', 31), 10, 10)
part(box(1060, 140, 1110, 1390), wood('v', 32), 10, 10)
part(box(140, 140, 1060, 160), wood('h', 33, OAK * 0.95), 6, 5)
part(box(140, 1330, 1060, 1350), wood('h', 34, OAK * 0.95), 6, 5)
# cornice: stepped crown moulding
part(box(70, 96, 1130, 140), wood('h', 35, OAK * 1.02), 10, 8)
part(box(80, 70, 1120, 100), wood('h', 36, OAK * 1.06), 8, 6)
# plinth with feet
part(box(80, 1350, 1120, 1392), wood('h', 37, OAK * 0.92), 10, 8)
for fx in (90, 1070):
    part(box(fx, 1390, fx + 40, 1412), OAK * 0.7, 6, 4)
# pilaster fluting on the stiles
for x0 in (100, 128, 1070, 1098):
    fl = box(x0, 190, x0 + 4, 1300) if False else poly_mask(W, H, [[(x0, 190), (x0 + 4, 190), (x0 + 4, 1300), (x0, 1300)]])
    h -= 3 * fl
front = shade(alb, h, fm, strength=0.6, spec=0.03, shininess=12, ambient=0.6, ao=0.2)
# darken the inner edge of the stiles where they meet the opening (depth cue)
Image.fromarray(front).save('out/wardrobe-front.png')
print('scene ok')
