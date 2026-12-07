/**
 * Распаковщик PNG для проверки выгрузки.
 *
 * Нужен, чтобы после записи перечитать файл своим же кодом и убедиться, что
 * в нём настоящий альфа-канал (color type 6), жёсткие края и точная копия
 * исходного буфера. Своя реализация, потому что Pillow недоступен, а лишних
 * зависимостей добавлять нельзя.
 */
import zlib from 'node:zlib';

/** Сигнатура PNG: 137 80 78 71 13 10 26 10. */
const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

/** Таблица CRC-32 для PNG. */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/** CRC-32 буфера. */
function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Значение Paeth из стандарта PNG. */
function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * Читает PNG и возвращает его пиксели.
 *
 * @param {Buffer} buffer содержимое файла
 * @returns {{width:number,height:number,rgba:Uint8Array,ihdr:object,chunks:string[],crcOk:boolean,signatureOk:boolean}}
 */
export function decodePng(buffer) {
  const signatureOk = buffer.subarray(0, 8).equals(SIGNATURE);
  let offset = 8;
  let ihdr = null;
  let crcOk = true;
  const chunks = [];
  const idat = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    const crc = buffer.readUInt32BE(offset + 8 + length);
    if (crc32(buffer.subarray(offset + 4, offset + 8 + length)) !== crc) crcOk = false;
    chunks.push(type);
    if (type === 'IHDR') {
      ihdr = {
        width: data.readUInt32BE(0),
        height: data.readUInt32BE(4),
        bitDepth: data[8],
        colorType: data[9],
        compression: data[10],
        filter: data[11],
        interlace: data[12],
      };
    }
    if (type === 'IDAT') idat.push(data);
    offset += 12 + length;
  }

  if (!ihdr) throw new Error('PNG без чанка IHDR');
  if (ihdr.bitDepth !== 8 || (ihdr.colorType !== 6 && ihdr.colorType !== 2)) {
    throw new Error(`PNG не RGBA8 и не RGB8: bitDepth=${ihdr.bitDepth}, colorType=${ihdr.colorType}`);
  }
  if (ihdr.interlace !== 0) throw new Error('PNG с чересстрочностью');

  const raw = zlib.inflateSync(Buffer.concat(idat));
  const { width, height } = ihdr;
  // У выгрузки арта — четыре канала (RGBA), у снимков браузера — три (RGB):
  // снимок экрана без прозрачности. Число байт на пиксель берётся из картинки.
  const channels = ihdr.colorType === 6 ? 4 : 3;
  const stride = width * channels;
  const rgba = new Uint8Array(width * height * 4);
  let previous = new Uint8Array(stride);

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const current = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const left = i >= channels ? current[i - channels] : 0;
      const up = previous[i];
      const upLeft = i >= channels ? previous[i - channels] : 0;
      let value = line[i];
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += Math.floor((left + up) / 2);
      else if (filter === 4) value += paeth(left, up, upLeft);
      current[i] = value & 0xff;
    }
    // В RGBA добавляется непрозрачный альфа-канал: у RGB его не было.
    for (let x = 0; x < width; x++) {
      const from = x * channels;
      const to = (y * width + x) * 4;
      rgba[to] = current[from];
      rgba[to + 1] = current[from + 1];
      rgba[to + 2] = current[from + 2];
      rgba[to + 3] = channels === 4 ? current[from + 3] : 255;
    }
    previous = current;
  }

  return { width, height, rgba, ihdr, chunks, crcOk, signatureOk };
}
