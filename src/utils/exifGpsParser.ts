export type ParsedPhotoExif = {
  lat: number;
  lng: number;
  dateStr: string | null;
};

function readRational(view: DataView, offset: number, littleEndian: boolean): number {
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  return den === 0 ? 0 : num / den;
}

function dmsToDecimal(d: number, m: number, s: number, ref: string): number {
  let dec = d + m / 60 + s / 3600;
  if (ref === "S" || ref === "W") dec = -dec;
  return dec;
}

/**
 * Zero-dependency, privacy-first browser EXIF GPS parser for JPEG photos.
 * Reads APP1 EXIF tags locally via ArrayBuffer — nothing is ever uploaded!
 */
export async function readPhotoMetadata(file: File) {
  const buf = await file.slice(0, 512 * 1024).arrayBuffer();
  const view = new DataView(buf);
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
    return null;
  }

  let offset = 2;
  let exifStart = -1;
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset, false);
    if (marker === 0xffe1) {
      if (
        view.getUint8(offset + 4) === 0x45 &&
        view.getUint8(offset + 5) === 0x78 &&
        view.getUint8(offset + 6) === 0x69 &&
        view.getUint8(offset + 7) === 0x66
      ) {
        exifStart = offset + 10;
        break;
      }
    }
    const segLen = view.getUint16(offset + 2, false);
    if (segLen < 2) break;
    offset += 2 + segLen;
  }

  if (exifStart < 0 || exifStart + 8 > view.byteLength) return null;

  const byteOrder = view.getUint16(exifStart, false);
  const littleEndian = byteOrder === 0x4949;
  const ifd0Offset = exifStart + view.getUint32(exifStart + 4, littleEndian);
  if (ifd0Offset + 2 > view.byteLength) return null;

  const entryCount = view.getUint16(ifd0Offset, littleEndian);
  let gpsIfdOffset = -1;
  let dateStr: string | null = null;
  let exifIfd = -1;
  function readDate(entry: number) {
    const start = exifStart + view.getUint32(entry + 8, littleEndian);
    if (start + 10 > view.byteLength) return null;
    const date = new TextDecoder().decode(new Uint8Array(buf, start, 10));
    return /^\d{4}:\d{2}:\d{2}$/.test(date) ? date.replace(/:/g, "-") : null;
  }

  for (let i = 0; i < entryCount; i += 1) {
    const entry = ifd0Offset + 2 + i * 12;
    if (entry + 12 > view.byteLength) break;
    const tag = view.getUint16(entry, littleEndian);
    if (tag === 0x8825) {
      gpsIfdOffset = exifStart + view.getUint32(entry + 8, littleEndian);
    } else if (tag === 0x8769) {
      exifIfd = exifStart + view.getUint32(entry + 8, littleEndian);
    } else if (tag === 0x0132) {
      dateStr = readDate(entry);
    }
  }

  if (exifIfd >= 0 && exifIfd + 2 <= view.byteLength) {
    const count = view.getUint16(exifIfd, littleEndian);
    for (let i = 0; i < count; i++) {
      const entry = exifIfd + 2 + i * 12;
      if (entry + 12 > view.byteLength) break;
      if (view.getUint16(entry, littleEndian) === 0x9003) {
        dateStr = readDate(entry) ?? dateStr;
        break;
      }
    }
  }
  if (gpsIfdOffset < 0 || gpsIfdOffset + 2 > view.byteLength) return { dateStr };

  const gpsCount = view.getUint16(gpsIfdOffset, littleEndian);
  let latRef = "N";
  let lngRef = "E";
  let latDms: [number, number, number] | null = null;
  let lngDms: [number, number, number] | null = null;

  for (let i = 0; i < gpsCount; i += 1) {
    const entry = gpsIfdOffset + 2 + i * 12;
    if (entry + 12 > view.byteLength) break;
    const tag = view.getUint16(entry, littleEndian);
    if (tag === 1) {
      latRef = String.fromCharCode(view.getUint8(entry + 8));
    } else if (tag === 3) {
      lngRef = String.fromCharCode(view.getUint8(entry + 8));
    } else if (tag === 2 || tag === 4) {
      const valOff = exifStart + view.getUint32(entry + 8, littleEndian);
      if (valOff + 24 <= view.byteLength) {
        const d = readRational(view, valOff, littleEndian);
        const m = readRational(view, valOff + 8, littleEndian);
        const s = readRational(view, valOff + 16, littleEndian);
        if (tag === 2) latDms = [d, m, s];
        else lngDms = [d, m, s];
      }
    }
  }

  if (!latDms || !lngDms) return { dateStr };
  const lat = dmsToDecimal(latDms[0], latDms[1], latDms[2], latRef);
  const lng = dmsToDecimal(lngDms[0], lngDms[1], lngDms[2], lngRef);
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return { dateStr };
  return { lat, lng, dateStr };
}

export async function parseJpegExifGps(file: File): Promise<ParsedPhotoExif | null> {
  const metadata = await readPhotoMetadata(file);
  return metadata && "lat" in metadata && metadata.lat !== undefined ? metadata : null;
}
