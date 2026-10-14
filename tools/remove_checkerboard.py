from pathlib import Path
import sys

from PIL import Image


def remove_light_backdrop(red: int, green: int, blue: int) -> tuple[int, int, int, int]:
    """Estimate transparency and remove pale backdrop color from edge pixels."""
    background = 249
    darkest = min(red, green, blue)
    lightest = max(red, green, blue)
    chroma = lightest - darkest

    # The generated checkerboard is almost white and nearly colorless.
    if darkest >= 230 and chroma <= 20:
        return (0, 0, 0, 0)

    distance = max(
        abs(red - background),
        abs(green - background),
        abs(blue - background),
    )

    if chroma <= 20 and darkest >= 170:
        alpha = max(0.0, min(1.0, (230 - darkest) / 130))
    else:
        alpha = max(0.0, min(1.0, (distance - 3) / 130))
    if alpha == 0:
        return (0, 0, 0, 0)

    def unblend(channel: int) -> int:
        value = (channel - ((1 - alpha) * background)) / alpha
        return round(max(0, min(255, value)))

    return (unblend(red), unblend(green), unblend(blue), round(alpha * 255))


source = Path(sys.argv[1])
destination = Path(sys.argv[2])
destination.parent.mkdir(parents=True, exist_ok=True)

image = Image.open(source).convert("RGBA")
cleaned = []

for red, green, blue, _ in image.getdata():
    cleaned.append(remove_light_backdrop(red, green, blue))

image.putdata(cleaned)
image.save(destination)

print(f"Saved {destination}")
