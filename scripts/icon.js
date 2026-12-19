const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const size = 256;

function crc(buf) {
  const value = zlib.crc32(buf);
  const out = Buffer.alloc(4);
  out.writeUInt32BE(value >>> 0);
  return out;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([len, body, crc(body)]);
}

function png(paint) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const row = (size * 4 + 1) * y;
    raw[row] = 0;
    for (let x = 0; x < size; x += 1) {
      const [r, g, b, a] = paint(x, y);
      const o = row + 1 + x * 4;
      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = b;
      raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", compressed),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function insideRound(x, y, radius) {
  const s = size - 1;
  const dx = x < radius ? radius - x : x > s - radius ? x - (s - radius) : 0;
  const dy = y < radius ? radius - y : y > s - radius ? y - (s - radius) : 0;
  return dx * dx + dy * dy <= radius * radius;
}

function paint(x, y) {
  if (!insideRound(x, y, 48)) return [0, 0, 0, 0];
  const bar = x >= 58 && x <= 112 && y >= 48 && y <= 208;
  const page = x >= 128 && x <= 204 && y >= 48 && y <= 208;
  if (bar) return [232, 230, 225, 120];
  if (page) return [232, 230, 225, 255];
  return [20, 24, 32, 255];
}

function ico(pngBuffer) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  const entry = Buffer.alloc(16);
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(pngBuffer.length, 8);
  entry.writeUInt32LE(22, 12);
  return Buffer.concat([header, entry, pngBuffer]);
}

const image = png(paint);
const root = path.join(__dirname, "..");
fs.writeFileSync(path.join(root, "icon.png"), image);
fs.writeFileSync(path.join(root, "icon.ico"), ico(image));
console.log("icon", image.length);
