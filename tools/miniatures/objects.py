import numpy as np, cv2, sys
from PIL import Image, ImageDraw
sys.path.insert(0, __import__('os').path.dirname(__file__))
from mat import *

def rr_mask(W, H, box, r, ss=4):
    img = Image.new('L', (W * ss, H * ss), 0); d = ImageDraw.Draw(img)
    x0, y0, x1, y1 = box; d.rounded_rectangle([x0 * ss, y0 * ss, x1 * ss, y1 * ss], r * ss, fill=255)
    return np.asarray(img.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255

def ring(W, H, cx, cy, rx, ry, th):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    d = np.hypot((xx - cx) / rx, (yy - cy) / ry)
    return np.clip(1 - np.abs(d - 1) * min(rx, ry) / th, 0, 1)

GOLD = np.array([0.83, 0.66, 0.36])

# ---------- tan leather top-handle satchel
def satchel():
    W, H = 760, 700
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    body = poly_mask(W, H, [[(120, 300), (640, 300), (690, 640), (70, 640)]]); body = cv2.GaussianBlur(body, (0, 0), 6); body = (body > 0.5).astype(np.float32)
    body = cv2.GaussianBlur(body, (0, 0), 1)
    handle = ring(W, H, 380, 300, 170, 190, 16) * (yy < 300)
    m = np.clip(body + handle, 0, 1)
    h = dome((body > 0.5).astype(np.float32), 60) * 30 + handle * 14
    flap = poly_mask(W, H, [[(118, 300), (642, 300), (610, 470), (500, 520), (260, 520), (150, 470)]])
    flap = cv2.GaussianBlur(flap, (0, 0), 1.2)
    h += flap * 6
    edge = np.clip(flap - cv2.erode(flap, np.ones((5, 5))), 0, 1)
    grain = 0.9 * noise(H, W, 2.5, 21, 2)
    h += grain
    h = cv2.GaussianBlur(h.astype(np.float32), (0, 0), 0.8) * m
    alb = np.ones((H, W, 3), np.float32) * np.array([0.66, 0.42, 0.24])
    alb *= 1 + (0.05 * noise(H, W, 40, 22, 2))[..., None]
    alb = alb * (1 - 0.35 * edge[..., None])  # darker painted edge
    sd = Image.new('L', (W, H), 0); s2 = ImageDraw.Draw(sd)
    stitch_line(s2, [(132, 312), (628, 312), (600, 462), (496, 508), (264, 508), (160, 462), (132, 312)], 255, 7, 5, 3)
    stitch_line(s2, [(92, 626), (668, 626)], 255, 7, 5, 3)
    sd = cv2.GaussianBlur(np.asarray(sd).astype(np.float32) / 255, (0, 0), 0.6)
    alb = alb * (1 - sd[..., None]) + np.array([0.93, 0.85, 0.7]) * sd[..., None]
    h += 1.5 * sd
    # gold turn-lock
    lock = rr_mask(W, H, (350, 470, 410, 530), 10)
    alb = alb * (1 - lock[..., None]) + GOLD * lock[..., None]
    h += 6 * dome((lock > 0.5).astype(np.float32), 6)
    # handle rings
    for x in (232, 528):
        r = ring(W, H, x, 300, 16, 16, 4)
        alb = alb * (1 - r[..., None]) + GOLD * r[..., None]; m = np.clip(m + r, 0, 1); h += 4 * r
    spec_mask = 0.12 + 0.6 * (lock > 0.3)
    rgba = shade(alb, h, m, strength=0.6, spec=0.18, shininess=28, ambient=0.34, ao=0.5, ao_radius=6, ao_gain=0.3)
    # extra metal glint
    return trim_save(rgba, 'out/bag-tan-satchel.png')

# ---------- black quilted shoulder bag with gold chain
def quilted():
    W, H = 760, 760
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    body = rr_mask(W, H, (130, 380, 630, 700), 34)
    m = body.copy()
    h = dome((body > 0.5).astype(np.float32), 40) * 28
    u = (xx + yy) / 52; v = (xx - yy) / 52
    q = np.minimum(np.abs(np.mod(u, 1) - 0.5), np.abs(np.mod(v, 1) - 0.5))
    h += 10 * np.clip(q * 4, 0, 1) ** 0.6
    flap = rr_mask(W, H, (130, 380, 630, 560), 30); fedge = np.clip(flap - cv2.erode(flap, np.ones((5, 5))), 0, 1)
    h -= 4 * fedge * 0 + 0
    h += 0.6 * noise(H, W, 3, 31)
    alb = np.ones((H, W, 3), np.float32) * np.array([0.09, 0.085, 0.09])
    seams = np.clip(1 - q * 18, 0, 1)
    alb = alb * (1 - 0.4 * seams[..., None])
    # chain strap: oval links along an arc
    links = np.zeros((H, W), np.float32)
    for k in range(0, 31):
        t = k / 30
        cx_ = 170 + t * 420
        cy_ = 396 - 4 * 270 * t * (1 - t)
        r = ring(W, H, cx_, cy_, 11, 7 if k % 2 else 11, 3)
        links = np.maximum(links, r)
    alb = alb * (1 - links[..., None]) + GOLD * links[..., None]
    m = np.clip(m + links, 0, 1); h += 5 * links
    logo = rr_mask(W, H, (355, 520, 405, 560), 8)
    alb = alb * (1 - logo[..., None]) + GOLD * logo[..., None]; h += 5 * logo
    h = cv2.GaussianBlur(h.astype(np.float32), (0, 0), 0.9) * m
    rgba = shade(alb, h, m, strength=0.6, spec=0.35, shininess=40, ambient=0.5, ao=0.4, ao_radius=5, ao_gain=0.3, sheen=0.05)
    return trim_save(rgba, 'out/bag-black-quilted.png')

def layer(out, rgba):
    a = rgba[..., 3:4] / 255.0
    res = (rgba[..., :3] * a + out[..., :3] * (1 - a)).astype(np.uint8)
    return np.dstack([res, np.maximum(out[..., 3], rgba[..., 3])])

def rounded(m, r=6):
    b = cv2.GaussianBlur(m, (0, 0), r)
    return cv2.GaussianBlur((b > 0.5).astype(np.float32), (0, 0), 1)

def place(pts, ox, oy, s):
    return [(ox + x * s, oy + y * s) for x, y in pts]

# ---------- nude patent pumps (pair, side view, toe left)
def pumps():
    W, H = 820, 420
    outline = [(24, 300), (40, 278), (90, 258), (200, 236), (330, 214), (480, 190), (600, 150), (652, 112), (672, 118), (680, 160),
               (668, 222), (646, 250), (660, 352), (648, 356), (622, 256), (520, 278), (430, 300), (300, 326), (200, 334), (90, 326), (40, 314)]
    opening = [(330, 214), (480, 196), (600, 158), (652, 120), (662, 126), (606, 170), (486, 206), (340, 222)]
    out = np.zeros((H, W, 4), np.uint8)
    for ox, oy, s, tone in ((90, 18, 0.94, 0.84), (20, 52, 1.0, 1.0)):
        m = rounded(poly_mask(W, H, [place(outline, ox, oy, s)]), 5)
        op = cv2.GaussianBlur(poly_mask(W, H, [place(opening, ox, oy, s)]), (0, 0), 1)
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        h = dome((m > 0.5).astype(np.float32), 34) * 26
        h -= 10 * op
        alb = np.ones((H, W, 3), np.float32) * np.array([0.87, 0.70, 0.60]) * tone
        alb = alb * (1 - op[..., None]) + np.array([0.80, 0.62, 0.50]) * 0.7 * tone * op[..., None]
        sole = np.clip(m - cv2.erode(m, np.ones((7, 7))), 0, 1) * (yy > oy + 240 * s) * (xx < ox + 630 * s)
        alb = alb * (1 - sole[..., None]) + np.array([0.35, 0.24, 0.2]) * sole[..., None]
        h = cv2.GaussianBlur(h.astype(np.float32), (0, 0), 1.5) * m
        rgba = shade(alb, h, m, strength=0.8, spec=1.2, shininess=70, ambient=0.48, ao=0.25)
        out = layer(out, rgba)
    return trim_save(out, 'out/shoes-nude-pumps.png')

# ---------- white leather sneakers (pair, side view, toe left)
def sneakers():
    W, H = 860, 380
    upper = [(32, 256), (40, 228), (92, 196), (190, 170), (300, 138), (420, 112), (520, 96), (560, 104), (620, 92), (690, 90), (726, 120), (740, 180), (742, 256)]
    sole = [(18, 252), (748, 252), (752, 282), (736, 300), (40, 300), (16, 282)]
    toecap = [(32, 256), (40, 228), (92, 196), (160, 180), (176, 220), (170, 256)]
    out = np.zeros((H, W, 4), np.uint8)
    for ox, oy, s, tone in ((96, 14, 0.94, 0.86), (20, 56, 1.0, 1.0)):
        um = rounded(poly_mask(W, H, [place(upper, ox, oy, s)]), 9)
        sm = rounded(poly_mask(W, H, [place(sole, ox, oy, s)]), 4)
        tc = cv2.GaussianBlur(poly_mask(W, H, [place(toecap, ox, oy, s)]), (0, 0), 1)
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        h = dome((um > 0.5).astype(np.float32), 40) * 24 + sm * 8 + tc * 3
        alb = np.ones((H, W, 3), np.float32) * np.array([0.95, 0.95, 0.93]) * tone
        sd = Image.new('L', (W, H), 0); s2 = ImageDraw.Draw(sd)
        for i in range(7):  # laces across the eyelet panel
            x0, y0 = ox + (250 + i * 40) * s, oy + (150 - i * 8) * s
            s2.line([(x0, y0 + 14 * s), (x0 + 28 * s, y0 - 4 * s)], fill=255, width=max(3, int(6 * s)))
        stitch_line(s2, place([(176, 220), (176, 250)], ox, oy, s), 120, 5, 4, 2)
        stitch_line(s2, place([(60, 240), (730, 240)], ox, oy, s), 120, 5, 4, 2)
        stitch_line(s2, place([(240, 160), (520, 104)], ox, oy, s), 110, 5, 4, 2)
        sd = np.asarray(sd).astype(np.float32) / 255
        lace = (sd > 0.9).astype(np.float32); st = np.clip(sd - lace, 0, 1)
        h += 4 * lace
        alb *= 1 - 0.4 * st[..., None]
        tab = cv2.GaussianBlur(poly_mask(W, H, [place([(640, 92), (690, 90), (726, 120), (738, 190), (676, 186)], ox, oy, s)]), (0, 0), 1)
        alb = alb * (1 - tab[..., None]) + np.array([0.74, 0.55, 0.38]) * tone * tab[..., None]
        alb = alb * (1 - sm[..., None]) + np.array([0.97, 0.95, 0.89]) * tone * sm[..., None]
        grip = sm * (np.mod(xx, 9) < 2) * (yy > oy + 284 * s)
        alb *= 1 - 0.15 * grip[..., None]
        alb *= 1 + 0.025 * noise(H, W, 2, 41, 1)[..., None]
        msk = np.clip(um + sm, 0, 1)
        h = cv2.GaussianBlur(h.astype(np.float32), (0, 0), 1) * msk
        rgba = shade(alb, h, msk, strength=0.6, spec=0.12, shininess=20, ambient=0.44, ao=0.45, ao_radius=5, ao_gain=0.3)
        out = layer(out, rgba)
    return trim_save(out, 'out/shoes-white-sneakers.png')

# ---------- wooden hanger with brass hook
def hanger():
    W, H = 760, 230
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    arm = poly_mask(W, H, [smooth_path([(20, 200), (380, 108), (740, 200), (740, 218), (380, 134), (20, 218)], 1)])
    arm = poly_mask(W, H, [[(16, 188), (200, 142), (380, 100), (560, 142), (744, 188), (744, 222), (560, 180), (380, 140), (200, 180), (16, 222)]])
    arm = cv2.GaussianBlur(arm, (0, 0), 2.5); arm = cv2.GaussianBlur((arm > 0.5).astype(np.float32), (0, 0), 1)
    hook = ring(W, H, 380, 50, 30, 34, 5) * ((yy < 60) | (xx > 380))
    hook = np.maximum(hook, np.clip(1 - np.abs(xx - 380) / 5, 0, 1) * (yy > 80) * (yy < 116))
    m = np.clip(arm + hook, 0, 1)
    h = dome((arm > 0.5).astype(np.float32), 16) * 14 + hook * 5
    grain = np.sin((xx * 0.04 + 0.8 * noise(H, W, 30, 51, 2)) * 18)
    alb = np.ones((H, W, 3), np.float32) * np.array([0.62, 0.42, 0.26])
    alb *= (1 + 0.07 * grain)[..., None]
    alb = alb * (1 - hook[..., None]) + GOLD * hook[..., None]
    rgba = shade(alb, h, m, strength=0.8, spec=0.35, shininess=40, ambient=0.4, ao=0.2)
    return trim_save(rgba, 'out/hanger-wood.png', pad=2)

for fn in (satchel, quilted, pumps, sneakers, hanger):
    print(fn.__name__, fn())
