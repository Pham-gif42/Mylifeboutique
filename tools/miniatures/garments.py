import numpy as np, cv2, sys
from PIL import Image, ImageDraw
sys.path.insert(0, __import__('os').path.dirname(__file__))
from mat import *

def body(W, H, left, cx, neck):
    poly = list(left) + mirror(left, cx) + neck
    m = poly_mask(W, H, [poly])
    return cv2.GaussianBlur(m, (0, 0), 1.2)

def drape(mask, H, W, cx, top, bottom, n=18, amp=7, seed=1):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    t = np.clip((yy - top) / (bottom - top), 0, 1)
    ang = np.arctan2(xx - cx, yy - top + 900)
    f = np.sin(ang * n * 9 + 1.2 * noise(H, W, 160, seed, 1))
    return f * amp * (0.3 + 0.7 * t), yy, xx

# ---------- striped cotton shirt (white with blue stripes, collar, buttons, rolled cuffs)
def shirt():
    W, H, cx = 700, 800, 350
    left = [(cx - 60, 40), (cx - 150, 58), (cx - 205, 110), (cx - 248, 330), (cx - 262, 452), (cx - 236, 458), (cx - 206, 456), (cx - 180, 290),
            (cx - 176, 560), (cx - 180, 676), (cx - 168, 696), (cx - 140, 704), (cx - 108, 698), (cx - 78, 688), (cx - 40, 690), (cx, 694)]
    m = body(W, H, left, cx, [(cx, 846)] if False else [(cx + 60, 40), (cx, 96), (cx - 60, 40)])
    h = dome(m, 60) * 22
    f, yy, xx = drape(m, H, W, cx, 150, 700, n=3, amp=5, seed=2)
    h += f
    for s in (-1, 1):  # sleeve tubes and elbow creases
        sx = cx + s * 222
        along = np.abs(xx - sx - s * (yy - 110) * -0.13)
        h += 10 * np.exp(-(along / 34) ** 2) * ((yy > 110) & (yy < 455))
        h += 4 * np.sin(yy / 9) * np.exp(-(along / 30) ** 2) * np.exp(-((yy - 330) / 50) ** 2)
    h += 0.35 * noise(H, W, 26, 4)
    h = cv2.GaussianBlur(h.astype(np.float32), (0, 0), 1.3) * m
    # stripes follow the drape a little
    gy, gx = np.gradient(h)
    u = xx + cv2.GaussianBlur(gx, (0, 0), 10) * 1.2
    stripe = (np.mod(u, 22) < 5).astype(np.float32)
    stripe = cv2.GaussianBlur(stripe, (0, 0), 0.7)
    alb = np.ones((H, W, 3), np.float32) * np.array([0.95, 0.95, 0.93])
    alb = alb * (1 - stripe[..., None]) + np.array([0.36, 0.50, 0.72]) * stripe[..., None]
    alb *= 1 + 0.015 * noise(H, W, 2, 5, 1)[..., None]
    # collar, placket, buttons, cuffs, pocket
    det = Image.new('L', (W, H), 0); d = ImageDraw.Draw(det)
    d.polygon([(cx - 62, 38), (cx - 4, 98), (cx - 30, 150), (cx - 104, 70)], fill=255)
    d.polygon([(cx + 62, 38), (cx + 4, 98), (cx + 30, 150), (cx + 104, 70)], fill=255)
    det = np.asarray(det).astype(np.float32) / 255
    h += 10 * dome((det > 0.5).astype(np.float32), 10) * det
    alb = alb * (1 - det[..., None] * 0.04)
    sd = Image.new('L', (W, H), 0); s2 = ImageDraw.Draw(sd)
    s2.line([(cx - 14, 100), (cx - 14, 690)], fill=170, width=2); s2.line([(cx + 14, 100), (cx + 14, 690)], fill=170, width=2)
    for side in (-1, 1):
        s2.line([(cx + side * 204, 424), (cx + side * 258, 424)], fill=150, width=3)
    s2.rectangle([cx + 60, 230, cx + 140, 320], outline=150, width=2)
    sd = np.asarray(sd).astype(np.float32) / 255
    alb *= 1 - 0.35 * sd[..., None]; h -= 1.5 * sd
    for by in range(150, 660, 95):  # pearl buttons
        bm = np.exp(-(((xx - cx) ** 2 + (yy - by) ** 2) / 36))
        alb = alb * (1 - bm[..., None]) + np.array([0.97, 0.95, 0.92]) * bm[..., None]
        h += 5 * bm
    rgba = shade(alb, h, m, strength=0.6, spec=0.05, shininess=20, ambient=0.34, ao=0.5, sheen=0.05, ao_radius=6, ao_gain=0.3)
    return trim_save(rgba, 'out/shirt-striped.png')

# ---------- cream cable-knit cardigan
def cardigan():
    W, H, cx = 720, 960, 360
    left = [(cx - 66, 36), (cx - 160, 56), (cx - 218, 120), (cx - 250, 380), (cx - 262, 592), (cx - 236, 600), (cx - 206, 596), (cx - 186, 280),
            (cx - 192, 700), (cx - 196, 880), (cx - 120, 900), (cx, 900)]
    m = body(W, H, left, cx, [(cx + 66, 36), (cx, 330), (cx - 66, 36)])
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    h = dome(m, 70) * 26
    # knit: vertical ribs of V stitches + cable columns
    col = np.mod(xx, 12) / 12; row = np.mod(yy + np.abs(np.mod(xx, 12) - 6) * 0.9, 10) / 10
    knit = 2.2 * np.sin(col * np.pi) * (0.6 + 0.4 * np.sin(row * np.pi))
    for c in (-110, -60, 60, 110):
        cc = cx + c
        tw = np.sin((yy / 26) * np.pi) * 9
        knit += 6 * np.exp(-((xx - cc - tw) / 7) ** 2) + 6 * np.exp(-((xx - cc + tw) / 7) ** 2)
    rib = ((yy > 840) | (np.abs(xx - cx) < 40)) * (2.5 * np.sin(xx / 2.2))
    h += knit + rib + 0.4 * noise(H, W, 20, 7)
    for s in (-1, 1):
        sx = cx + s * 228
        along = np.abs(xx - sx - s * (yy - 120) * -0.09)
        h += 12 * np.exp(-(along / 36) ** 2) * ((yy > 120) & (yy < 600))
        h += (yy > 540) * (yy < 600) * 2.5 * np.sin(yy / 2.2) * np.exp(-(along / 40) ** 2)
    h = cv2.GaussianBlur(h.astype(np.float32), (0, 0), 0.9) * m
    alb = np.ones((H, W, 3), np.float32) * np.array([0.93, 0.89, 0.81])
    alb *= 1 + 0.02 * noise(H, W, 3, 8, 1)[..., None]
    for by in range(380, 860, 110):
        for s in (-1,):
            bx = cx - 18
            bm = np.clip(1 - np.hypot(xx - bx, yy - by) / 10, 0, 1)
            alb = alb * (1 - bm[..., None]) + np.array([0.55, 0.42, 0.32]) * bm[..., None]
            h += 7 * bm ** 0.5
    rgba = shade(alb, h, m, strength=0.5, ambient=0.33, ao=0.65, ao_radius=4, ao_gain=0.35, sheen=0.06)
    return trim_save(rgba, 'out/cardigan-knit.png')

# ---------- camel wool coat, long, lapels, belt
def coat():
    W, H, cx = 760, 1260, 380
    left = [(cx - 74, 40), (cx - 172, 62), (cx - 236, 130), (cx - 268, 420), (cx - 284, 676), (cx - 252, 684), (cx - 216, 680), (cx - 196, 300),
            (cx - 214, 800), (cx - 238, 1190), (cx - 120, 1210), (cx + 30, 1200)]
    rightside = [(cx - 30, 1200), (cx + 120, 1210), (cx + 238, 1190), (cx + 214, 800), (cx + 196, 300), (cx + 216, 680), (cx + 252, 684),
                 (cx + 284, 676), (cx + 268, 420), (cx + 236, 130), (cx + 172, 62), (cx + 74, 40)]
    m = cv2.GaussianBlur(poly_mask(W, H, [list(left) + list(rightside) + [(cx + 60, 60), (cx, 120), (cx - 60, 60)]]), (0, 0), 1.2)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    h = dome(m, 70) * 28
    f, _, _ = drape(m, H, W, cx, 560, 1200, n=3, amp=9, seed=3)
    h += f
    for s in (-1, 1):
        sx = cx + s * 244
        along = np.abs(xx - sx - s * (yy - 130) * -0.1)
        h += 12 * np.exp(-(along / 40) ** 2) * ((yy > 130) & (yy < 690))
    lap = Image.new('L', (W, H), 0); d = ImageDraw.Draw(lap)
    d.polygon([(cx - 74, 40), (cx - 4, 420), (cx - 70, 360), (cx - 150, 150), (cx - 110, 120)], fill=255)
    d.polygon([(cx + 74, 40), (cx + 30, 420), (cx + 96, 340), (cx + 150, 150), (cx + 110, 120)], fill=255)
    lap = np.asarray(lap).astype(np.float32) / 255
    h += 9 * dome((lap > 0.5).astype(np.float32), 14) * lap
    belt = ((yy > 590) & (yy < 640)).astype(np.float32) * m
    h += 6 * belt
    h += 0.4 * noise(H, W, 30, 9)
    h = cv2.GaussianBlur(h.astype(np.float32), (0, 0), 1.2) * m
    alb = np.ones((H, W, 3), np.float32) * np.array([0.72, 0.55, 0.38])
    alb *= 1 + (0.035 * noise(H, W, 2, 11, 1) + 0.01 * noise(H, W, 8, 12, 2))[..., None]  # wool felt
    sd = Image.new('L', (W, H), 0); s2 = ImageDraw.Draw(sd)
    stitch_line(s2, [(cx + 20, 430), (cx + 20, 1196)], 190, 5, 4, 2)
    stitch_line(s2, [(cx - 200, 1170), (cx + 200, 1170)], 190, 5, 4, 2)
    s2.line([(cx - 200, 590), (cx + 200, 590)], fill=120, width=2); s2.line([(cx - 200, 640), (cx + 200, 640)], fill=120, width=2)
    sd = np.asarray(sd).astype(np.float32) / 255
    alb *= 1 - 0.3 * sd[..., None]; h -= 1.5 * sd
    for by in (470, 760, 900):
        bm = np.clip(1 - np.hypot(xx - (cx + 60), yy - by) / 13, 0, 1)
        alb = alb * (1 - bm[..., None]) + np.array([0.28, 0.2, 0.14]) * bm[..., None]; h += 7 * bm ** 0.5
    rgba = shade(alb, h, m, strength=0.55, ambient=0.33, ao=0.55, ao_radius=7, ao_gain=0.25, spec=0.03, shininess=10, sheen=0.05)
    return trim_save(rgba, 'out/coat-camel.png')

for fn in (shirt, cardigan, coat):
    print(fn.__name__, fn())
