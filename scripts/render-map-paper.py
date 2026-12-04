"""Rebuild the illustration's watercolor base from the original GSI raster.
Optional authoring tool. Pillow, NumPy and SciPy are only needed to regenerate it.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, maximum_filter

assets = Path(__file__).resolve().parents[1] / "dist" / "assets"
source = Image.open(assets / "tokyo-basemap.jpg").convert("RGB")
original = np.asarray(source, dtype=np.float32)
red, green, blue = original.transpose(2, 0, 1)
height, width = red.shape
rng = np.random.default_rng(1288)


def texture(size):
    values = rng.random((size, size), dtype=np.float32)
    enlarged = Image.fromarray(values).resize(source.size, Image.Resampling.BICUBIC)
    return np.asarray(enlarged, dtype=np.float32) - 0.5


def pigment(base, color, amount):
    weight = np.clip(amount, 0, 1)[..., None]
    return base * (1 - weight) + np.array(color, dtype=np.float32) * weight


broad = texture(9)
grain = texture(68)
flecks = rng.normal(0, 0.85, (height, width))
paper = np.zeros_like(original) + [249, 238, 216]
paper += (7 * broad + 4 * grain + flecks)[..., None]
paper = pigment(paper, [222, 179, 126], np.clip((broad + 0.12) * 0.22, 0, 0.16))

# Water derives only from the blue GSI ink. Keep the actual shores and river
# centerlines, while allowing a small brush bleed outside their edges.
water = np.clip((blue - red - 5) / 20, 0, 1) * np.clip((blue - green - 2) / 12, 0, 1)
water = gaussian_filter(water, 0.65)
water_edge = gaussian_filter(maximum_filter(water, 4), 2.5)
paper = pigment(paper, [146, 172, 176], water_edge * (0.58 + grain * 0.23))
paper = pigment(paper, [86, 135, 151], water * (0.60 + broad * 0.2))

# The park washes indicate their existing areas rather than tracing boundaries.
# Positions and extents are measured directly on the GSI raster at 940 map units.
yy, xx = np.mgrid[:height, :width]
x = xx / width * 940
y = yy / height * 717.407
parks = [
    (456, 443, 33, 19),  # Shinjuku Gyoen
    (403, 520, 36, 28),  # Yoyogi and Meiji Jingu forest
    (639, 439, 25, 36),  # Imperial Palace gardens
    (646, 389, 14, 13),  # Kitanomaru
    (728, 282, 18, 22),  # Ueno Park
    (620, 336, 13, 10),  # Koishikawa Korakuen
    (614, 191, 13, 11),  # Rikugien
    (591, 591, 13, 14),  # Shiba Park
]
park_wash = np.zeros_like(red)
for center_x, center_y, radius_x, radius_y in parks:
    distance = np.hypot((x - center_x) / radius_x, (y - center_y) / radius_y)
    shape = np.clip((1.26 - distance + grain * 0.38) * 1.35, 0, 0.75)
    park_wash = np.maximum(park_wash, shape)
paper = pigment(paper, [124, 149, 106], park_wash * (0.53 + grain * 0.2) * (1 - water))
paper = pigment(paper, [196, 150, 75], park_wash * np.clip(0.25 + broad, 0, 0.6) * 0.56 * (1 - water))

# Wash out printed labels and local streets. Wide route strokes and gray
# geographic structure remain as faint, warm ink underneath the illustrations.
warm_routes = np.clip((red - blue - 13) / 31, 0, 1)
green_routes = np.clip((green - red - 10) / 32, 0, 1)
routes = gaussian_filter(np.maximum(warm_routes, green_routes), 1.35)
gray = np.clip((228 - original.mean(axis=2)) / 90, 0, 1) * (1 - water)
broad_ink = np.clip((gaussian_filter(gray, 1.9) - 0.105) * 1.7, 0, 0.32)
paper = pigment(paper, [151, 127, 99], broad_ink * (0.26 + grain * 0.16))
paper = pigment(paper, [169, 131, 79], routes * (0.43 + grain * 0.25))

Image.fromarray(np.uint8(np.clip(paper, 0, 255))).save(
    assets / "tokyo-watercolor.webp", quality=84, method=6
)
