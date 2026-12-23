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

Original un-subsetted full-Latin woff2 files live in git at commit
9844aca3d18df6f3b0fd629c55b59c9b1e354e3a (`site/fonts/InterVariable-latin.woff2`
and `site/fonts/InstrumentSans-latin.woff2`). Extract them before adding new
glyphs to the site:

  mkdir -p .font-src
  git show 9844aca3d18df6f3b0fd629c55b59c9b1e354e3a:site/fonts/InterVariable-latin.woff2 > .font-src/InterVariable-latin.woff2
  git show 9844aca3d18df6f3b0fd629c55b59c9b1e354e3a:site/fonts/InstrumentSans-latin.woff2 > .font-src/InstrumentSans-latin.woff2
  uv run tools/subset-fonts.py --source-dir .font-src

Run by hand from the repository root:
  uv run tools/subset-fonts.py --source-dir .font-src
"""

from __future__ import annotations

import argparse
import io
import sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

REPO_ROOT = Path(__file__).resolve().parent.parent
ORIGINAL_FONTS_COMMIT = "9844aca3d18df6f3b0fd629c55b59c9b1e354e3a"

# Glyphs present in site source files that were absent even from the original
# full-Latin source fonts at ORIGINAL_FONTS_COMMIT (they fall back to Inter or
# system fonts). Every other codepoint found on the site must exist in the
# source font, or subsetting fails loudly instead of silently dropping glyphs.
KNOWN_UNSUPPORTED_BY_FONT: dict[str, frozenset[int]] = {
    "InterVariable-latin.woff2": frozenset({0x03B6}),
    "InstrumentSans-latin.woff2": frozenset({0x03B6, 0x2190, 0x2192, 0x2197}),
}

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
    font = TTFont(path, lazy=False, recalcTimestamp=False)
    for tag in list(font.keys()):
        _ = font[tag]
    buf = io.BytesIO()
    font.flavor = None
    font.save(buf)
    buf.seek(0)
    return TTFont(buf, lazy=False, recalcTimestamp=False)


def assert_no_reserved_font_name(font: TTFont, label: str) -> None:
    if "name" not in font:
        return
    for rec in font["name"].names:
        text = rec.toUnicode()
        if "reserved font name" in text.lower():
            raise RuntimeError(f"{label} declares a Reserved Font Name: {text}")


def assert_codepoints_present(font: TTFont, label: str, codepoints: set[int]) -> None:
    cmap = set((font.getBestCmap() or {}).keys())
    allowed = KNOWN_UNSUPPORTED_BY_FONT.get(label, frozenset())
    missing = sorted((codepoints - allowed) - cmap)
    if missing:
        formatted = ", ".join(f"U+{cp:04X} ({chr(cp)!r})" for cp in missing)
        raise RuntimeError(
            f"{label} is missing {len(missing)} required codepoint(s): {formatted}. "
            f"site/fonts/ holds already-subsetted files; extract the original full-Latin "
            f"woff2 files from commit {ORIGINAL_FONTS_COMMIT} and pass --source-dir <dir>."
        )


def subset_font(
    src_path: Path,
    codepoints: set[int],
    features: list[str],
    axis_limits: dict[str, tuple[float, float] | float] | None = None,
) -> bytes:
    font = load_uncompressed(src_path)
    assert_no_reserved_font_name(font, src_path.name)
    assert_codepoints_present(font, src_path.name, codepoints)

    orig_created = font["head"].created
    orig_modified = font["head"].modified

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
        font["head"].created = orig_created
        font["head"].modified = orig_modified
        font.save(buf)
        buf.seek(0)
        font = instancer.instantiateVariableFont(
            TTFont(buf, lazy=False, recalcTimestamp=False), axis_limits
        )

    font["head"].created = orig_created
    font["head"].modified = orig_modified
    out = io.BytesIO()
    font.flavor = "woff2"
    font.save(out)
    return out.getvalue()


def main() -> None:
    parser = argparse.ArgumentParser(
        description=(
            "Subset site fonts deterministically. Extract original full-Latin "
            f"woff2 files from commit {ORIGINAL_FONTS_COMMIT} when adding new glyphs."
        )
    )
    parser.add_argument(
        "--source-dir",
        type=Path,
        default=REPO_ROOT / "site" / "fonts",
        help=(
            "Directory containing source woff2 files (default: site/fonts; "
            f"pass originals from commit {ORIGINAL_FONTS_COMMIT} when adding glyphs)."
        ),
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
    try:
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
    except RuntimeError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)

    print(
        f"Total ({len(codepoints)} codepoints): {total_before} -> {total_after} bytes "
        f"({total_after - total_before:+d}, {100.0 * (total_before - total_after) / total_before:.1f}% smaller)"
    )


if __name__ == "__main__":
    main()
