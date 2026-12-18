"""Beauty-room demo pieces at 50 px per cm: perfumes, serum, lipstick, cream jar, nail polish.
Glass is drawn with real transparency so the wall and mirror show through. Writes into out/."""
import numpy as np, cv2, sys
from PIL import Image, ImageDraw
sys.path.insert(0, __import__('os').path.dirname(__file__))
from mat import *

CM = 50
GOLD = np.array([0.80, 0.66, 0.42])
ROSE_GOLD = np.array([0.82, 0.60, 0.52])

def rr(W, H, x0, y0, x1, y1, r, ss=4):
    img = Image.new('L', (W * ss, H * ss), 0)
    ImageDraw.Draw(img).rounded_rectangle([x0 * ss, y0 * ss, x1 * ss, y1 * ss], max(0, r) * ss, fill=255)
    return np.asarray(img.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255

def ellipse(W, H, x0, y0, x1, y1, ss=4):
    img = Image.new('L', (W * ss, H * ss), 0)
    ImageDraw.Draw(img).ellipse([x0 * ss, y0 * ss, x1 * ss, y1 * ss], fill=255)
    return np.asarray(img.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255

def across(mask):
    """-1..1 across each row of the shape (a cylinder coordinate)."""
    H, W = mask.shape; u = np.zeros_like(mask)
    xs = np.arange(W, dtype=np.float32)
    for y in range(H):
        row = np.where(mask[y] > 0.5)[0]
        if len(row) < 2: continue
        a, b = row[0], row[-1]
        u[y] = np.clip((xs - (a + b) / 2) / max(1, (b - a) / 2), -1, 1)
    return u

def over(dst, src):
    """Straight-alpha 'over' for float RGBA arrays."""
    sa = src[..., 3:4]; da = dst[..., 3:4]
    oa = sa + da * (1 - sa)
    rgb = (src[..., :3] * sa + dst[..., :3] * da * (1 - sa)) / np.maximum(oa, 1e-6)
    return np.concatenate([rgb, oa], axis=2)

def as_float(rgba8):
    return rgba8.astype(np.float32) / 255

def metal(mask, colour, spec=0.9, ridges=0, bands=()):
    """A cylinder of polished metal (vertical axis)."""
    u = across(mask)
    h = np.sqrt(np.clip(1 - u ** 2, 0, 1)) * 40 * (mask > 0.02)
    if ridges:
        h += 1.6 * np.cos(u * np.pi * ridges) * (mask > 0.5)
    for y0, y1 in bands:
        h[y0:y1] -= 3
    # environment: bright sky above, dark floor below gives metal its contrast
    env = 0.55 + 0.6 * np.exp(-((u + 0.45) / 0.18) ** 2) - 0.25 * np.exp(-((u - 0.55) / 0.25) ** 2)
    alb = colour * np.clip(env, 0.25, 1.3)[..., None]
    return as_float(shade(np.clip(alb, 0, 1), h, mask, strength=1.0, spec=spec, shininess=50, ambient=0.5, ao=0.0))

def gloss(mask, colour, spec=0.7, round_top=True):
    """Glossy plastic or rubber, round like a cylinder."""
    u = across(mask)
    h = np.sqrt(np.clip(1 - u ** 2, 0, 1)) * 30 * (mask > 0.02)
    if round_top:
        h = np.maximum(h * 0.6, dome((mask > 0.5).astype(np.float32), 18) * 30)
    alb = colour * (0.85 + 0.25 * np.exp(-((u + 0.4) / 0.3) ** 2))[..., None]
    return as_float(shade(np.clip(alb, 0, 1), h, mask, strength=1.0, spec=spec, shininess=60, ambient=0.45, ao=0.0))

def glass(body, liquid_top=None, tint=(0.9, 0.55, 0.2), liquid_alpha=0.8, glass_tint=(0.86, 0.92, 0.9), base_px=0, frosted=0.0):
    """Clear glass with an optional coloured liquid up to row liquid_top. Returns float RGBA."""
    H, W = body.shape
    u = across(body)
    dist = cv2.distanceTransform((body > 0.5).astype(np.uint8), cv2.DIST_L2, 5)
    edge = np.exp(-dist / 7)
    yy = np.mgrid[0:H, 0:W][0].astype(np.float32)
    gt = np.array(glass_tint, np.float32)
    rgb = np.ones((H, W, 3), np.float32) * gt * (0.95 - 0.25 * edge)[..., None]
    a = 0.08 + 0.55 * edge + 0.12 * u ** 4 + frosted
    if liquid_top is not None:
        liq = (yy >= liquid_top).astype(np.float32) * (dist > 5)
        liq = cv2.GaussianBlur(liq, (0, 0), 1.2)
        tc = np.array(tint, np.float32)
        lcol = tc * (0.55 + 0.5 * (1 - u ** 2))[..., None] * (1 - 0.15 * ((yy - liquid_top) / max(1, H - liquid_top)))[..., None]
        rgb = rgb * (1 - liq[..., None]) + lcol * liq[..., None]
        a = a * (1 - liq) + liquid_alpha * liq
        # meniscus: a thin bright line on the liquid surface
        men = np.exp(-((yy - liquid_top) / 2.2) ** 2) * (dist > 6)
        rgb = rgb * (1 - 0.7 * men[..., None]) + np.array([1, 0.97, 0.9]) * 0.7 * men[..., None]
        a = np.maximum(a, 0.6 * men)
    if base_px:
        ys = np.where(body.max(1) > 0.5)[0]; bottom = ys.max()
        base = cv2.GaussianBlur(((yy > bottom - base_px) & (body > 0.5)).astype(np.float32), (0, 0), 1.5)
        rgb = rgb * (1 - 0.6 * base[..., None]) + gt * 1.02 * 0.6 * base[..., None]
        a = np.maximum(a, 0.45 * base)
        line = np.exp(-((yy - (bottom - base_px)) / 1.5) ** 2) * (body > 0.5)
        rgb += 0.25 * line[..., None]
    # reflections of the window: one wide soft streak, one thin sharp one
    ys = np.where(body.max(1) > 0.5)[0]; t0, t1 = ys.min(), ys.max()
    fade = np.clip((yy - t0) / 25, 0, 1) * np.clip((t1 - yy) / 25, 0, 1)
    s1 = np.exp(-((u + 0.55) / 0.09) ** 2) * fade * 0.85
    s2 = np.exp(-((u - 0.72) / 0.035) ** 2) * fade * 0.55
    hl = np.clip(s1 + s2, 0, 1)
    rgb = rgb * (1 - hl[..., None]) + np.array([1, 1, 0.98]) * hl[..., None]
    a = np.clip(np.maximum(a, hl), 0, 1) * body
    return np.dstack([np.clip(rgb, 0, 1), a])

def save(rgba, name):
    out = (np.clip(rgba, 0, 1) * 255).astype(np.uint8)
    return name, trim_save(out, f'out/{name}.png', pad=6)

def canvas(wcm, hcm):
    W, H = int(wcm * CM) + 40, int(hcm * CM) + 40
    return W, H, np.zeros((H, W, 4), np.float32)

# ---------- 1. amber square perfume with a gold cap (11 x 6.2 cm)
def perfume_amber():
    W, H, img = canvas(6.4, 11.2)
    x0, x1 = 20, 20 + 6.2 * CM; cx = (x0 + x1) / 2
    btop, bbot = 20 + 3.0 * CM, 20 + 11.0 * CM
    body = rr(W, H, x0, btop, x1, bbot, 26)
    img = over(img, glass(body, liquid_top=btop + 1.6 * CM, tint=(0.95, 0.55, 0.15), liquid_alpha=0.58, base_px=int(0.9 * CM)))
    # paper label, no text: two hairlines suggest printing
    lab = rr(W, H, cx - 1.4 * CM, btop + 3.6 * CM, cx + 1.4 * CM, btop + 5.4 * CM, 3)
    la = gloss(lab, np.array([0.95, 0.92, 0.86]), spec=0.05, round_top=False)
    la[..., 3] *= 0.95
    lines = Image.new('L', (W, H), 0); d = ImageDraw.Draw(lines)
    d.rectangle([cx - 1.0 * CM, btop + 4.1 * CM, cx + 1.0 * CM, btop + 4.1 * CM + 3], fill=255)
    d.rectangle([cx - 0.6 * CM, btop + 4.6 * CM, cx + 0.6 * CM, btop + 4.6 * CM + 2], fill=255)
    d.rectangle([cx - 1.3 * CM, btop + 3.7 * CM, cx + 1.3 * CM, btop + 5.3 * CM], outline=255, width=2)
    lm = np.asarray(lines).astype(np.float32) / 255 * lab
    la[..., :3] = la[..., :3] * (1 - lm[..., None]) + np.array([0.55, 0.45, 0.3]) * lm[..., None]
    img = over(img, la)
    neck = rr(W, H, cx - 0.7 * CM, btop - 0.5 * CM, cx + 0.7 * CM, btop + 0.1 * CM, 2)
    img = over(img, metal(neck, GOLD))
    cap = rr(W, H, cx - 1.8 * CM, 20, cx + 1.8 * CM, btop - 0.45 * CM, 8)
    img = over(img, metal(cap, GOLD, ridges=0, bands=((int(20 + 0.5 * CM), int(20 + 0.5 * CM) + 3),)))
    return save(img, 'perfume-amber')

# ---------- 2. round rose perfume with a ribbed rose-gold cap (10 x 8 cm)
def perfume_rose():
    W, H, img = canvas(8.2, 10.2)
    cx = W / 2
    btop, bbot = 20 + 3.0 * CM, 20 + 10.0 * CM
    body = ellipse(W, H, cx - 4.0 * CM, btop, cx + 4.0 * CM, bbot)
    g = glass(body, liquid_top=btop + 2.4 * CM, tint=(0.96, 0.62, 0.68), liquid_alpha=0.66, base_px=0)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    ecy = (btop + bbot) / 2
    ex, ey = (xx - cx) / (4.0 * CM), (yy - ecy) / (3.5 * CM)
    r = np.clip(np.hypot(ex, ey), 0, 1)
    g[..., :3] *= (1 - 0.28 * r ** 4)[..., None]          # a round body darkens towards its rim
    g[..., :3] *= (1 - 0.12 * np.clip(ey, 0, 1))[..., None]  # and underneath
    spot = np.exp(-(((ex + 0.42) / 0.12) ** 2 + ((ey + 0.5) / 0.08) ** 2)) * body
    g[..., :3] = g[..., :3] * (1 - spot[..., None]) + spot[..., None]
    g[..., 3] = np.maximum(g[..., 3], spot * 0.95)
    img = over(img, g)
    neck = rr(W, H, cx - 0.6 * CM, btop - 0.4 * CM, cx + 0.6 * CM, btop + 0.4 * CM, 2)
    img = over(img, metal(neck, ROSE_GOLD))
    cap = rr(W, H, cx - 1.3 * CM, 20, cx + 1.3 * CM, btop - 0.3 * CM, 10)
    img = over(img, metal(cap, ROSE_GOLD, ridges=11))
    return save(img, 'perfume-rose')

# ---------- 3. amber dropper serum (10.5 x 3.6 cm)
def serum():
    W, H, img = canvas(3.8, 10.7)
    cx = W / 2
    btop, bbot = 20 + 4.0 * CM, 20 + 10.5 * CM
    body = rr(W, H, cx - 1.8 * CM, btop, cx + 1.8 * CM, bbot, 22)
    img = over(img, glass(body, liquid_top=btop + 1.0 * CM, tint=(0.42, 0.2, 0.06), liquid_alpha=0.9, glass_tint=(0.62, 0.36, 0.14), base_px=int(0.5 * CM)))
    lab = rr(W, H, cx - 1.65 * CM, btop + 2.2 * CM, cx + 1.65 * CM, btop + 4.6 * CM, 2)
    la = gloss(lab, np.array([0.96, 0.95, 0.92]), spec=0.08, round_top=False); img = over(img, la)
    t = Image.new('L', (W, H), 0); d = ImageDraw.Draw(t)
    d.rectangle([cx - 1.1 * CM, btop + 2.8 * CM, cx + 1.1 * CM, btop + 2.8 * CM + 4], fill=255)
    for i in range(3):
        d.rectangle([cx - 0.9 * CM, btop + 3.4 * CM + i * 10, cx + 0.9 * CM, btop + 3.4 * CM + i * 10 + 2], fill=255)
    lm = np.asarray(t).astype(np.float32) / 255 * lab
    img[..., :3] = img[..., :3] * (1 - 0.8 * lm[..., None]) + np.array([0.25, 0.22, 0.2]) * 0.8 * lm[..., None]
    collar = rr(W, H, cx - 1.0 * CM, btop - 0.9 * CM, cx + 1.0 * CM, btop + 0.15 * CM, 4)
    img = over(img, metal(collar, GOLD, ridges=14))
    bulb = rr(W, H, cx - 0.85 * CM, 20, cx + 0.85 * CM, btop - 0.85 * CM, 40)
    img = over(img, gloss(bulb, np.array([0.08, 0.075, 0.07]), spec=0.35))
    return save(img, 'serum-dropper')

# ---------- 4. red lipstick in a gold case (8.5 x 2.1 cm)
def lipstick():
    W, H, img = canvas(2.3, 8.6)
    cx = W / 2
    base_top = 20 + 4.0 * CM
    case = rr(W, H, cx - 1.05 * CM, base_top, cx + 1.05 * CM, 20 + 8.5 * CM, 6)
    img = over(img, metal(case, GOLD, bands=((int(base_top + 1.2 * CM), int(base_top + 1.2 * CM) + 3),)))
    inner = rr(W, H, cx - 0.82 * CM, 20 + 2.0 * CM, cx + 0.82 * CM, base_top + 4, 3)
    img = over(img, metal(inner, GOLD * 0.96))
    bullet = poly_mask(W, H, [[(cx - 0.72 * CM, 20 + 2.05 * CM), (cx - 0.72 * CM, 20 + 1.0 * CM), (cx + 0.5 * CM, 20 + 0.2 * CM), (cx + 0.72 * CM, 20 + 0.35 * CM), (cx + 0.72 * CM, 20 + 2.05 * CM)]])
    bullet = cv2.GaussianBlur(bullet, (0, 0), 1.2)
    img = over(img, gloss(bullet, np.array([0.62, 0.06, 0.1]), spec=0.55, round_top=False))
    return save(img, 'lipstick-red')

# ---------- 5. frosted cream jar with a white lid (5.5 x 7.5 cm)
def cream_jar():
    W, H, img = canvas(7.7, 5.6)
    cx = W / 2
    jt = 20 + 1.75 * CM
    jar = rr(W, H, cx - 3.75 * CM, jt, cx + 3.75 * CM, 20 + 5.5 * CM, 34)
    u = across(jar)
    h = np.sqrt(np.clip(1 - u ** 2, 0, 1)) * 30 * (jar > 0.02) + 0.12 * cv2.GaussianBlur(noise(H, W, 1.5, 81, 1), (0, 0), 0.8)
    alb = np.array([0.93, 0.91, 0.9]) * (0.9 + 0.12 * np.exp(-((u + 0.4) / 0.35) ** 2))[..., None]
    fj = as_float(shade(alb, h, jar, strength=1.0, spec=0.06, shininess=10, ambient=0.55, ao=0.0))
    fj[..., 3] *= 0.92  # frosted glass lets a little light through
    img = over(img, fj)
    # the cream seen through the frosting, a soft pink core
    core = cv2.GaussianBlur(rr(W, H, cx - 3.3 * CM, jt + 0.35 * CM, cx + 3.3 * CM, 20 + 5.1 * CM, 26), (0, 0), 10)
    img[..., :3] = img[..., :3] * (1 - 0.1 * core[..., None]) + np.array([0.98, 0.86, 0.84]) * 0.1 * core[..., None]
    lid = rr(W, H, cx - 3.85 * CM, 20, cx + 3.85 * CM, jt + 0.05 * CM, 12)
    img = over(img, gloss(lid, np.array([0.97, 0.96, 0.95]), spec=0.6, round_top=False))
    rim = rr(W, H, cx - 3.85 * CM, jt - 0.22 * CM, cx + 3.85 * CM, jt + 0.05 * CM, 2)
    img = over(img, metal(rim, GOLD))
    return save(img, 'cream-jar')

# ---------- 6. deep red nail polish (8 x 3.6 cm)
def nail_polish():
    W, H, img = canvas(3.8, 8.1)
    cx = W / 2
    btop = 20 + 4.0 * CM
    body = rr(W, H, cx - 1.8 * CM, btop, cx + 1.8 * CM, 20 + 8.0 * CM, 14)
    img = over(img, glass(body, liquid_top=btop + 0.45 * CM, tint=(0.55, 0.02, 0.08), liquid_alpha=0.95, base_px=int(0.55 * CM)))
    cap = rr(W, H, cx - 0.8 * CM, 20, cx + 0.8 * CM, btop + 0.1 * CM, 6)
    img = over(img, gloss(cap, np.array([0.07, 0.07, 0.07]), spec=0.6, round_top=False))
    return save(img, 'nail-polish')

if __name__ == '__main__':
    for f in (perfume_amber, perfume_rose, serum, lipstick, cream_jar, nail_polish):
        print(*f())
