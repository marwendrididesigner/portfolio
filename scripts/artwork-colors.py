"""Artwork-driven colours + presentation trims.

For every project in src/data/portfolio.json:
  * proposes a dominant brand colour from its own boards (white margins, neutral mockup backgrounds
    and shadows excluded) and a subtle background tint derived from it;
    stored as projects[id].color = {"brand", "bg", "source": "auto"}.
    A colour with "source": "manual" is a hand-approved override and is never touched.
  * measures the uniform outer margin baked into each board / video thumbnail (d-*, v-*) and writes
    the crop box (fractions) to src/data/artwork-trim.json. Only an even, solid border is trimmed —
    never artwork. Source files are not modified: the site crops in CSS.

Run:  python scripts/artwork-colors.py      (or: npm run colors)
"""
import colorsys, json, pathlib
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA = ROOT / 'src/data/portfolio.json'
TRIM = ROOT / 'src/data/artwork-trim.json'
ASSETS = ROOT / 'src/assets/portfolio'
CANVAS = np.array([245, 244, 239], float)


def load(path, size=240):
    im = Image.open(path).convert('RGB')
    im.thumbnail((size, size))
    return np.asarray(im, dtype=float)


def trim_box(path):
    """Crop box (x, y, w, h as fractions) removing a solid outer margin, or None."""
    im = Image.open(path).convert('RGB')
    s = 600 / max(im.size)
    a = np.asarray(im.resize((max(1, round(im.width * s)), max(1, round(im.height * s)))), dtype=float)
    h, w, _ = a.shape
    border = np.concatenate([a[:3].reshape(-1, 3), a[-3:].reshape(-1, 3), a[:, :3].reshape(-1, 3), a[:, -3:].reshape(-1, 3)])
    ref = np.median(border, axis=0)
    # Solid margin only: the border must be nearly uniform
    if np.mean(np.abs(border - ref).max(axis=1) < 14) < 0.92:
        return None
    diff = np.abs(a - ref).max(axis=2) > 22
    rows = np.where(diff.mean(axis=1) > 0.004)[0]
    cols = np.where(diff.mean(axis=0) > 0.004)[0]
    if not len(rows) or not len(cols):
        return None
    pad = round(0.018 * max(w, h))  # keep a little air around the artwork
    y0, y1 = max(0, rows[0] - pad), min(h, rows[-1] + 1 + pad)
    x0, x1 = max(0, cols[0] - pad), min(w, cols[-1] + 1 + pad)
    if (x1 - x0) * (y1 - y0) > 0.93 * w * h:  # less than ~7 % margin: leave as is
        return None
    return [round(x0 / w, 4), round(y0 / h, 4), round((x1 - x0) / w, 4), round((y1 - y0) / h, 4)]


def brand_color(paths):
    px = np.concatenate([load(p).reshape(-1, 3) for p in paths])
    hsv = np.array([colorsys.rgb_to_hsv(*(c / 255)) for c in px[:: max(1, len(px) // 40000)]])
    rgb = px[:: max(1, len(px) // 40000)]
    keep = (hsv[:, 1] > 0.28) & (hsv[:, 2] > 0.18) & (hsv[:, 2] < 0.98)
    if keep.mean() < 0.04:
        # Essentially neutral artwork: use its dark tone (charcoal) if there is one
        dark = rgb[hsv[:, 2] < 0.35]
        return tuple(np.median(dark, axis=0)) if len(dark) > len(rgb) * 0.05 else (120, 118, 112)
    col = rgb[keep]
    q = Image.fromarray(col.reshape(1, -1, 3).astype('uint8')).quantize(6, method=Image.Quantize.MEDIANCUT)
    pal = np.array(q.getpalette()[:18]).reshape(6, 3)
    counts = np.bincount(np.asarray(q).ravel(), minlength=6)
    sat = np.array([colorsys.rgb_to_hsv(*(c / 255))[1] for c in pal])
    best = int(np.argmax(counts * (0.6 + sat)))
    return tuple(pal[best])


def tint(rgb):
    """Subtle background from the brand colour: same hue, light, restrained saturation."""
    h, l, s = colorsys.rgb_to_hls(*(np.array(rgb) / 255))
    l2 = 0.885 if s > 0.12 else 0.9
    s2 = min(s, 0.42) if s > 0.12 else min(s, 0.06)
    r, g, b = colorsys.hls_to_rgb(h, l2, s2)
    return (r * 255, g * 255, b * 255)


def hexc(c):
    return '#%02x%02x%02x' % tuple(int(round(v)) for v in c)


def main():
    data = json.loads(DATA.read_text(encoding='utf-8'))
    trims = {}
    for pid, p in data['projects'].items():
        folder = ASSETS / p['folder']
        files = list(p.get('boards', [])) + [v['thumb'] for v in p.get('videos', []) if v.get('thumb')]
        for f in files:
            if (folder / f).exists():
                box = trim_box(folder / f)
                if box:
                    trims[f"{p['folder']}/{f}"] = box
        if (p.get('color') or {}).get('source') == 'manual':
            continue
        paths = [folder / f for f in files[:4] if (folder / f).exists()]
        if not paths:
            continue
        b = brand_color(paths)
        p['color'] = {'brand': hexc(b), 'bg': hexc(tint(b)), 'source': 'auto'}
    DATA.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    TRIM.write_text(json.dumps(trims, indent=1, sort_keys=True) + '\n', encoding='utf-8')
    print(f"colours: {sum(1 for p in data['projects'].values() if p.get('color'))}  trims: {len(trims)}")


if __name__ == '__main__':
    main()
