from __future__ import annotations

from collections import deque
from pathlib import Path
import shutil

from PIL import Image, ImageFilter


ROOT = Path(__file__).resolve().parents[1]
IMAGE_DIR = ROOT / "images"
BACKUP_DIR = IMAGE_DIR / "_originals_before_defringe"
FALLING_SHEET = IMAGE_DIR / "girl falling images.jpeg"
FALLING_OUTPUT = IMAGE_DIR / "falling-pose.png"
FALLING_CROP = (48, 30, 728, 950)
FALLING_ENCLOSED_BACKDROP_SEEDS = ((300, 45), (125, 140))
SPRITE_SIZE = (680, 700)


def is_near_white(red: int, green: int, blue: int) -> bool:
    return min(red, green, blue) >= 218 and max(red, green, blue) - min(
        red, green, blue
    ) < 42


def remove_white_backdrop(image: Image.Image) -> Image.Image:
    image = image.convert("RGBA")
    pixels = image.load()
    width, height = image.size
    queue: deque[tuple[int, int]] = deque()

    def enqueue(x: int, y: int) -> None:
        red, green, blue, alpha = pixels[x, y]
        if alpha and min(red, green, blue) > 226 and max(
            red, green, blue
        ) - min(red, green, blue) < 38:
            pixels[x, y] = (red, green, blue, 0)
            queue.append((x, y))

    for x in range(width):
        enqueue(x, 0)
        enqueue(x, height - 1)
    for y in range(1, height - 1):
        enqueue(0, y)
        enqueue(width - 1, y)

    while queue:
        x, y = queue.popleft()
        if x:
            enqueue(x - 1, y)
        if x + 1 < width:
            enqueue(x + 1, y)
        if y:
            enqueue(x, y - 1)
        if y + 1 < height:
            enqueue(x, y + 1)

    return image


def keep_largest_component(image: Image.Image) -> Image.Image:
    image = image.convert("RGBA")
    pixels = image.load()
    width, height = image.size
    visited = bytearray(width * height)
    largest: list[int] = []

    for seed in range(width * height):
        if visited[seed] or pixels[seed % width, seed // width][3] == 0:
            continue

        component: list[int] = []
        queue = deque([seed])
        visited[seed] = 1
        while queue:
            current = queue.popleft()
            component.append(current)
            x, y = current % width, current // width
            for offset_y in (-1, 0, 1):
                for offset_x in (-1, 0, 1):
                    if not (offset_x or offset_y):
                        continue
                    next_x, next_y = x + offset_x, y + offset_y
                    if not (0 <= next_x < width and 0 <= next_y < height):
                        continue
                    next_pixel = next_y * width + next_x
                    if (
                        not visited[next_pixel]
                        and pixels[next_x, next_y][3] > 0
                    ):
                        visited[next_pixel] = 1
                        queue.append(next_pixel)
        if len(component) > len(largest):
            largest = component

    retained = bytearray(width * height)
    for pixel in largest:
        retained[pixel] = 1
    for y in range(height):
        for x in range(width):
            if not retained[y * width + x]:
                red, green, blue, _ = pixels[x, y]
                pixels[x, y] = (red, green, blue, 0)
    return image


def remove_enclosed_backdrop(image: Image.Image, seed: tuple[int, int]) -> None:
    pixels = image.load()
    width, height = image.size
    seed_x, seed_y = seed
    queue: deque[tuple[int, int]] = deque()

    def enqueue(x: int, y: int) -> None:
        red, green, blue, alpha = pixels[x, y]
        if alpha and is_near_white(red, green, blue):
            pixels[x, y] = (red, green, blue, 0)
            queue.append((x, y))

    enqueue(seed_x, seed_y)
    while queue:
        x, y = queue.popleft()
        if x:
            enqueue(x - 1, y)
        if x + 1 < width:
            enqueue(x + 1, y)
        if y:
            enqueue(x, y - 1)
        if y + 1 < height:
            enqueue(x, y + 1)


def defringe(image: Image.Image) -> Image.Image:
    image = image.convert("RGBA")
    width, height = image.size
    original = image.load()
    eroded_alpha = image.getchannel("A").filter(ImageFilter.MinFilter(3))
    eroded = eroded_alpha.load()
    output = image.copy()
    cleaned = output.load()

    for y in range(height):
        for x in range(width):
            red, green, blue, alpha = original[x, y]
            new_alpha = eroded[x, y]
            cleaned[x, y] = (red, green, blue, new_alpha)
            if (
                not new_alpha
                or not alpha
                or not is_near_white(red, green, blue)
                or new_alpha >= alpha
            ):
                continue

            nearest: tuple[int, int, int] | None = None
            for radius in range(1, 4):
                candidates: list[tuple[int, int, int, int]] = []
                for offset_y in range(-radius, radius + 1):
                    for offset_x in range(-radius, radius + 1):
                        if max(abs(offset_x), abs(offset_y)) != radius:
                            continue
                        inner_x, inner_y = x + offset_x, y + offset_y
                        if not (0 <= inner_x < width and 0 <= inner_y < height):
                            continue
                        inner_red, inner_green, inner_blue, _ = original[
                            inner_x, inner_y
                        ]
                        if eroded[inner_x, inner_y] < 240 or is_near_white(
                            inner_red, inner_green, inner_blue
                        ):
                            continue
                        candidates.append(
                            (
                                offset_x * offset_x + offset_y * offset_y,
                                inner_red,
                                inner_green,
                                inner_blue,
                            )
                        )
                if candidates:
                    _, inner_red, inner_green, inner_blue = min(candidates)
                    nearest = (inner_red, inner_green, inner_blue)
                    break
            if nearest:
                cleaned[x, y] = (*nearest, new_alpha)

    return output


def make_falling_sprite() -> Image.Image:
    with Image.open(FALLING_SHEET) as sheet:
        crop = sheet.convert("RGBA").crop(FALLING_CROP)
    crop = remove_white_backdrop(crop)
    for seed in FALLING_ENCLOSED_BACKDROP_SEEDS:
        remove_enclosed_backdrop(crop, seed)
    crop = keep_largest_component(crop)
    crop = defringe(crop)

    scale = min(650 / crop.height, 650 / crop.width)
    resized = crop.resize(
        (round(crop.width * scale), round(crop.height * scale)),
        Image.Resampling.LANCZOS,
    )
    sprite = Image.new("RGBA", SPRITE_SIZE, (0, 0, 0, 0))
    sprite.alpha_composite(
        resized,
        (
            (SPRITE_SIZE[0] - resized.width) // 2,
            SPRITE_SIZE[1] - resized.height - 12,
        ),
    )
    return defringe(sprite)


def main() -> None:
    if BACKUP_DIR.exists():
        raise SystemExit(
            f"Backup folder already exists: {BACKUP_DIR}. "
            "This one-time cleanup has already been run."
        )

    frames = sorted(IMAGE_DIR.rglob("*.png"))
    BACKUP_DIR.mkdir()
    for frame in frames:
        relative = frame.relative_to(IMAGE_DIR)
        backup = BACKUP_DIR / relative
        backup.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(frame, backup)

    for frame in frames:
        with Image.open(frame) as source:
            cleaned = defringe(source)
        cleaned.save(frame, format="PNG")

    make_falling_sprite().save(FALLING_OUTPUT, format="PNG")
    print(
        f"Backed up and cleaned {len(frames)} existing PNG frame(s); "
        f"created {FALLING_OUTPUT.relative_to(ROOT)}."
    )


if __name__ == "__main__":
    main()
