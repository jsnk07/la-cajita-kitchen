"""Export the source photos in img/ to WebP at the widths used by the site's srcset.

Usage: python3 scripts/optimize-images.py
Writes to img/webp/<name>-<width>.webp. Widths larger than the source are skipped.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "img"
OUT = SRC / "webp"

WIDTHS = {
    "hero-ola-surfers.jpg": [640, 1120, 2400],
    "story-terraza-techo-palma.jpg": [640, 952],
    "story-sunset-palmeras.jpg": [640, 1000],
    "story-brindis-cocomax.jpg": [800, 1600],
    "footer-terraza-atardecer.jpg": [800, 1600],
    "cocomax-recorte.png": [521],
    "express-surf.jpg": [800, 1400],
}


def main() -> None:
    OUT.mkdir(exist_ok=True)
    for name, widths in WIDTHS.items():
        if not (SRC / name).exists():
            print(f"skip {name} (not found)")
            continue
        im = Image.open(SRC / name)
        keep_alpha = im.mode in ("RGBA", "LA", "P")
        im = im.convert("RGBA" if keep_alpha else "RGB")
        stem = Path(name).stem
        for w in widths:
            if w > im.width:
                continue
            h = round(im.height * w / im.width)
            out = im if w == im.width else im.resize((w, h), Image.LANCZOS)
            dest = OUT / f"{stem}-{w}.webp"
            out.save(dest, "WEBP", quality=80, method=6)
            print(f"{dest.relative_to(ROOT)}  {w}x{h}  {dest.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
