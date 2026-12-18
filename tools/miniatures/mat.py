"""Tiny procedural material renderer: height map -> normals -> soft studio lighting.
Light: warm key from the upper left, soft fill, ambient occlusion, optional specular."""
import numpy as np, cv2
from PIL import Image, ImageDraw

L = np.array([-0.5, -0.62, 0.6]); L = L / np.linalg.norm(L)
V = np.array([0, 0, 1.0]); Hh = (L + V) / np.linalg.norm(L + V)
WARM = np.array([1.0, 0.965, 0.92])

def poly_mask(w, h, polys, ss=4):
    """Anti-aliased mask from one or more polygons (list of (x,y))."""
    img = Image.new('L', (w * ss, h * ss), 0)
    d = ImageDraw.Draw(img)
    for p in polys:
        d.polygon([(x * ss, y * ss) for x, y in p], fill=255)
    return np.asarray(img.resize((w, h), Image.LANCZOS)).astype(np.float32) / 255

def smooth_path(pts, n=12):
    """Catmull-Rom through points (closed), returns dense polygon."""
    pts = np.array(pts, float); out = []
    m = len(pts)
    for i in range(m):
        p0, p1, p2, p3 = pts[(i - 1) % m], pts[i], pts[(i + 1) % m], pts[(i + 2) % m]
        for t in np.linspace(0, 1, n, endpoint=False):
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    return [tuple(p) for p in out]

def dome(mask, radius):
    """Rounded body height from a mask (distance to the edge, eased)."""
    m = (mask > 0.5).astype(np.uint8)
    d = cv2.distanceTransform(m, cv2.DIST_L2, 5)
    d = np.clip(d / radius, 0, 1)
    return np.sqrt(1 - (1 - d) ** 2)

def noise(h, w, scale, seed=0, octaves=3):
    rng = np.random.default_rng(seed); out = np.zeros((h, w), np.float32); amp = 1; tot = 0
    for o in range(octaves):
        s = max(1, int(scale / (2 ** o)))
        small = rng.standard_normal((h // s + 2, w // s + 2)).astype(np.float32)
        out += amp * cv2.resize(small, (w, h), interpolation=cv2.INTER_CUBIC); tot += amp; amp *= 0.5
    return out / tot

def shade(albedo, height, mask, strength=1.0, spec=0.0, shininess=30, ambient=0.42, ao=0.35, spec_color=(1, 1, 1), sheen=0.0, ao_radius=9, ao_gain=0.06):
    """albedo HxWx3 (0-1), height HxW in pixels, mask HxW -> RGBA uint8."""
    gy, gx = np.gradient(height * strength)
    n = np.dstack([-gx, -gy, np.ones_like(height)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    diff = np.clip(n @ L, 0, 1)
    wrap = np.clip((n @ L + 0.35) / 1.35, 0, 1)  # soft wrap light, like a big window
    sp = np.clip(n @ Hh, 0, 1) ** shininess * spec
    blur = cv2.GaussianBlur(height, (0, 0), ao_radius)
    cav = np.clip(1 - ao * np.clip((blur - height) * ao_gain, 0, 1), 0, 1)
    rim = (1 - np.clip(n[..., 2], 0, 1)) ** 2  # grazing angles
    light = ambient + 0.55 * wrap + 0.25 * diff
    col = albedo * light[..., None] * cav[..., None] * WARM
    col += sp[..., None] * np.array(spec_color)
    col += sheen * rim[..., None]
    col = np.clip(col, 0, 1)
    a = np.clip(mask, 0, 1)
    rgba = np.dstack([col, a])
    return (rgba * 255).astype(np.uint8)

def trim_save(rgba, path, pad=8):
    a = rgba[..., 3]; ys, xs = np.where(a > 4)
    y0, y1, x0, x1 = max(ys.min() - pad, 0), min(ys.max() + pad, a.shape[0]), max(xs.min() - pad, 0), min(xs.max() + pad, a.shape[1])
    Image.fromarray(rgba[y0:y1, x0:x1]).save(path)
    return (x1 - x0, y1 - y0)

def stitch_line(img_draw, pts, color, dash=7, gap=5, width=2):
    """Dashed stitches along a polyline."""
    acc = 0; on = True
    for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:]):
        seg = np.hypot(x1 - x0, y1 - y0); t = 0
        while t < seg:
            step = min((dash if on else gap) - acc, seg - t)
            if on:
                a = t / seg; b = (t + step) / seg
                img_draw.line([(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a), (x0 + (x1 - x0) * b, y0 + (y1 - y0) * b)], fill=color, width=width)
            t += step; acc += step
            if acc >= (dash if on else gap): acc = 0; on = not on

def open_curve(p, n=10):
    p = [p[0]] + list(p) + [p[-1]]
    pts = smooth_path(p, n)
    return pts[n: n + (len(p) - 3) * n + 1]

def mirror(left, cx):
    return [(2 * cx - x, y) for x, y in reversed(left)]

def preview(path, out, bg=(236, 228, 216)):
    im = Image.open(path); b = Image.new('RGBA', im.size, bg + (255,)); b.alpha_composite(im)
    b.convert('RGB').resize((im.width // 2, im.height // 2)).save(out)
