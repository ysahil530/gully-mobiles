"""Make responsive WebP copies of the supplied home photos; retain originals."""

from pathlib import Path

from PIL import Image

PUBLIC = Path(__file__).resolve().parents[1] / "frontend" / "public"
OUTPUT = PUBLIC / "images"
IMAGES = (
    ("hero-images/IMG_1153.png", "hero-desktop", (960, 1440, 1920, 2400)),
    ("hero-images/IMG_1154.png", "hero-mobile", (480, 768, 1024)),
    ("mobile-images/IMG_1155.png", "category-mobiles", (480, 800, 1440)),
    ("camera-images/IMG_1156.png", "category-cameras", (480, 800, 1440)),
    ("accessories-images/IMG_1157.png", "category-accessories", (480, 800, 1440)),
)

OUTPUT.mkdir(exist_ok=True)
for source, name, widths in IMAGES:
    with Image.open(PUBLIC / source) as original:
        image = original.convert("RGB")
        for width in widths:
            height = round(image.height * width / image.width)
            output = OUTPUT / f"{name}-{width}.webp"
            image.resize((width, height), Image.Resampling.LANCZOS).save(
                output, "WEBP", quality=78, method=6
            )
            print(f"{output.name}: {width}x{height}, {output.stat().st_size} bytes")
