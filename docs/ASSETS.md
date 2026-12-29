# Asset Pipeline and Integrity Verification

This page is for maintainers: how the pictures are made, and how the proof works. To add a scene, follow [Contributing](../CONTRIBUTING.md#add-an-ink-scene).

## Layout

- **Masters**: `styles/ink-illustration/artwork/` holds 35 PNG and 35 SVG masters (30 reviewed drawings and 5 compiled scenes pending review). Masters never change during a variant build.
- **Variants**: `styles/ink-illustration/variants/` holds 35 optimized delivery SVGs, 196 transparent PNGs, 196 lossless transparent WebPs, and `variants/manifest.json`.
- **Ledger**: `styles/integrity.json` records every file under `styles/` except itself, sorted in canonical key order with LF line endings.

## Verification

Run the read-only asset verifier:

```sh
node scripts/assets.mjs verify
```

Optional flags:

- `--json`: emit machine-readable JSON output.
- `--scenes a,b`: restrict checks to the named scenes.

Exit codes: `0` when all checks pass (warnings allowed), `1` when any error finding is reported, `2` on invalid CLI arguments.

### Seven verification checks

1. **Source integrity (`SOURCE_CHANGED`)**: every master SVG and master PNG matches `provenance.json` and `styles/integrity.json`, and `catalog.json` agrees with `provenance.json`.
2. **Encoded bytes (`BYTES_CHANGED`)**: every file under `styles/` matches its recorded size and SHA-256 in `styles/integrity.json`. For pictures, `BYTES_CHANGED` is reported only when the decoded pixels are intact.
3. **Decoded pixels (`PIXELS_CHANGED`, `RENDERER_DIFFERS`)**: each master SVG is rendered once per published width and quantized to 16 uniform alpha levels. All four published rasters (PNG and WebP, light and dark tones) are decoded with bounded output limits (PNG `inflateSync` capped to exact scanline length; WebP dimensions checked from the 5-byte `VP8L` header before decoding with `limitInputPixels`) and compared pixel by pixel for exact alpha and exact tone RGB wherever alpha is above zero. Delivery SVGs are rendered alongside their master at `448 px` and at the scene's largest published width and must stay at or below `0.5%` composited RMSE.
4. **Colour profile (`PROFILE_CHANGED`)**: PNG variants must carry exactly one `sRGB` chunk (rendering intent `0`) between `IHDR` and `PLTE`, with no `iCCP`, `cHRM`, `gAMA`, `cICP`, `mDCV`, or `cLLI` chunk. WebP variants must carry no `ICCP` chunk (no profile means sRGB per RFC 9649). Delivery SVGs must use `fill="currentColor"` on `<g id="ink">`.
5. **Dimensions (`DIMENSIONS_CHANGED`)**: decoded image dimensions and SVG `width`/`height`/`viewBox` match the declared size.
6. **Metadata (`METADATA_FOUND`)**: PNG variants contain only `IHDR, sRGB, PLTE, tRNS, IDAT, IEND`. WebP variants contain one `VP8L` chunk and no `EXIF` or `XMP` chunk. Delivery SVGs match the exact canonical single-path `currentColor` wrapper with no comments, event handlers, or extra elements (`<image>`, `<script>`, `<foreignObject>`, `<metadata>`, `<desc>`, `<title>`).
7. **Asset manifest (`NOT_RECORDED`, `MISSING_FILE`, `MANIFEST_DRIFT`)**: disk files, `styles/integrity.json` (header and full per-file rows), `variants/manifest.json` (header, `tones`, `widthsByFormat`, and per-scene lists), and topology `fromSha256` links agree. Stray files under `variants/` and symbolic links under `styles/` are rejected. Ignored `.DS_Store` files and active `variants.next-*`/`variants.old-*` build staging directories are skipped.

### Cross-platform SVG renderers

If a machine uses a different `librsvg` version than `builder.librsvg` in `styles/integrity.json`, and a published raster still matches its recorded `pixelSha256` (SHA-256 of `width u32be || height u32be || RGBA8` with RGB zeroed where alpha is `0`):

- Differences up to `1.5%` composited RMSE report `RENDERER_DIFFERS` (warning).
- Differences above `1.5%` composited RMSE report `PIXELS_CHANGED` (error).
- On the same `librsvg` version, any pixel difference is `PIXELS_CHANGED` (error).

## Recording the ledger

Update `styles/integrity.json` after an intentional asset or script change:

```sh
node scripts/assets.mjs record
node scripts/assets.mjs record --check
```

`record` runs the full source, manifest, topology-freshness, and pixel verification first and refuses to write if any master, topology map, manifest entry, or picture fails. If a master SVG changed while its topology map digest did not, `record` refuses and directs you to run `node scripts/analyze-ink-topology.mjs <scene>`. It edits only `styles/integrity.json`.

## Building and checking variants

```sh
node scripts/build-variants.mjs
node scripts/build-variants.mjs --check
```

- **Cross-Node PNG determinism**: `scripts/png.mjs` compresses PNG scanlines with `pako` `2.1.0` (level `9`, None/Up filters x Default/Filtered strategies) rather than Node's linked zlib. Output PNG bytes are identical across Node 22, Node 24, and Node 26 regardless of whether Node uses bundled or system zlib. Because scanlines are identical across both tones, IDAT is compressed once per width and reused.
- **Pixel approval guard**: write mode compares every newly built image against the published file on disk before writing anything. If any existing scene changes pixels, the build exits `1` without touching `variants/`, printing each file's changed pixel count, largest alpha step, and RMSE. Pass `--approve <scene>[,<scene>]` with explicit scene names to accept intentional pixel changes (`all` and `*` are rejected). New scenes require no approval.
- **Atomic replace**: write mode stages into `variants.next-<pid>/`, moves `variants/` to `variants.old-<pid>/`, promotes `variants.next-<pid>/` into place, removes `variants.old-<pid>/`, and calls `recordAssets`. Stale temporary directories from dead processes are cleaned up (and recovered if `variants/` is absent) at startup.
- **Drift classification in `--check`**: each drift line starts with `encoder-bytes` (bytes differ, pixels match) or `pixels` (pixels, dimensions, or file presence differ), followed by a remediation line.

## Tracing and compiling masters

The 30 original masters (A01–A30) are traced from PNGs with Potrace. The 5 compiled scenes (A31–A35) are generated directly from geometry in `styles/ink-illustration/scenes/*.mjs` via `npm run scenes:build` (never rasterized and traced); do not overwrite them with `vectorize-ink.mjs`. Trace or verify a PNG master with explicit paths:

```sh
node scripts/vectorize-ink.mjs --all
node scripts/vectorize-ink.mjs --all --check
node scripts/vectorize-ink.mjs input.png output.svg
```

## Line endings and limits

- `.gitattributes` enforces LF line endings for all text assets (`* text=auto eol=lf`) and marks `.png`, `.webp`, `.woff2`, and `.jpg` as binary so Windows checkouts preserve exact SHA-256 digests.
- `pako` is pinned to `2.1.0`. Upgrading `pako` can change compressed PNG bytes while leaving decoded pixels unchanged; compare decoded RGBA across all PNG variants (and compiled PNG masters) before bumping the pin.
- WebP variants use lossless `VP8L` at effort `6` via `sharp`. A full rebuild runs in memory and takes roughly 200 to 250 CPU seconds on a development machine; use `node scripts/assets.mjs verify` for routine verification (a few CPU seconds).
