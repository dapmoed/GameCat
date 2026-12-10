# /// script
# requires-python = ">=3.10"
# dependencies = ["Pillow>=10,<14"]
# ///
"""Нарезка листов находок в пакет арта: 45 силуэтов, по 15 на комнату.

Скрипт ждёт три исходных листа в `art/redesign/source/`:

- `finds-kitchen.png` — 5 колонок × 3 ряда, кухня;
- `finds-pantry.png` — 5 колонок × 3 ряда, кладовая;
- `finds-attic.png` — 5 колонок × 3 ряда, чердак.

Порядок объектов в листе — как в `src/config/items.ts`: первые пятнадцать
находок кухни, потом кладовой, потом чердака. Названия и виды берутся из
того же файла конфигурации, поэтому арт и игра не разойдутся.

Команда: `uv run art/redesign/build_finds.py`.
"""
import json
import re
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build  # noqa: E402  — помощники нарезки из основного скрипта

# Сила подкраски находки под комнату: чем больше, тем труднее её заметить.
FIND_BLEND = 0.72

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "source"
CONFIG = ROOT.parent.parent / "src" / "config" / "items.ts"

# Виды находок из конфигурации игры: (вид, название, комната).
FIND_RE = re.compile(
    r"\{ kind: '(?P<kind>[a-z]+-[a-z]+)', name: '(?P<name>[^']+)', room: '(?P<room>[a-z]+)'"
)


def finds():
    """Список находок из конфигурации игры, в порядке листов."""
    text = CONFIG.read_text()
    return [
        (match.group("kind"), match.group("name"), match.group("room"))
        for match in FIND_RE.finditer(text)
    ]


def main():
    entries = []
    for room in ("kitchen", "pantry", "attic"):
        source = SOURCE / f"finds-{room}.png"
        if not source.exists():
            raise SystemExit(f"Нет листа находок: {source}")
        room_finds = [item for item in finds() if item[2] == room]
        cells = list(build.slice_sheet(f"finds-{room}", 5, 3))
        if len(cells) != 15:
            raise SystemExit(f"В листе {room} нашлось {len(cells)} объектов вместо пятнадцати")
        for (kind, name, _), cell in zip(room_finds, cells):
            image = build.sprite(cell, (24, 24), (18, 18), (12, 12), 15)
            filename = f"sprites/finds/{kind}"
            base = build.export(image, f"{filename}.png", (12, 12), f"source/finds-{room}.png")
            outline = build.export(
                build.outline_sprite(image), f"{filename}-outline.png", (12, 12),
                f"source/finds-{room}.png")
            # Вариант под комнату: вещь подкрашивается в её цвета и не вылезает
            # из обстановки — иначе находку видно сразу.
            tinted = build.tinted(image, build.ROOMS[room][3], FIND_BLEND)
            variant = build.export(
                tinted, f"{filename}-{room}.png", (12, 12), f"source/finds-{room}.png")
            entries.append({**base, "id": kind, "name": name, "room": room,
                            "variant": variant, "outline": outline})

    manifest_path = ROOT / "manifest.json"
    manifest = json.loads(manifest_path.read_text())
    manifest["finds"] = entries
    sources = {item["png"]: item for item in manifest.get("sources", [])}
    for path in sorted(SOURCE.glob("finds-*.png")):
        import hashlib
        sources[f"source/{path.name}"] = {
            "png": f"source/{path.name}",
            "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        }
    manifest["sources"] = [sources[key] for key in sorted(sources)]
    build.verify(manifest)
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
    print(f"Находок нарезано: {len(entries)}")


if __name__ == "__main__":
    main()
