"""Build the Pansies icons from assets/pansy-icon.jpg.

The JPEG is a rounded lavender square. The corners outside that square
are off-white, not transparent. This knocks those corners out, writes
the favicon and PWA sizes, and extends the lavender for the maskable
and Apple icons.

Needs Pillow. Uses pngquant when it is on PATH.
"""

from __future__ import annotations

import subprocess
from collections import deque
from pathlib import Path
from shutil import which

import numpy as np
from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets" / "pansy-icon.jpg"
PUBLIC = ROOT / "public"
WHITE_DISTANCE = 48


def rounded_icon(rgb: np.ndarray) -> tuple[Image.Image, tuple[int, int, int]]:
    height, width, _ = rgb.shape
    distance = np.abs(rgb.astype(np.int16) - 255).sum(axis=2)
    outside = np.zeros((height, width), dtype=bool)
    seeds = ((0, 0), (0, width - 1), (height - 1, 0), (height - 1, width - 1))
    queue: deque[tuple[int, int]] = deque()
    for y, x in seeds:
        outside[y, x] = True
        queue.append((y, x))
    while queue:
        y, x = queue.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < height and 0 <= nx < width and not outside[ny, nx] and distance[ny, nx] < WHITE_DISTANCE:
                outside[ny, nx] = True
                queue.append((ny, nx))

    padded = np.pad(outside, 1)
    fringe = np.zeros_like(outside)
    for dy in range(3):
        for dx in range(3):
            fringe |= padded[dy : dy + height, dx : dx + width]
    fringe &= ~outside

    alpha = np.full((height, width), 255, dtype=np.uint8)
    alpha[outside] = 0
    rim = np.clip((distance.astype(np.float32) - 12) * (255 / 80), 0, 255).astype(np.uint8)
    alpha[fringe] = rim[fringe]

    edge = np.zeros((height, width), dtype=bool)
    edge[:8, :] = True
    edge[-8:, :] = True
    edge[:, :8] = True
    edge[:, -8:] = True
    lavender = tuple(int(channel) for channel in np.median(rgb[edge & ~outside], axis=0))

    color = rgb.astype(np.float32)
    amount = alpha.astype(np.float32) / 255.0
    mixed = (amount > 0.02) & (amount < 0.98)
    color[mixed] = (rgb[mixed] - 255 * (1 - amount[mixed, None])) / amount[mixed, None]
    color = np.clip(color, 0, 255)
    color[alpha == 0] = lavender

    icon = Image.fromarray(np.dstack([color.astype(np.uint8), alpha]), "RGBA")
    return icon, lavender


def save_png(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, format="PNG", optimize=True, compress_level=9)
    if which("pngquant") is None:
        return
    temporary = path.with_suffix(".pngquant.png")
    result = subprocess.run(
        ["pngquant", "--quality=70-95", "--speed", "1", "--force", "--output", str(temporary), str(path)],
        check=False,
    )
    if result.returncode == 0 and temporary.exists():
        temporary.replace(path)
    elif temporary.exists():
        temporary.unlink()


def resize(image: Image.Image, size: int) -> Image.Image:
    return image.resize((size, size), Image.Resampling.LANCZOS)


def full_bleed(icon: Image.Image, lavender: tuple[int, int, int]) -> Image.Image:
    field = Image.new("RGBA", icon.size, (*lavender, 255))
    field.alpha_composite(icon)
    return field


def main() -> None:
    rgb = np.array(Image.open(SOURCE).convert("RGB"))
    icon, lavender = rounded_icon(rgb)
    bleed = full_bleed(icon, lavender)

    for size in (16, 32, 48):
        save_png(resize(icon, size), PUBLIC / f"favicon-{size}.png")
    save_png(resize(icon, 192), PUBLIC / "pwa-192.png")
    save_png(resize(icon, 512), PUBLIC / "pwa-512.png")
    save_png(resize(icon, 384), PUBLIC / "pansy-logo.png")
    save_png(resize(bleed, 180), PUBLIC / "apple-touch-icon.png")
    save_png(resize(bleed, 192), PUBLIC / "pwa-maskable-192.png")
    save_png(resize(bleed, 512), PUBLIC / "pwa-maskable-512.png")

    largest = resize(icon, 48)
    largest.save(
        PUBLIC / "favicon.ico",
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48)],
    )


if __name__ == "__main__":
    main()
