const zlib = require("zlib");
const fs = require("fs");
const path = require("path");

const WIDTH = 256;
const HEIGHT = 256;
const OUTPUT = path.resolve(__dirname, "../../public/assets/textures/terrain_noise_dark.png");

const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[i] = c;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, "ascii");
  const crcInput = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcInput));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function pseudoRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function generateNoiseTexture() {
  const rowBytes = 1 + WIDTH * 4;
  const pixels = Buffer.alloc(HEIGHT * rowBytes);
  const rand = pseudoRandom(42);

  for (let y = 0; y < HEIGHT; y++) {
    const rowOff = y * rowBytes;
    pixels[rowOff] = 0;
    for (let x = 0; x < WIDTH; x++) {
      const px = rowOff + 1 + x * 4;
      const n = rand();
      const baseR = 4 + Math.floor(n * 18);
      const baseG = 15 + Math.floor(n * 28);
      const baseB = 24 + Math.floor(n * 35);

      const ridge = Math.sin((x / WIDTH) * 6) * Math.cos((y / HEIGHT) * 4) * 12;
      const detail = (rand() - 0.5) * 10;

      pixels[px] = Math.max(0, Math.min(255, baseR + ridge + detail));
      pixels[px + 1] = Math.max(0, Math.min(255, baseG + ridge + detail));
      pixels[px + 2] = Math.max(0, Math.min(255, baseB + ridge + detail));
      pixels[px + 3] = 255;
    }
  }

  const compressed = zlib.deflateSync(pixels, { level: 9 });

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(WIDTH, 0);
  ihdr.writeUInt32BE(HEIGHT, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const png = Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);

  const outDir = path.dirname(OUTPUT);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  fs.writeFileSync(OUTPUT, png);
  console.log(`Generated: ${OUTPUT} (${png.length} bytes)`);
}

generateNoiseTexture();
