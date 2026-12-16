"""Resize the approved Si Lidya mark for web, PWA, and Android assets."""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets" / "logo-silidya-navy-emerald.png"
WHITE = (255, 255, 255, 255)
SPLASH = (248, 250, 249, 255)
RES = ROOT / "android" / "app" / "src" / "main" / "res"

source = Image.open(SOURCE).convert("RGBA")


def mark(size: int) -> Image.Image:
    return source.resize((size, size), Image.Resampling.LANCZOS)


def icon(size: int, maskable: bool = False) -> Image.Image:
    result = Image.new("RGBA", (size, size), WHITE)
    side = round(size * (0.80 if maskable else 0.91))
    result.alpha_composite(mark(side), ((size - side) // 2, (size - side) // 2))
    return result


def foreground(size: int) -> Image.Image:
    result = Image.new("RGBA", (size, size))
    side = round(size * 0.72)
    result.alpha_composite(mark(side), ((size - side) // 2, (size - side) // 2))
    return result


def splash(width: int, height: int) -> Image.Image:
    result = Image.new("RGBA", (width, height), SPLASH)
    side = round(min(width, height) * 0.42)
    result.alpha_composite(mark(side), ((width - side) // 2, (height - side) // 2))
    return result.convert("RGB")


def save(image: Image.Image, relative: str) -> None:
    path = ROOT / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, optimize=True)


save(mark(512), "public/icons/brand-mark.png")
save(icon(192), "public/icons/icon-192.png")
save(icon(512), "public/icons/icon-512.png")
save(icon(512, maskable=True).convert("RGB"), "public/icons/maskable-512.png")
save(icon(180), "public/icons/apple-touch-icon.png")
save(icon(1024).convert("RGB"), "assets/icon-only.png")
save(icon(1024).convert("RGB"), "assets/icon-only2.png")
save(foreground(1024), "assets/icon-foreground.png")
save(Image.new("RGB", (1024, 1024), WHITE[:3]), "assets/icon-background.png")
save(splash(2732, 2732), "assets/splash.png")
save(splash(2732, 2732), "assets/splash-dark.png")

for density, size in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
    folder = f"android/app/src/main/res/mipmap-{density}"
    save(icon(size), f"{folder}/ic_launcher.png")
    save(foreground(round(size * 2.25)), f"{folder}/ic_launcher_foreground.png")
    round_icon = icon(size)
    mask = Image.new("L", (size, size))
    ImageDraw.Draw(mask).ellipse((0, 0, size - 1, size - 1), fill=255)
    round_icon.putalpha(mask)
    save(round_icon, f"{folder}/ic_launcher_round.png")

for folder, dimensions in {
    "drawable": (480, 320),
    "drawable-land-mdpi": (480, 320),
    "drawable-land-hdpi": (800, 480),
    "drawable-land-xhdpi": (1280, 720),
    "drawable-land-xxhdpi": (1600, 960),
    "drawable-land-xxxhdpi": (1920, 1280),
    "drawable-port-mdpi": (320, 480),
    "drawable-port-hdpi": (480, 800),
    "drawable-port-xhdpi": (720, 1280),
    "drawable-port-xxhdpi": (960, 1600),
    "drawable-port-xxxhdpi": (1280, 1920),
}.items():
    save(splash(*dimensions), f"android/app/src/main/res/{folder}/splash.png")
