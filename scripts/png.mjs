// Deterministic 4-bit monochrome indexed PNG encoder/decoder and PNG/WebP chunk parsers.
// Uses pako 2.1.0 for PNG DEFLATE compression so output bytes do not depend on the host zlib build.

import * as zlib from "node:zlib";
import { inflateSync } from "node:zlib";
import pako from "pako";

const ALPHA_LEVELS = 16;
const ALPHA_STEP = 255 / (ALPHA_LEVELS - 1); // 17
const DEFAULT_MAX_PIXELS = 268402689; // 16383 * 16383 (matches sharp default limitInputPixels)

export const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

const nativeCrc32 = typeof zlib.crc32 === "function" ? zlib.crc32 : null;

export function crc32(buf) {
  if (nativeCrc32) return nativeCrc32(buf) >>> 0;
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  if (typeBuf.length !== 4) {
    throw new Error(`Invalid PNG chunk type: ${type}`);
  }
  const payload = Buffer.isBuffer(data) ? data : Buffer.from(data);
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(payload.length, 0);
  const body = Buffer.concat([typeBuf, payload]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([lenBuf, body, crcBuf]);
}

function buildFilteredScanlines(alphaIndices, width, height) {
  const rowBytes = Math.ceil(width / 2);
  const filteredNone = Buffer.alloc(height * (rowBytes + 1));
  const filteredUp = Buffer.alloc(height * (rowBytes + 1));

  let prevOff = -1;
  for (let y = 0; y < height; y += 1) {
    const off = y * (rowBytes + 1);
    filteredNone[off] = 0; // Filter: None
    filteredUp[off] = 2; // Filter: Up
    for (let x = 0; x < width; x += 1) {
      const idx = alphaIndices[y * width + x] & 0x0f;
      const bytePos = off + 1 + (x >> 1);
      if ((x & 1) === 0) {
        filteredNone[bytePos] |= idx << 4;
      } else {
        filteredNone[bytePos] |= idx;
      }
    }
    for (let i = 0; i < rowBytes; i += 1) {
      const cur = filteredNone[off + 1 + i];
      const up = prevOff >= 0 ? filteredNone[prevOff + 1 + i] : 0;
      filteredUp[off + 1 + i] = (cur - up) & 0xff;
    }
    prevOff = off;
  }

  return [filteredNone, filteredUp];
}

export function compressMonochromeIndexedPng4Idat(alphaIndices, width, height) {
  const scanlineCandidates = buildFilteredScanlines(alphaIndices, width, height);
  const strategies = [pako.constants.Z_DEFAULT_STRATEGY, pako.constants.Z_FILTERED];

  // Deterministic choice across filter (None vs Up) x pako strategy (DEFAULT vs FILTERED).
  // Strictly smaller wins; the first wins a tie.
  let bestIdat = null;
  for (const scanlines of scanlineCandidates) {
    for (const strategy of strategies) {
      const raw = pako.deflate(scanlines, { level: 9, strategy });
      const compressed = Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength);
      if (!bestIdat || compressed.length < bestIdat.length) {
        bestIdat = compressed;
      }
    }
  }
  return bestIdat;
}

export function assembleMonochromeIndexedPng4(idat, width, height, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 4; // bit depth = 4 (16 palette entries)
  ihdr[9] = 3; // color type = 3 (indexed palette)
  ihdr[10] = 0; // compression = deflate
  ihdr[11] = 0; // filter method = standard
  ihdr[12] = 0; // interlace = none

  // sRGB chunk with Perceptual rendering intent (0) between IHDR and PLTE.
  const srgb = Buffer.from([0]);

  const plte = Buffer.alloc(ALPHA_LEVELS * 3);
  const trns = Buffer.alloc(ALPHA_LEVELS);
  for (let i = 0; i < ALPHA_LEVELS; i += 1) {
    plte[i * 3] = rgb[0];
    plte[i * 3 + 1] = rgb[1];
    plte[i * 3 + 2] = rgb[2];
    trns[i] = Math.round(i * ALPHA_STEP);
  }

  return Buffer.concat([
    PNG_SIGNATURE,
    makePngChunk("IHDR", ihdr),
    makePngChunk("sRGB", srgb),
    makePngChunk("PLTE", plte),
    makePngChunk("tRNS", trns),
    makePngChunk("IDAT", idat),
    makePngChunk("IEND", Buffer.alloc(0)),
  ]);
}

export function encodeMonochromeIndexedPng4(alphaIndices, width, height, rgb) {
  const bestIdat = compressMonochromeIndexedPng4Idat(alphaIndices, width, height);
  return assembleMonochromeIndexedPng4(bestIdat, width, height, rgb);
}

export function pngChunks(bytes) {
  const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  if (buf.length < 8 || !buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("Invalid PNG signature");
  }
  const chunks = [];
  let offset = 8;
  let seenIend = false;
  while (offset < buf.length) {
    if (seenIend) {
      throw new Error(`Trailing ${buf.length - offset} byte(s) after PNG IEND`);
    }
    if (offset + 12 > buf.length) {
      throw new Error(`Truncated PNG chunk header at offset ${offset}`);
    }
    const length = buf.readUInt32BE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buf.length) {
      throw new Error(`Truncated PNG chunk ${type} at offset ${offset} (needs ${length} bytes)`);
    }
    const data = buf.subarray(dataStart, dataEnd);
    const expectedCrc = buf.readUInt32BE(dataEnd);
    const actualCrc = crc32(buf.subarray(offset + 4, dataEnd));
    chunks.push({ type, length, offset, data, crcOk: expectedCrc === actualCrc });
    offset = dataEnd + 4;
    if (type === "IEND") {
      seenIend = true;
    }
  }
  if (!seenIend) {
    throw new Error("Truncated PNG: missing IEND chunk");
  }
  return chunks;
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

export function decodeIndexedPng4(bytes, { maxPixels = DEFAULT_MAX_PIXELS, chunks: preParsedChunks = null } = {}) {
  const chunks = preParsedChunks ?? pngChunks(bytes);
  for (const chunk of chunks) {
    if (!chunk.crcOk) {
      throw new Error(`PNG CRC mismatch in ${chunk.type} chunk at offset ${chunk.offset}`);
    }
  }

  const ihdr = chunks[0];
  if (!ihdr || ihdr.type !== "IHDR" || ihdr.length !== 13) {
    throw new Error("PNG missing valid leading IHDR chunk");
  }
  const width = ihdr.data.readUInt32BE(0);
  const height = ihdr.data.readUInt32BE(4);
  const bitDepth = ihdr.data[8];
  const colorType = ihdr.data[9];
  const compression = ihdr.data[10];
  const filterMethod = ihdr.data[11];
  const interlace = ihdr.data[12];

  if (width === 0 || height === 0) {
    throw new Error(`Invalid PNG dimensions: ${width}x${height}`);
  }
  const pixelCount = width * height;
  const rowBytes = Math.ceil(width / 2);
  const expectedInflatedLen = height * (rowBytes + 1);
  if (
    !Number.isSafeInteger(pixelCount) ||
    pixelCount > maxPixels ||
    !Number.isSafeInteger(expectedInflatedLen) ||
    expectedInflatedLen <= 0
  ) {
    throw new Error(`PNG dimensions ${width}x${height} exceed safe decode limit`);
  }
  if (bitDepth !== 4 || colorType !== 3) {
    throw new Error(`Expected 4-bit indexed PNG (depth=4, colorType=3), got depth=${bitDepth}, colorType=${colorType}`);
  }
  if (compression !== 0 || filterMethod !== 0 || interlace !== 0) {
    throw new Error(
      `Unsupported PNG header parameters: compression=${compression}, filter=${filterMethod}, interlace=${interlace}`
    );
  }

  const plteChunk = chunks.find((c) => c.type === "PLTE");
  if (!plteChunk || plteChunk.length === 0 || plteChunk.length % 3 !== 0 || plteChunk.length > 48) {
    throw new Error("PNG missing valid PLTE chunk for 4-bit indexed image");
  }
  const paletteCount = plteChunk.length / 3;
  const palette = plteChunk.data;

  const trnsChunk = chunks.find((c) => c.type === "tRNS");
  const trns = trnsChunk ? trnsChunk.data : Buffer.alloc(0);
  if (trns.length > paletteCount) {
    throw new Error(`PNG tRNS length (${trns.length}) exceeds PLTE entries (${paletteCount})`);
  }

  const idatParts = chunks.filter((c) => c.type === "IDAT").map((c) => c.data);
  if (idatParts.length === 0) {
    throw new Error("PNG missing IDAT chunk");
  }
  const inflated = inflateSync(Buffer.concat(idatParts), { maxOutputLength: expectedInflatedLen });
  if (inflated.length !== expectedInflatedLen) {
    throw new Error(`PNG inflated scanline length ${inflated.length} != expected ${expectedInflatedLen}`);
  }

  const unpacked = Buffer.allocUnsafe(height * rowBytes);
  for (let y = 0; y < height; y += 1) {
    const srcOff = y * (rowBytes + 1) + 1;
    const dstOff = y * rowBytes;
    const prevOff = (y - 1) * rowBytes;
    const filter = inflated[srcOff - 1];
    if (filter === 0) {
      inflated.copy(unpacked, dstOff, srcOff, srcOff + rowBytes);
    } else if (filter === 2) {
      if (y === 0) {
        inflated.copy(unpacked, dstOff, srcOff, srcOff + rowBytes);
      } else {
        for (let i = 0; i < rowBytes; i += 1) {
          unpacked[dstOff + i] = (inflated[srcOff + i] + unpacked[prevOff + i]) & 0xff;
        }
      }
    } else if (filter === 1) {
      let a = 0;
      for (let i = 0; i < rowBytes; i += 1) {
        a = (inflated[srcOff + i] + a) & 0xff;
        unpacked[dstOff + i] = a;
      }
    } else if (filter === 3) {
      let a = 0;
      for (let i = 0; i < rowBytes; i += 1) {
        const b = y > 0 ? unpacked[prevOff + i] : 0;
        a = (inflated[srcOff + i] + ((a + b) >> 1)) & 0xff;
        unpacked[dstOff + i] = a;
      }
    } else if (filter === 4) {
      let a = 0;
      for (let i = 0; i < rowBytes; i += 1) {
        const b = y > 0 ? unpacked[prevOff + i] : 0;
        const c = y > 0 && i > 0 ? unpacked[prevOff + i - 1] : 0;
        a = (inflated[srcOff + i] + paethPredictor(a, b, c)) & 0xff;
        unpacked[dstOff + i] = a;
      }
    } else {
      throw new Error(`Unsupported PNG scanline filter type: ${filter}`);
    }
  }

  const palAb = new ArrayBuffer(16 * 4);
  const palBytes = new Uint8Array(palAb);
  const palRgba32 = new Uint32Array(palAb);
  const palAlpha = new Uint8Array(16);
  for (let i = 0; i < paletteCount; i += 1) {
    const aVal = i < trns.length ? trns[i] : 255;
    palBytes[i * 4] = palette[i * 3];
    palBytes[i * 4 + 1] = palette[i * 3 + 1];
    palBytes[i * 4 + 2] = palette[i * 3 + 2];
    palBytes[i * 4 + 3] = aVal;
    palAlpha[i] = aVal;
  }

  const rgbaAb = new ArrayBuffer(pixelCount * 4);
  const rgba32 = new Uint32Array(rgbaAb);
  const rgba = Buffer.from(rgbaAb);
  const alpha = Buffer.allocUnsafe(pixelCount);
  const evenPairs = width >> 1;
  const hasOdd = (width & 1) !== 0;

  if (paletteCount === 16) {
    for (let y = 0; y < height; y += 1) {
      const rowOff = y * rowBytes;
      let pIdx = y * width;
      for (let b = 0; b < evenPairs; b += 1) {
        const packed = unpacked[rowOff + b];
        const hi = packed >>> 4;
        const lo = packed & 0x0f;
        rgba32[pIdx] = palRgba32[hi];
        alpha[pIdx] = palAlpha[hi];
        rgba32[pIdx + 1] = palRgba32[lo];
        alpha[pIdx + 1] = palAlpha[lo];
        pIdx += 2;
      }
      if (hasOdd) {
        const hi = unpacked[rowOff + evenPairs] >>> 4;
        rgba32[pIdx] = palRgba32[hi];
        alpha[pIdx] = palAlpha[hi];
      }
    }
  } else {
    for (let y = 0; y < height; y += 1) {
      const rowOff = y * rowBytes;
      const pxRowOff = y * width;
      for (let x = 0; x < width; x += 1) {
        const packed = unpacked[rowOff + (x >> 1)];
        const idx = (x & 1) === 0 ? (packed >>> 4) & 0x0f : packed & 0x0f;
        if (idx >= paletteCount) {
          throw new Error(`PNG palette index ${idx} out of range (palette size ${paletteCount})`);
        }
        const pIdx = pxRowOff + x;
        rgba32[pIdx] = palRgba32[idx];
        alpha[pIdx] = palAlpha[idx];
      }
    }
  }

  return { width, height, bitDepth, colorType, rgba, alpha, palette, trns, chunks };
}

export function webpChunks(bytes) {
  const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  if (buf.length < 12) {
    throw new Error("Truncated WebP file: shorter than 12-byte RIFF header");
  }
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") {
    throw new Error("Invalid WebP RIFF header");
  }
  const riffSize = buf.readUInt32LE(4);
  if (riffSize + 8 !== buf.length) {
    throw new Error(`WebP RIFF size mismatch: header says ${riffSize + 8} bytes, file has ${buf.length}`);
  }
  const chunks = [];
  let offset = 12;
  while (offset < buf.length) {
    if (offset + 8 > buf.length) {
      throw new Error(`Truncated WebP chunk header at offset ${offset}`);
    }
    const type = buf.toString("ascii", offset, offset + 4);
    const length = buf.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const pad = length & 1;
    if (dataEnd + pad > buf.length) {
      throw new Error(`Truncated WebP chunk ${type} at offset ${offset} (needs ${length} bytes)`);
    }
    chunks.push({ type, length, offset, data: buf.subarray(dataStart, dataEnd) });
    offset = dataEnd + pad;
  }
  return chunks;
}

export function readVp8lDimensions(data) {
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
  if (buf.length < 5 || buf[0] !== 0x2f) {
    return null;
  }
  const bits = buf.readUInt32LE(1);
  const version = (bits >>> 29) & 0x07;
  if (version !== 0) {
    return null;
  }
  return {
    width: (bits & 0x3fff) + 1,
    height: ((bits >>> 14) & 0x3fff) + 1,
  };
}
