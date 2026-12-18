import numpy as np, cv2, sys
from PIL import Image, ImageDraw
sys.path.insert(0, __import__('os').path.dirname(__file__))
from mat import *

W, H = 760, 1420
cx = W / 2
rng = np.random.default_rng(7)
# --- silhouette: tea dress with flutter sleeves, wrap bodice, flared midi skirt
hem_y = 1360
hem = [(cx - 300 + t * 600, hem_y + 14 * np.sin(t * np.pi * 7.3 + 0.6) + 10 * np.sin(t * 19)) for t in np.linspace(0, 1, 40)]
outline = [(cx - 74, 44), (cx - 124, 46), (cx - 182, 64), (cx - 236, 148), (cx - 230, 202), (cx - 156, 200),
           (cx - 140, 300), (cx - 116, 462), (cx - 168, 640), (cx - 250, 960), (cx - 300, hem_y)]
right = [(cx + 300, hem_y), (cx + 250, 960), (cx + 168, 640), (cx + 116, 462), (cx + 140, 300), (cx + 156, 200),
         (cx + 230, 202), (cx + 236, 148), (cx + 182, 64), (cx + 124, 46), (cx + 74, 44)]
def open_curve(p, n=10):
    p = [p[0]] + list(p) + [p[-1]]  # clamp the ends so the curve does not overshoot
    pts = smooth_path(p, n)
    return pts[n: n + (len(p) - 3) * n + 1]
neck = [(cx + 52, 62), (cx + 20, 150), (cx, 226), (cx - 20, 150), (cx - 52, 62)]
poly = open_curve(outline) + hem + open_curve(right) + neck
mask = poly_mask(W, H, [poly])
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

# --- height (pixels): rounded body + radiating skirt folds + gathers + sleeves
h = dome(mask, 70) * 26
waist = 462
t = np.clip((yy - waist) / (hem_y - waist), 0, 1)
ang = np.arctan2(xx - cx, (yy - waist + 220))
fold = np.sin(ang * 44 + 1.3 * np.sin(ang * 9) + 0.4 * noise(H, W, 120, 5, 1)) 
fold = np.sign(fold) * np.abs(fold) ** 0.7
h += (yy > waist) * fold * (5 + 20 * t)
h += (yy > waist) * 3 * np.sin(ang * 130) * (1 - t) ** 2
h += 3.5 * np.sin(xx / 4.5) * np.exp(-((yy - waist - 14) / 26) ** 2)
for s in (-1, 1):
    sx = cx + s * 192
    dd = np.hypot((xx - sx) / 62, (yy - 150) / 78)
    h += 16 * np.clip(1 - dd, 0, 1) ** 0.6 + 4 * np.sin(np.arctan2(yy - 60, xx - sx) * 11) * np.clip(1 - dd, 0, 1)
diag = (xx - cx) * 0.8 + (yy - 250)
h += 5 * np.sin(diag / 11) * ((yy > 90) & (yy < waist)) * np.exp(-((xx - cx) / 110) ** 2)
for s in (-1, 1):
    h += 9 * np.exp(-((xx - cx - s * 62) / 46) ** 2 - ((yy - 330) / 60) ** 2)
h += 1.2 * noise(H, W, 30, 3)
h = cv2.GaussianBlur(h.astype(np.float32), (0, 0), 1.4) * mask

# --- albedo: dusty blue cotton with small cream and blush flowers, print follows the drape
base = np.array([0.33, 0.41, 0.54])
alb = np.ones((H, W, 3), np.float32) * base
pr = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(pr)
pts = []
while len(pts) < 1100:
    p = rng.uniform([0, 0], [W, H])
    if all((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 > 34 ** 2 for q in pts[-60:]): pts.append(p)
for (x, y) in pts:
    kind = rng.random(); r = rng.uniform(5.5, 8); rot = rng.uniform(0, np.pi)
    petal = (247, 236, 222, 255) if kind < 0.6 else (236, 176, 176, 255)
    for k in range(5):
        a = rot + k * 2 * np.pi / 5
        px, py = x + np.cos(a) * r * 0.8, y + np.sin(a) * r * 0.8
        d.ellipse([px - r * 0.55, py - r * 0.55, px + r * 0.55, py + r * 0.55], fill=petal)
    d.ellipse([x - 2.6, y - 2.6, x + 2.6, y + 2.6], fill=(214, 168, 82, 255))
    for k in range(2):
        a = rot + 1.3 + k * 2.4; lx, ly = x + np.cos(a) * r * 1.7, y + np.sin(a) * r * 1.7
        d.ellipse([lx - 5, ly - 2.4, lx + 5, ly + 2.4], fill=(118, 146, 104, 255))
pr = np.asarray(pr).astype(np.float32) / 255
# displace the print along the folds so it drapes with the fabric
gy, gx = np.gradient(h)
mapx = (xx + gx * 1.6).astype(np.float32); mapy = (yy + gy * 0.6).astype(np.float32)
pr = cv2.remap(pr, mapx, mapy, cv2.INTER_LINEAR)
alb = alb * (1 - pr[..., 3:4]) + pr[..., :3] * pr[..., 3:4]
weave = 0.035 * (np.sin(xx * 2.1) * np.sin(yy * 2.1)) + 0.03 * noise(H, W, 3, 9, 1)
alb = np.clip(alb * (1 + weave[..., None]), 0, 1)

# seams and stitching (drawn into albedo as darker thread)
seam = Image.new('L', (W, H), 0); sd = ImageDraw.Draw(seam)
sd.line([(cx - 122, waist), (cx + 122, waist)], fill=160, width=3)
stitch_line(sd, [(p[0], p[1] - 16) for p in hem], 200, dash=6, gap=5, width=2)
stitch_line(sd, [(cx - 118, waist + 9), (cx + 118, waist + 9)], 200, dash=6, gap=4, width=2)
seam = cv2.GaussianBlur(np.asarray(seam).astype(np.float32) / 255, (0, 0), 0.7)
alb = alb * (1 - 0.38 * seam[..., None])
h = h - 2.5 * seam

# small self-tie bow at the waist, left side
bow = Image.new('L', (W, H), 0); bd = ImageDraw.Draw(bow)
bx, by = cx - 80, waist + 4
bd.ellipse([bx - 34, by - 16, bx, by + 12], fill=255); bd.ellipse([bx, by - 14, bx + 30, by + 12], fill=255)
bd.polygon([(bx - 6, by + 4), (bx - 26, by + 120), (bx - 8, by + 118), (bx + 4, by + 6)], fill=255)
bd.polygon([(bx + 2, by + 4), (bx + 18, by + 96), (bx + 32, by + 92), (bx + 8, by + 2)], fill=255)
bow = cv2.GaussianBlur(np.asarray(bow).astype(np.float32) / 255, (0, 0), 1.2)
h = h + 9 * dome((bow > 0.5).astype(np.float32), 8)

rgba = shade(alb, h, mask, strength=0.55, spec=0.05, shininess=16, ambient=0.30, ao=0.55, sheen=0.05, ao_radius=7, ao_gain=0.25)
print(trim_save(rgba, 'out/dress-floral.png'))
