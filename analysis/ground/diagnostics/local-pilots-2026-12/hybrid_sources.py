"""Prepare source-only panels for the local localization pilot."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path.cwd() / "stills"
out = Path(__file__).parent / "hybrid-pilot"
out.mkdir(exist_ok=True)
views = {
    "nano": (root, [3, 22, 61, 143], "jpeg"),
    "gpt": (root / "hk.gpt-image", [2, 14, 33, 91], "png"),
    "krea": (root / "hk.krea", [3, 21, 65, 202], "png"),
}
for key, (folder, rounds, ext) in views.items():
    sheet = Image.new("RGB", (880, 1160), "#171717")
    draw = ImageDraw.Draw(sheet)
    for i, r in enumerate(rounds):
        basename = f"{key}-{r:03}"
        path, = list(folder.glob(f"{r:02}.*"))
        with Image.open(path) as src:
            image = src.convert("RGB")
        image.thumbnail((768, 768))
        image.save(out / f"{basename}.jpg", quality=94)
        image.thumbnail((430, 540))
        x, y = 10 + i%2*440, 10 + i//2*580
        draw.text((x,y), basename, font=ImageFont.load_default(size=20), fill="white")
        sheet.paste(image,(x,y+27))
    sheet.save(out / f"{key}.jpg", quality=93)
