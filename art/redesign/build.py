# /// script
# requires-python = ">=3.10"
# dependencies = ["Pillow>=10,<14"]
# ///
"""Slice the approved source sheets and rebuild the GameCat art report."""

import hashlib
import json
import math
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "source"
SIZE = (270, 480)

CATS = {
    "kitten": ("Котёнок", "Большие глаза, короткий хвост и маленький платок.", 39),
    "teen": ("Подросток", "Длинные лапы, кольцом поднятый хвост и треугольный платок.", 47),
    "adult": ("Взрослый кот", "Широкая грудь, крупные полосы и латунная брошь.", 53),
    "senior": ("Пожилой кот", "Седая морда, длинные усы и плетёный платок.", 56),
}
POSES = {
    "sit": "Покой",
    "pounce": "Бросок",
    "bite": "Укус",
    "yell": "Мяу",
    "laser": "Лазерный взгляд",
    "hurt": "Отдача от удара",
    "sad": "Поражение",
}
ENEMIES = {
    "mouse": ("Мышь", "Серая шерсть, розовые уши и тонкий хвост.", 23),
    "cockroach": ("Таракан", "Медный панцирь, длинные усы и шесть лап.", 27),
    "poisonMouse": ("Ядовитая мышь", "Горбатый силуэт, лаймовые глаза и светлый череп.", 25),
    "poisonCockroach": ("Ядовитый таракан", "Тёмно-зелёные крылья и череп на панцире.", 28),
    "boostMouse": ("Мышь-разгон", "Вытянутый силуэт в рывке, прижатые уши и молния.", 26),
    "fullCockroach": ("Таракан-сытость", "Синий панцирь с тремя голубыми полосами.", 28),
    "goldMouse": ("Золотая мышь", "Латунная шерсть, круглые уши и ромбовидные искры.", 27),
    "rat": ("Крыса-босс", "Дымчато-сливовая шерсть, шрам, рваное ухо и тяжёлый хвост.", 49),
}
ITEMS = {
    "fish": ("Рыбка", ("kitchen",)),
    "milk": ("Молоко", ("kitchen",)),
    "catnip": ("Кошачья мята", ("kitchen", "attic")),
    "vitamin": ("Витаминка", ("kitchen", "pantry")),
    "cheese": ("Сыр", ("pantry",)),
    "driedFish": ("Сушёная рыбка", ("pantry",)),
    "valerian": ("Валерьянка", ("pantry", "attic")),
    "sausage": ("Колбаса", ("attic",)),
    "sourCream": ("Сметана", ("attic",)),
}
ROOMS = {
    "kitchen": (
        "Кухня", "Волны 1–5",
        "Утренний свет и приглушённый нефритовый пол. По краям раковина с посудой, "
        "плита с чайником, холодильник, специи, зелень и корзины.",
        (104, 151, 129),
    ),
    "pantry": (
        "Кладовая", "Волны 6–10",
        "Серо-синий каменный пол и медовые деревянные полки. Банки, мешки, ящики, "
        "бочки и хозяйственные мелочи собираются в углах и у стен.",
        (104, 116, 144),
    ),
    "attic": (
        "Чердак", "Волны 11–15",
        "Старая доска в сливовых тенях. В лунном свете видны сундук, письма, коробки, "
        "ткани, игрушки и швейные принадлежности.",
        (122, 91, 94),
    ),
}

# Delimiters follow the transparent gutters of the approved atlas.
ATLAS_CUTS = {
    "characters": ([0, 390, 715, 1086], [[0, 350, 706, 1064, 1448]] * 3),
}


def cuts(weights, count):
    """Find alpha gutters near equal cell boundaries."""
    bounds = [0]
    for cell in range(1, count):
        middle = len(weights) * cell / count
        tolerance = len(weights) / count * 0.26
        candidates = range(int(middle - tolerance), int(middle + tolerance) + 1)
        bounds.append(min(candidates, key=lambda x: (weights[x], abs(x - middle))))
    return [*bounds, len(weights)]


def slice_sheet(name, columns, rows):
    image = Image.open(SOURCE / f"{name}.png").convert("RGBA")
    mask = image.getchannel("A").point(lambda value: 255 if value >= 128 else 0)
    if mask.getextrema() != (0, 255):
        raise ValueError(f"{name} must have an alpha channel with empty gutters")
    if name in ATLAS_CUTS:
        ys, x_rows = ATLAS_CUTS[name]
    else:
        ys = cuts(list(mask.resize((1, mask.height), Image.Resampling.BOX).getdata()), rows)
        x_rows = [
            cuts(list(mask.crop((0, top, mask.width, bottom))
                      .resize((mask.width, 1), Image.Resampling.BOX).getdata()), columns)
            for top, bottom in zip(ys, ys[1:])
        ]
    for top, bottom, xs in zip(ys, ys[1:], x_rows):
        for left, right in zip(xs, xs[1:]):
            cell = image.crop((left, top, right, bottom))
            box = mask.crop((left, top, right, bottom)).getbbox()
            if box is None or min(box[2] - box[0], box[3] - box[1]) < 22:
                raise ValueError(f"{name} missing sprite in cell {(left, top, right, bottom)}")
            yield cell.crop(box)


def sprite(cell, canvas_size, extent, pivot, colors, *, feet_anchor=False):
    max_width, max_height = extent
    ratio = min(max_width / cell.width, max_height / cell.height)
    size = (round(cell.width * ratio), round(cell.height * ratio))
    fitted = cell.resize(size, Image.Resampling.BOX)
    alpha = fitted.getchannel("A").point(lambda value: 255 if value >= 128 else 0)
    # Quantize only opaque colors so transparent padding does not consume the palette.
    rgb = fitted.convert("RGB")
    samples = [color for color, opacity in zip(rgb.getdata(), alpha.getdata()) if opacity]
    swatch = Image.new("RGB", (len(samples), 1))
    swatch.putdata(samples)
    palette = swatch.quantize(colors=colors, dither=Image.Dither.NONE)
    clean = rgb.quantize(palette=palette, dither=Image.Dither.NONE).convert("RGBA")
    clean.putalpha(alpha)
    clean = clean.crop(alpha.getbbox())
    frame = Image.new("RGBA", canvas_size)
    x = pivot[0] - clean.width // 2
    y = pivot[1] - (clean.height if feet_anchor else clean.height // 2)
    frame.paste(clean, (x, y), clean.getchannel("A"))
    return frame


def save(image, filename):
    path = ROOT / filename
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, optimize=True)
    return filename


def export(image, filename, pivot, source):
    path = save(image, filename)
    bbox = image.convert("RGBA").getchannel("A").getbbox()
    if not bbox:
        raise ValueError(f"Empty asset: {filename}")
    if pivot != (0, 0):
        alpha = image.getchannel("A")
        if set(alpha.getdata()) != {0, 255}:
            raise ValueError(f"Missing alpha or soft edge: {filename}")
        if not (0 < bbox[0] < bbox[2] < image.width and 0 < bbox[1] < bbox[3] < image.height):
            raise ValueError(f"Sprite touches cell edge: {filename} {bbox}")
    return {
        "png": path, "size": list(image.size), "pivot": list(pivot), "contentBox": list(bbox),
        "source": source, "technical_checks_passed": True,
    }


def outline_sprite(image):
    """One opaque art pixel along the alpha silhouette."""
    alpha = image.getchannel("A")
    outline = Image.new("RGBA", image.size)
    for y in range(1, image.height - 1):
        for x in range(1, image.width - 1):
            if alpha.getpixel((x, y)):
                continue
            if any(alpha.getpixel(point) for point in
                   ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))):
                outline.putpixel((x, y), (231, 210, 163, 255))
    return outline


def furniture_items():
    source = "source/furniture-items.png"
    sheet = Image.open(ROOT / source).convert("RGBA")
    names = {
        "plate": "Тарелка", "cup": "Кружка", "jar": "Банка",
        "sack": "Мешочек", "box": "Коробка", "spool": "Катушка",
    }
    size = 24
    if sheet.size != (size * len(names), size):
        raise ValueError(f"Unexpected furniture item sheet size: {sheet.size}")
    entries = []
    for index, (key, name) in enumerate(names.items()):
        image = sheet.crop((index * size, 0, (index + 1) * size, size))
        filename = f"sprites/furniture-items/{key}"
        base = export(image, f"{filename}.png", (12, 12), source)
        outline = export(outline_sprite(image), f"{filename}-outline.png", (12, 12), source)
        entries.append({**base, "id": key, "name": name, "outline": outline})
    return entries


def tinted(image, color, blend=0.56):
    """Подкрасить картинку под цвета комнаты.

    Сила подкраски задаётся `blend`: чем она больше, тем сильнее вещь
    теряется в обстановке. Для предметов еды хватает половины, для спрятанных
    находок нужно больше.
    """
    rgb = image.convert("RGB")
    # Blend toward room colors while keeping highlights and the silhouette.
    gray = ImageOps.grayscale(rgb)
    palette = ImageOps.colorize(gray, tuple(int(c * 0.52) for c in color),
                               tuple(round(c + (255 - c) * 0.41) for c in color))
    mixed = Image.blend(rgb, palette, blend).convert("RGBA")
    alpha = image.getchannel("A")
    return Image.composite(mixed, Image.new("RGBA", image.size), alpha)


# How different the room and the same room without furniture may be before the
# pixel is treated as furniture.
PROPS_THRESHOLD = 60

# The smallest piece of furniture that is kept: seams of the floor tiles and
# single pixels are noise.
PROPS_MIN_AREA = 40


def furniture_pixels(room_image, empty_image):
    """Pixels of the furniture: where the room differs from the same room without furniture."""
    width, height = room_image.size
    room = room_image.convert("RGB").load()
    empty = empty_image.convert("RGB").resize((width, height), Image.Resampling.BOX).load()

    raw = bytearray(width * height)
    for y in range(height):
        for x in range(width):
            r1, g1, b1 = room[x, y]
            r2, g2, b2 = empty[x, y]
            if math.hypot(r1 - r2, g1 - g2, b1 - b2) > PROPS_THRESHOLD:
                raw[y * width + x] = 1

    # Furniture has a body: thin seams and single pixels are noise of the floor.
    solid = bytearray(width * height)
    for y in range(height):
        for x in range(width):
            if not raw[y * width + x]:
                continue
            neighbours = 0
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < width and 0 <= ny < height and raw[ny * width + nx]:
                        neighbours += 1
            if neighbours >= 5:
                solid[y * width + x] = 1

    # Small crumbs of the difference are dropped as well.
    clean = bytearray(width * height)
    for y in range(height):
        for x in range(width):
            if not solid[y * width + x]:
                continue
            neighbours = 0
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if dx == 0 and dy == 0:
                        continue
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < width and 0 <= ny < height and solid[ny * width + nx]:
                        neighbours += 1
            if neighbours >= 3:
                clean[y * width + x] = 1

    # Only whole pieces of furniture are left.
    seen = bytearray(width * height)
    props = bytearray(width * height)
    for y in range(height):
        for x in range(width):
            start = y * width + x
            if not clean[start] or seen[start]:
                continue
            stack = [start]
            area = []
            seen[start] = 1
            while stack:
                index = stack.pop()
                area.append(index)
                cx, cy = index % width, index // width
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = cx + dx, cy + dy
                    if not (0 <= nx < width and 0 <= ny < height):
                        continue
                    nxt = ny * width + nx
                    if not clean[nxt] or seen[nxt]:
                        continue
                    seen[nxt] = 1
                    stack.append(nxt)
            if len(area) < PROPS_MIN_AREA:
                continue
            for index in area:
                props[index] = 1
    return props


def furniture_layer(room_image, empty_image):
    """Layer of the furniture around the perimeter: the room with the floor cut out."""
    width, height = room_image.size
    props = furniture_pixels(room_image, empty_image)
    room = room_image.convert("RGB").load()
    layer = Image.new("RGBA", (width, height))
    out = layer.load()
    # The floor color under the transparent pixels keeps the palette small.
    floor_color = room[width // 2, height // 2]
    for y in range(height):
        for x in range(width):
            if props[y * width + x]:
                out[x, y] = (*room[x, y], 255)
            else:
                out[x, y] = (*floor_color, 0)
    return layer


DECOYS = {
    "kitchen": {
        "stain": ("Пятно", ["..111...", ".112211.", "11222111", ".11111..", "...1...."]),
        "crumbs": ("Крошки", ["........", ".2..1...", ".12...1.", "...1.221", ".....11."]),
        "shadow": ("Тень", ["..1111..", ".111111.", "11111111", ".111111.", "...111.."]),
    },
    "pantry": {
        "crack": ("Трещина", ["1.......", ".1......", "..11....", "..1.11..", ".....11.", ".......1"]),
        "pebbles": ("Камешки", ["........", "..22....", ".2111...", "..11..2.", ".....21."]),
        "dust": ("Пыль", ["...22...", ".22..2..", ".222222.", "...222..", "......2."]),
    },
    "attic": {
        "knot": ("Сучок", ["..111...", ".1..11..", "11.1.11.", ".1...11.", "..111..."]),
        "stain": ("Старое пятно", ["...11...", ".11221..", "1112211.", ".11111.1", "...1...."]),
        "dust": ("Пыль", [".....2..", ".2.22...", "..2222..", "..22222.", ".......2"]),
    },
}


def pixel_pattern(pattern, colors, size=(16, 16)):
    image = Image.new("RGBA", size)
    left = (size[0] - max(map(len, pattern))) // 2
    top = (size[1] - len(pattern)) // 2
    for y, row in enumerate(pattern):
        for x, code in enumerate(row):
            if code in colors:
                image.putpixel((left + x, top + y), (*colors[code], 255))
    return image


def atlas(files, columns, filename):
    images = [Image.open(ROOT / item["png"]) for item in files]
    width = max(image.width for image in images)
    height = max(image.height for image in images)
    rows = (len(images) + columns - 1) // columns
    output = Image.new("RGBA", (columns * width, rows * height))
    for index, (image, asset) in enumerate(zip(images, files)):
        x = index % columns * width + (width - image.width) // 2
        y = index // columns * height + (height - image.height) // 2
        output.paste(image, (x, y))
        asset["atlas"] = {"png": filename, "rect": [x, y, image.width, image.height]}
    return save(output, filename)


def scene(room, cat, props, fauna, decoys):
    image = Image.open(ROOT / room["png"]).convert("RGBA")

    def place(asset, x, y, flip=False):
        layer = Image.open(ROOT / asset["png"]).convert("RGBA")
        px, py = asset["pivot"]
        if flip:
            layer = ImageOps.mirror(layer)
            px = layer.width - px
        image.alpha_composite(layer, (x - px, y - py))

    for decoy, point in zip(decoys, [(90, 177), (155, 318), (91, 370)]):
        place(decoy, *point)
    for prop, point in zip(props, [(74, 144), (190, 132), (178, 307), (106, 329)]):
        place(prop, *point)
    place(cat, 135, 258)
    for enemy, point, flip in zip(fauna, [(67, 222), (195, 220), (102, 283), (149, 365)],
                                  [False, True, False, True]):
        place(enemy, *point, flip=flip)
    return save(image.convert("RGB"), f'preview/{room["id"]}-scene.png')


def verify(manifest):
    assets = [f for character in (*manifest["cats"], *manifest["enemies"]) for f in character["frames"]]
    assets += [*manifest["items"], *manifest["extras"], *manifest["rooms"]]
    assets += [frame for item in manifest["items"] for frame in item["variants"]]
    assets += [frame for item in manifest["furnitureItems"] for frame in (item, item["outline"])]
    for find in manifest.get("finds", []):
        assets += [find, find["outline"]]
        # Вариант находки под комнату проверяется как обычный ассет.
        if find.get("variant"):
            assets.append(find["variant"])
    assets += [frame for room in manifest["rooms"] for frame in room["decoys"]]
    assets += [room["props"] for room in manifest["rooms"]]
    results = []
    seen = set()
    distinct_frames = set()
    for asset in assets:
        filename = asset["png"]
        if filename in seen:
            raise ValueError(f"Duplicate manifest path: {filename}")
        seen.add(filename)
        path = ROOT / filename
        image = Image.open(path)
        image.verify()
        image = Image.open(path)
        if image.format != "PNG" or list(image.size) != asset["size"]:
            raise ValueError(f"Invalid PNG size or format: {filename}")
        is_room = asset["pivot"] == [0, 0]
        is_props = "props" in filename
        if not is_room and (image.mode != "RGBA" or set(image.getchannel("A").getdata()) != {0, 255}):
            raise ValueError(f"Invalid transparency: {filename}")
        limit = 97 if is_props else (96 if is_room else 39)
        if image.getcolors(limit) is None:
            raise ValueError(f"Color limit exceeded: {filename}")
        if filename.startswith(("sprites/cats/", "sprites/enemies/")):
            fingerprint = hashlib.sha256(image.tobytes()).hexdigest()
            if fingerprint in distinct_frames:
                raise ValueError(f"Duplicate character frame: {filename}")
            distinct_frames.add(fingerprint)
        if "atlas" in asset:
            entry = asset["atlas"]
            x, y, width, height = entry["rect"]
            sheet = Image.open(ROOT / entry["png"])
            if sheet.crop((x, y, x + width, y + height)).tobytes() != image.tobytes():
                raise ValueError(f"Frame does not match atlas: {filename}")
        if is_room and "scene" in asset and Image.open(ROOT / asset["scene"]).size != SIZE:
            raise ValueError(f"Invalid scene size: {filename}")
        results.append({"png": filename, "bytes": path.stat().st_size, "checks_passed": True})
    (ROOT / "verification.json").write_text(json.dumps({
        "assets": len(results), "characterFrames": len(distinct_frames), "results": results,
    }, ensure_ascii=False, indent=2) + "\n")
    print(f"Verified {len(results)} PNG assets and {len(distinct_frames)} distinct character frames")


def build():
    chars = list(slice_sheet("characters", 4, 3))
    items = list(slice_sheet("items", 4, 3))
    stuns = list(slice_sheet("stun", 4, 2))
    manifest = {
        "name": "GameCat — новое художественное оформление",
        "logicalSize": list(SIZE), "filter": "nearest",
        "provenance": "Сгенерировано встроенным OpenAI ImageGen для GameCat. "
                      "Подготовка кадров и обманок выполнена локально. "
                      "Вещи на мебели нарисованы для GameCat на пиксельной сетке. "
                      "Сторонние спрайты и готовые наборы не использовались.",
        "cats": [], "enemies": [], "items": [], "extras": [], "rooms": [],
    }

    for index, (key, (name, description, extent)) in enumerate(CATS.items()):
        art = [chars[index], *slice_sheet(f"{key}Poses", 3, 2)]
        frames = []
        for crop, (pose, label) in zip(art, POSES.items(), strict=True):
            width = extent + 4 if pose in ("pounce", "bite") else extent
            image = sprite(crop, (64, 64), (width, extent), (32, 60), 38, feet_anchor=True)
            source = "characters" if pose == "sit" else f"{key}Poses"
            frame = export(image, f"sprites/cats/{key}-{pose}.png", (32, 60), f"source/{source}.png")
            frames.append({**frame, "id": pose, "name": label})
        atlas(frames, len(POSES), f"sheets/cat-{key}.png")
        manifest["cats"].append({"id": key, "name": name, "description": description, "frames": frames})

    for index, (key, (name, description, extent)) in enumerate(ENEMIES.items()):
        size = (56, 52) if key == "rat" else (36, 32)
        pivot = (size[0] // 2, size[1] // 2)
        frames = []
        for pose, label, crop, source in (
            ("active", "Активен", chars[4 + index], "characters"),
            ("stunned", "Оглушён", stuns[index], "stun"),
        ):
            image = sprite(crop, size, (extent, extent), pivot, 32)
            frame = export(image, f"sprites/enemies/{key}-{pose}.png", pivot, f"source/{source}.png")
            frames.append({**frame, "id": pose, "name": label})
        manifest["enemies"].append({"id": key, "name": name, "description": description, "frames": frames})
    atlas([f for enemy in manifest["enemies"] for f in enemy["frames"]], 2, "sheets/enemies.png")

    for index, (key, (name, rooms)) in enumerate(ITEMS.items()):
        image = sprite(items[index], (24, 24), (18, 18), (12, 12), 15)
        base = export(image, f"sprites/items/{key}.png", (12, 12), "source/items.png")
        variants = []
        for room in rooms:
            recolored = tinted(image, ROOMS[room][3])
            asset = export(recolored, f"sprites/items/{key}-{room}.png", (12, 12), base["png"])
            variants.append({**asset, "id": room, "name": ROOMS[room][0]})
        manifest["items"].append({**base, "id": key, "name": name, "variants": variants})
    atlas(manifest["items"], 3, "sheets/items.png")

    manifest["furnitureItems"] = furniture_items()

    extras = [
        ("yarn", "Клубок", items[9]),
        ("skull", "Знак яда", items[10]),
        ("bolt", "Знак разгона", items[11]),
    ]
    for key, name, crop in extras:
        image = sprite(crop, (24, 24), (18, 18), (12, 12), 15)
        asset = export(image, f"sprites/extras/{key}.png", (12, 12), "source/items.png")
        manifest["extras"].append({**asset, "name": name})

    markers = {
        "stun-stars": ("Звёзды оглушения", [".1.......1.", "121..1..121", ".1..121..1.", ".....1....."]),
        "item-glint": ("Блик находки", ["..1..", "..1..", "11211", "..1..", "..1.."]),
    }
    for key, (name, pattern) in markers.items():
        image = pixel_pattern(pattern, {"1": (240, 182, 89), "2": (255, 246, 202)})
        asset = export(image, f"sprites/extras/{key}.png", (8, 8), "build.py")
        manifest["extras"].append({**asset, "name": name})

    rosters = [
        ["mouse", "cockroach", "poisonMouse", "boostMouse"],
        ["poisonCockroach", "fullCockroach", "goldMouse", "mouse"],
        ["fullCockroach", "poisonMouse", "goldMouse", "rat"],
    ]
    enemies = {enemy["id"]: enemy["frames"][0] for enemy in manifest["enemies"]}
    for index, (key, (name, waves, description, tone)) in enumerate(ROOMS.items()):
        image = Image.open(SOURCE / f"{key}.png").convert("RGB")
        image = image.resize(SIZE, Image.Resampling.BOX).quantize(colors=96, dither=Image.Dither.NONE)
        asset = export(image, f"rooms/{key}.png", (0, 0), f"source/{key}.png")
        # Layer of the furniture around the perimeter: the same room with the floor
        # cut out. It is drawn over the floor and over the enemies, so an enemy
        # coming out from under the furniture stays behind it.
        source_props = SOURCE / f"{key}-props.png"
        if source_props.exists():
            furniture = Image.open(source_props).convert("RGBA")
            if furniture.size != SIZE:
                furniture = furniture.resize(SIZE, Image.Resampling.BOX)
        else:
            empty = Image.open(SOURCE / f"{key}-floor.png")
            furniture = furniture_layer(image, empty)
        props_asset = export(furniture, f"rooms/{key}-props.png", (0, 0),
                             f"source/{key}-props.png" if source_props.exists() else "build.py")
        room = {**asset, "id": key, "name": name, "waves": waves, "description": description,
                "props": props_asset}
        decoys = []
        for decoy, (label, pattern) in DECOYS[key].items():
            colors = {"1": tuple(round(c * 0.83) for c in tone),
                      "2": tuple(round(c * 1.16) for c in tone)}
            image = pixel_pattern(pattern, colors)
            asset = export(image, f"sprites/decoys/{key}-{decoy}.png", (8, 8), "build.py")
            decoys.append({**asset, "name": label})
        props = [v for item in manifest["items"] for v in item["variants"] if v["id"] == key]
        room["scene"] = scene(room, manifest["cats"][[0, 2, 3][index]]["frames"][0], props,
                              [enemies[e] for e in rosters[index]], decoys)
        room["decoys"] = decoys
        manifest["rooms"].append(room)

    manifest["sources"] = [
        {"png": f"source/{path.name}", "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
        for path in sorted(SOURCE.glob("*.png"))
    ]
    verify(manifest)
    (ROOT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
    template = (ROOT / "report.template.html").read_text()
    (ROOT / "report.html").write_text(template.replace("/* ASSET_MANIFEST */", json.dumps(manifest, ensure_ascii=False)))


if __name__ == "__main__":
    build()
