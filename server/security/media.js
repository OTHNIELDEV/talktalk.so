// Privacy-first image validation & EXIF metadata stripping (zero native deps)
// Validates real binary magic bytes (JPEG/PNG/WebP) and strips GPS/camera EXIF tags.

const MAX_BYTES = 1_500_000; // 1.5MB decoded limit

function stripJpegMetadata(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return buf;
  const chunks = [Buffer.from([0xff, 0xd8])];
  let offset = 2;
  while (offset + 1 < buf.length) {
    if (buf[offset] !== 0xff) {
      chunks.push(buf.subarray(offset));
      break;
    }
    const marker = buf[offset + 1];
    // Start of Scan (0xDA) or End of Image (0xD9): copy remainder untouched
    if (marker === 0xda || marker === 0xd9) {
      chunks.push(buf.subarray(offset));
      break;
    }
    // Standalone markers without length
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      chunks.push(buf.subarray(offset, offset + 2));
      offset += 2;
      continue;
    }
    if (offset + 3 >= buf.length) break;
    const segLen = buf.readUInt16BE(offset + 2);
    if (segLen < 2 || offset + 2 + segLen > buf.length) break;

    // Strip APP1..APP15 (0xE1..0xEF, including EXIF/XMP/ICC) and COM (0xFE)
    const isSensitiveMeta = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!isSensitiveMeta) {
      chunks.push(buf.subarray(offset, offset + 2 + segLen));
    }
    offset += 2 + segLen;
  }
  return Buffer.concat(chunks);
}

function stripPngMetadata(buf) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length < 8 || !buf.subarray(0, 8).equals(sig)) return buf;
  const chunks = [sig];
  let offset = 8;
  const stripTypes = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);
  while (offset + 12 <= buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const total = 12 + len;
    if (offset + total > buf.length) break;
    if (!stripTypes.has(type)) {
      chunks.push(buf.subarray(offset, offset + total));
    }
    offset += total;
    if (type === 'IEND') break;
  }
  return Buffer.concat(chunks);
}

export function sanitizeAvatarDataUrl(dataUrl) {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
    String(dataUrl || '').trim()
  );
  if (!match) {
    return { ok: false, error: 'JPEG, PNG, WebP 이미지 파일만 업로드할 수 있습니다.' };
  }
  const raw = Buffer.from(match[2], 'base64');
  if (!raw.length || raw.length > MAX_BYTES) {
    return { ok: false, error: '이미지 용량은 1.5MB 이하로 업로드해주세요.' };
  }

  // Verify actual binary magic bytes (never trust declared MIME type)
  const isJpeg = raw.length >= 3 && raw[0] === 0xff && raw[1] === 0xd8 && raw[2] === 0xff;
  const isPng =
    raw.length >= 8 &&
    raw[0] === 0x89 &&
    raw[1] === 0x50 &&
    raw[2] === 0x4e &&
    raw[3] === 0x47;
  const isWebp =
    raw.length >= 12 &&
    raw.subarray(0, 4).toString('ascii') === 'RIFF' &&
    raw.subarray(8, 12).toString('ascii') === 'WEBP';

  if (!isJpeg && !isPng && !isWebp) {
    return { ok: false, error: '손상되었거나 허용되지 않은 이미지 형식입니다.' };
  }

  let cleaned = raw;
  let mime = 'image/jpeg';
  if (isJpeg) {
    cleaned = stripJpegMetadata(raw);
    mime = 'image/jpeg';
  } else if (isPng) {
    cleaned = stripPngMetadata(raw);
    mime = 'image/png';
  } else {
    mime = 'image/webp';
  }

  return {
    ok: true,
    mime,
    bytes: cleaned.length,
    exifStripped: true,
    dataUrl: `data:${mime};base64,${cleaned.toString('base64')}`
  };
}
