"""Rebuild the two-floor cutaway from the editable Blender scene.

Requires Blender 4.2 with Cycles, Python and Pillow. From the model folder:
    python tools/render_overview.py

Writes assets/overview/levels.png and levels.jpg. Use --output, --blender or
--scene to select a different output directory, executable or editable scene.
"""

import argparse
import subprocess
import tempfile
from pathlib import Path
from uuid import uuid4

from PIL import Image, ImageDraw, ImageFilter, ImageFont


MODEL_ROOT = Path(__file__).resolve().parents[1]
VIEW_WIDTH_M = 13.35
BOARD_SIZE = (2320, 1550)
PAPER = (249, 248, 244)
INK = (38, 49, 44)
ACCENT = (61, 87, 74)
MUTED = (80, 88, 80)
RULE = (177, 183, 170)
FONTS = {
    "serif": ("georgia.ttf", "LiberationSerif-Regular.ttf", "DejaVuSerif.ttf"),
    "sans": ("segoeui.ttf", "LiberationSans-Regular.ttf", "DejaVuSans.ttf"),
    "bold": ("segoeuib.ttf", "LiberationSans-Bold.ttf", "DejaVuSans-Bold.ttf"),
}


def load_font(style, size, folder):
    for name in FONTS[style]:
        for candidate in ([folder / name, name] if folder else [name]):
            try:
                return ImageFont.truetype(str(candidate), size)
            except OSError:
                continue
    raise OSError(f"Could not load {style} font. Pass --font-dir with one of {FONTS[style]}.")


def render_level(args, level, work):
    path = work / f"level-{level}.png"
    worker = Path(__file__).with_name("render_overview_level.py")
    command = [
        args.blender, "-b", str(args.scene.resolve()), "--python-exit-code", "4",
        "--python", str(worker.resolve()), "--", "--level", str(level), "--output", str(path),
        "--size", str(args.size), "--samples", str(args.samples), "--view-width", str(VIEW_WIDTH_M),
    ]
    if args.cpu:
        command.append("--cpu")
    print(f"Rendering floor {level + 1} ...", flush=True)
    log_path = work / f"blender-{level}.log"
    with log_path.open("wb") as log:
        result = subprocess.run(command, stdout=log, stderr=subprocess.STDOUT)
    if result.returncode or not path.is_file():
        last_lines = log_path.read_text(encoding="utf-8", errors="replace").splitlines()[-25:]
        raise RuntimeError(f"Blender failed on floor {level + 1}:\n" + "\n".join(last_lines))
    with Image.open(path) as image:
        if image.size != (args.size, args.size) or image.mode != "RGBA":
            raise ValueError(f"Unexpected Blender output: {image.size}, {image.mode}")
        return image.copy()


def common_crop(images):
    # Crop the same region on both views so the floor outlines still share a scale.
    size = images[0].width
    bounds = [image.getchannel("A").point(lambda value: 255 if value > 8 else 0).getbbox()
              for image in images]
    if any(box is None for box in bounds):
        raise ValueError("Blender rendered an empty floor")
    padding = (size * 6 + 999) // 1000
    box = (max(0, min(b[0] for b in bounds) - padding),
           max(0, min(b[1] for b in bounds) - padding),
           min(size, max(b[2] for b in bounds) + padding),
           min(size, max(b[3] for b in bounds) + padding))
    return [image.crop(box) for image in images]


def place_floor(board, image, left, top):
    # Offset a soft shadow from the true model silhouette only.
    shadow_mask = Image.new("L", board.size)
    shadow_mask.paste(image.getchannel("A"), (left + 6, top + 11))
    shadow_mask = shadow_mask.filter(ImageFilter.GaussianBlur(10)).point(lambda alpha: int(alpha * .18))
    shadow = Image.new("RGBA", board.size, (62, 53, 43, 0))
    shadow.putalpha(shadow_mask)
    board.alpha_composite(shadow)
    board.alpha_composite(image, (left, top))


def make_board(raw, font_dir):
    width, height = BOARD_SIZE
    margin = 78
    column_width = (width - 2 * margin) // 2
    board = Image.new("RGBA", (width, height), PAPER + (255,))
    draw = ImageDraw.Draw(board)

    def label(x, y, text, style, px, colour=INK, anchor="lt"):
        draw.text((x, y), text, font=load_font(style, px, font_dir), fill=colour, anchor=anchor)

    label(margin, 44, "Квартира в двух уровнях", "serif", 76)
    label(width - margin, 45, "ЖК «Настроение»", "bold", 36, ACCENT, "rt")
    label(width - margin, 103, "Вариант с открытой гостиной", "sans", 31, MUTED, "rt")
    draw.line((margin, 164, width - margin, 164), fill=RULE, width=2)
    draw.line((width // 2, 205, width // 2, 1409), fill=(217, 219, 209), width=2)

    images = common_crop(raw)
    top, bottom = 182, 1290
    scale = min((column_width - 72) / images[0].width, (bottom - top) / images[0].height)
    size = (round(images[0].width * scale), round(images[0].height * scale))
    captions = [("Первый этаж", "Кухня-столовая, гостиная и прихожая"),
                ("Второй этаж", "Спальни, рабочий холл и лоджия")]
    for level, (view, (title, description)) in enumerate(zip(images, captions)):
        view = view.resize(size, Image.Resampling.LANCZOS)
        left = round(margin + column_width * (level + .5) - view.width / 2)
        place_floor(board, view, left, round((top + bottom - view.height) / 2))
        caption_x = margin + column_width * level + 43
        label(caption_x, 1307, title, "serif", 43)
        label(caption_x, 1367, description, "sans", 29, MUTED)

    draw.line((margin, 1435, width - margin, 1435), fill=RULE, width=2)
    label(margin, 1464, "Планы мебели — листы 14 и 15. Лестница показана по проекту. Монтаж предстоит.",
          "sans", 26, MUTED)
    # The camera is orthographic. Only an in-plane horizontal distance uses this bar.
    pixels_per_metre = raw[0].width / VIEW_WIDTH_M * scale
    right, y = width - margin, 1498
    start = right - round(2 * pixels_per_metre)
    draw.line((start, y, right, y), fill=ACCENT, width=3)
    for metre in range(3):
        x = round(start + pixels_per_metre * metre)
        draw.line((x, y - 5, x, y + 5), fill=ACCENT, width=3)
    label(start - 12, y, "0", "sans", 26, MUTED, "rm")
    label(right + 1, y - 13, "2 м", "sans", 26, MUTED, "rb")
    label(start - 48, y, "По горизонтали вида", "sans", 23, MUTED, "rm")
    return board.convert("RGB")


def write_outputs(board, output):
    output.mkdir(parents=True, exist_ok=True)
    # Ordinary sibling files inherit the destination's access rules. Moving files
    # out of a private TemporaryDirectory would preserve its restrictive Windows ACL.
    prefix = f".overview-{uuid4().hex}-"
    png, jpeg = (output / (prefix + name) for name in ("levels.png", "levels.jpg"))
    try:
        board.save(png, optimize=True)
        gallery_size = (1740, round(board.height * 1740 / board.width))
        board.resize(gallery_size, Image.Resampling.LANCZOS).save(
            jpeg, quality=89, optimize=True, progressive=True, subsampling=0,
        )
        for asset, name in ((png, "levels.png"), (jpeg, "levels.jpg")):
            print(asset.replace(output / name).resolve())
    finally:
        png.unlink(missing_ok=True)
        jpeg.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--blender", default="blender", help="Blender executable or path")
    parser.add_argument("--scene", type=Path, default=MODEL_ROOT / "Передача" / "Интерьер и камеры.blend")
    parser.add_argument("--output", type=Path, default=MODEL_ROOT / "assets" / "overview",
                        help="directory for levels.png and levels.jpg")
    parser.add_argument("--font-dir", type=Path, help="optional directory containing Georgia/Segoe or fallback fonts")
    parser.add_argument("--size", type=int, default=1700, help="square render size for each floor")
    parser.add_argument("--samples", type=int, default=80)
    parser.add_argument("--cpu", action="store_true", help="use CPU instead of an available GPU")
    args = parser.parse_args()
    if not args.scene.is_file():
        parser.error(f"Cannot find the editable scene: {args.scene}")
    if args.size <= 0 or args.samples <= 0:
        parser.error("--size and --samples must be positive")
    with tempfile.TemporaryDirectory(prefix="apartment-overview-") as working:
        floors = [render_level(args, level, Path(working)) for level in range(2)]
    write_outputs(make_board(floors, args.font_dir), args.output)


if __name__ == "__main__":
    main()
