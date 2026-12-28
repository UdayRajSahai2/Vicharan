/**
 * Minimal PNG reading and writing for the data scripts, so they need no image library.
 * Reads 8-bit greyscale, grey + alpha, RGB or RGBA, plain or Adam7-interlaced; writes the same
 * four types, non-interlaced.
 * PNG spec: https://www.w3.org/TR/png-3/
 */
import { crc32, deflateSync, inflateSync } from "node:zlib";

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** Samples per pixel by PNG colour type. */
const CHANNELS: Record<number, number> = { 0: 1, 4: 2, 2: 3, 6: 4 };
/** PNG colour type by samples per pixel. */
const COLOUR_TYPE: Record<number, number> = { 1: 0, 2: 4, 3: 2, 4: 6 };
/** Adam7 passes: first column, first row, column step, row step (PNG spec §8.2). */
const ADAM7 = [
  [0, 0, 8, 8],
  [4, 0, 8, 8],
  [0, 4, 4, 8],
  [2, 0, 4, 4],
  [0, 2, 2, 4],
  [1, 0, 2, 2],
  [0, 1, 1, 2],
] as const;

export interface Image8 {
  width: number;
  height: number;
  channels: number;
  /** Row-major samples, `channels` per pixel. */
  data: Buffer;
}

export function decodePng(png: Buffer): Image8 {
  if (!png.subarray(0, 8).equals(SIGNATURE)) throw new Error("Not a PNG");
  let pos = 8;
  let width = 0;
  let height = 0;
  let channels = 0;
  let interlaced = false;
  const idat: Buffer[] = [];
  while (pos < png.length) {
    const length = png.readUInt32BE(pos);
    const type = png.toString("latin1", pos + 4, pos + 8);
    const body = png.subarray(pos + 8, pos + 8 + length);
    if (type === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      channels = CHANNELS[body[9]!] ?? 0;
      interlaced = body[12] === 1;
      if (body[8] !== 8 || channels === 0 || body[12]! > 1) {
        throw new Error("Unsupported PNG: need 8-bit grey, grey + alpha, RGB or RGBA");
      }
    } else if (type === "IDAT") {
      idat.push(body);
    } else if (type === "IEND") {
      break;
    }
    pos += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const data = Buffer.alloc(width * height * channels);
  if (!interlaced) {
    unfilter(raw, 0, width, height, channels, (x, y, src, i) => src.copy(data, (y * width + x) * channels, i, i + channels));
    return { width, height, channels, data };
  }
  let offset = 0;
  for (const [x0, y0, dx, dy] of ADAM7) {
    const w = Math.ceil((width - x0) / dx);
    const h = Math.ceil((height - y0) / dy);
    if (w <= 0 || h <= 0) continue;
    offset = unfilter(raw, offset, w, h, channels, (x, y, src, i) =>
      src.copy(data, ((y0 + y * dy) * width + x0 + x * dx) * channels, i, i + channels),
    );
  }
  return { width, height, channels, data };
}

/**
 * Reverses the row filters of one image (or one Adam7 pass) starting at `offset` in `raw`, calling
 * `put` for each pixel with its samples at `src[i…]`. Returns the offset just past this image.
 */
function unfilter(
  raw: Buffer,
  offset: number,
  width: number,
  height: number,
  channels: number,
  put: (x: number, y: number, src: Buffer, i: number) => void,
): number {
  const stride = width * channels;
  const rows = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[offset + y * (stride + 1)]!;
    const src = offset + y * (stride + 1) + 1;
    const out = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? rows[out + x - channels]! : 0;
      const b = y > 0 ? rows[out + x - stride]! : 0;
      const c = x >= channels && y > 0 ? rows[out + x - stride - channels]! : 0;
      let pred = 0;
      if (filter === 1) pred = a;
      else if (filter === 2) pred = b;
      else if (filter === 3) pred = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      } else if (filter !== 0) throw new Error(`Bad PNG filter ${filter} on row ${y}`);
      rows[out + x] = (raw[src + x]! + pred) & 0xff;
    }
  }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) put(x, y, rows, (y * width + x) * channels);
  return offset + (stride + 1) * height;
}

/**
 * Encodes an 8-bit image (1–4 channels) as a PNG; deterministic. `subFilter` stores each sample as
 * the difference from the one to its left (PNG filter 1), which shrinks smooth or noisy colour
 * images by about 10%; off, rows are stored as they are (filter 0).
 */
export function encodePng(img: Image8, subFilter = false): Buffer {
  const { width, height, channels, data } = img;
  const colourType = COLOUR_TYPE[channels];
  if (colourType === undefined) throw new Error(`Can't encode ${channels} channels`);
  const stride = width * channels;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (stride + 1);
    if (!subFilter) {
      data.copy(raw, row + 1, y * stride, (y + 1) * stride);
      continue;
    }
    raw[row] = 1;
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? data[y * stride + x - channels]! : 0;
      raw[row + 1 + x] = (data[y * stride + x]! - left) & 0xff;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = colourType;
  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Encodes one byte per pixel as a greyscale PNG. */
export function encodeGreyPng(width: number, height: number, grey: Uint8Array): Buffer {
  return encodePng({ width, height, channels: 1, data: Buffer.from(grey.buffer, grey.byteOffset, grey.byteLength) });
}

function chunk(type: string, data: Buffer) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "latin1");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}
