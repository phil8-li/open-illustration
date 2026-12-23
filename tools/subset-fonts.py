#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = [
#   "fonttools==4.69.1",
#   "brotli==1.2.1",
# ]
# ///
"""
Subset self-hosted site fonts to ASCII plus every glyph used by the site pages
and data files, and restrict Inter Variable's weight axis to 400..700 while
preserving optical sizing (opsz) and OpenType features.

Run by hand from the repository root:
  uv run tools/subset-fonts.py
"""

from __future__ import annotations

import argparse
import io
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

REPO_ROOT = Path(__file__).resolve().parent.parent

TEXT_SOURCES = (
    "index.html",
    "compare/index.html",
    "animation/lab.html",
    "site/styles.css",
    "site/app.js",
    "styles/command-space-ink/catalog.json",
    "animation/manifest.json",
    "tools/entity.json",
)

BASE_CODEPOINTS = set(range(0x20, 0x7F)) | {
    0x00A0,  # NBSP
    0x00A9,  # ©
    0x00B7,  # ·
    0x00D7,  # ×
    0x2013,  # –
    0x2014,  # —
    0x2018,  # ‘
    0x2019,  # ’
    0x201C,  # “
    0x201D,  # ”
    0x2022,  # •
    0x2026,  # …
    0x2190,  # ←
    0x2192,  # →
    0x2193,  # ↓
    0x2197,  # ↗
    0x2212,  # −
}

LAYOUT_FEATURES = [
    "kern",
    "calt",
    "ccmp",
    "mark",
    "tnum",
    "locl",
    "cv11",
    "ss01",
]


def collect_codepoints(repo_root: Path) -> set[int]:
    codepoints = set(BASE_CODEPOINTS)
    for rel in TEXT_SOURCES:
        path = repo_root / rel
        if not path.is_file():
            continue
        text = path.read_text(encoding="utf-8")
        for ch in text:
            cp = ord(ch)
            if cp >= 0x20:
                codepoints.add(cp)
    return codepoints


def load_uncompressed(path: Path) -> TTFont:
    font = TTFont(path, lazy=False)
    for tag in list(font.keys()):
        _ = font[tag]
    buf = io.BytesIO()
    font.flavor = None
    font.save(buf)
    buf.seek(0)
    return TTFont(buf, lazy=False)


def assert_no_reserved_font_name(font: TTFont, label: str) -> None:
    if "name" not in font:
        return
    for rec in font["name"].names:
        text = rec.toUnicode()
        if "reserved font name" in text.lower():
            raise RuntimeError(f"{label} declares a Reserved Font Name: {text}")


def subset_font(
    src_path: Path,
    codepoints: set[int],
    features: list[str],
    axis_limits: dict[str, tuple[float, float] | float] | None = None,
) -> bytes:
    font = load_uncompressed(src_path)
    assert_no_reserved_font_name(font, src_path.name)

    options = subset.Options()
    options.layout_features = list(features)
    options.name_IDs = ["*"]
    options.notdef_outline = True
    options.recalc_timestamp = False

    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=sorted(codepoints))
    subsetter.subset(font)

    if axis_limits:
        buf = io.BytesIO()
        font.flavor = None
        font.save(buf)
        buf.seek(0)
        font = instancer.instantiateVariableFont(TTFont(buf, lazy=False), axis_limits)

    out = io.BytesIO()
    font.flavor = "woff2"
    font.save(out)
    return out.getvalue()


def main() -> None:
    parser = argparse.ArgumentParser(description="Subset site fonts in place.")
    parser.add_argument(
        "--source-dir",
        type=Path,
        default=REPO_ROOT / "site" / "fonts",
        help="Directory containing source woff2 files (default: site/fonts).",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=REPO_ROOT / "site" / "fonts",
        help="Directory to write subset woff2 files (default: site/fonts).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Measure output byte counts without writing files.",
    )
    args = parser.parse_args()

    codepoints = collect_codepoints(REPO_ROOT)
    jobs = [
        ("InterVariable-latin.woff2", {"wght": (400, 700)}),
        ("InstrumentSans-latin.woff2", None),
    ]

    total_before = 0
    total_after = 0
    for filename, axis_limits in jobs:
        src = args.source_dir / filename
        dst = args.out_dir / filename
        before_bytes = src.stat().st_size
        out_bytes = subset_font(src, codepoints, LAYOUT_FEATURES, axis_limits)
        after_bytes = len(out_bytes)
        total_before += before_bytes
        total_after += after_bytes
        if not args.dry_run:
            dst.parent.mkdir(parents=True, exist_ok=True)
            dst.write_bytes(out_bytes)
        print(
            f"{filename}: {before_bytes} -> {after_bytes} bytes ({after_bytes - before_bytes:+d})"
        )

    print(
        f"Total ({len(codepoints)} codepoints): {total_before} -> {total_after} bytes "
        f"({total_after - total_before:+d}, {100.0 * (total_before - total_after) / total_before:.1f}% smaller)"
    )


if __name__ == "__main__":
    main()
