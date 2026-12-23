function startsWith(bytes: Uint8Array, signature: number[]) {
  return signature.every((value, index) => bytes[index] === value);
}

function concat(parts: Uint8Array[]) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function stripJpeg(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return bytes;
  }
  const parts: Uint8Array[] = [bytes.slice(0, 2)];
  let offset = 2;
  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) {
      return bytes;
    }
    while (offset < bytes.length && bytes[offset] === 0xff) {
      offset += 1;
    }
    if (offset >= bytes.length) {
      return bytes;
    }
    const marker = bytes[offset];
    offset += 1;
    if (marker === 0xd9) {
      parts.push(new Uint8Array([0xff, 0xd9]));
      break;
    }
    if (marker === 0xda) {
      parts.push(new Uint8Array([0xff, 0xda]));
      parts.push(bytes.slice(offset));
      return concat(parts);
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      parts.push(new Uint8Array([0xff, marker]));
      continue;
    }
    if (offset + 1 >= bytes.length) {
      return bytes;
    }
    const length = (bytes[offset] << 8) | bytes[offset + 1];
    if (length < 2 || offset + length > bytes.length) {
      return bytes;
    }
    const drop = marker === 0xe1 || marker === 0xed || marker === 0xfe;
    if (!drop) {
      parts.push(new Uint8Array([0xff, marker]));
      parts.push(bytes.slice(offset, offset + length));
    }
    offset += length;
  }
  return concat(parts);
}

function stripPng(bytes: Uint8Array): Uint8Array {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 8 || !startsWith(bytes, signature)) {
    return bytes;
  }
  const parts: Uint8Array[] = [bytes.slice(0, 8)];
  let offset = 8;
  const drop = new Set(["eXIf", "tEXt", "zTXt", "iTXt", "tIME"]);
  while (offset + 12 <= bytes.length) {
    const length =
      ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
    const end = offset + 12 + length;
    if (end > bytes.length) {
      return bytes;
    }
    if (!drop.has(type)) {
      parts.push(bytes.slice(offset, end));
    }
    offset = end;
    if (type === "IEND") {
      break;
    }
  }
  return concat(parts);
}

function stripWebp(bytes: Uint8Array): Uint8Array {
  if (
    bytes.length < 12 ||
    String.fromCharCode(...bytes.slice(0, 4)) !== "RIFF" ||
    String.fromCharCode(...bytes.slice(8, 12)) !== "WEBP"
  ) {
    return bytes;
  }
  const parts: Uint8Array[] = [];
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const type = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    const size = bytes[offset + 4] | (bytes[offset + 5] << 8) | (bytes[offset + 6] << 16) | (bytes[offset + 7] << 24);
    const padded = size + (size % 2);
    const end = offset + 8 + padded;
    if (size < 0 || end > bytes.length) {
      return bytes;
    }
    if (type !== "EXIF" && type !== "XMP ") {
      parts.push(bytes.slice(offset, end));
    }
    offset = end;
  }
  const body = concat(parts);
  const out = new Uint8Array(12 + body.length);
  out.set(bytes.slice(0, 12), 0);
  const riffSize = out.length - 8;
  out[4] = riffSize & 0xff;
  out[5] = (riffSize >> 8) & 0xff;
  out[6] = (riffSize >> 16) & 0xff;
  out[7] = (riffSize >> 24) & 0xff;
  out.set(body, 12);
  return out;
}

export function stripFileMetadata(bytes: Uint8Array): Uint8Array {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return stripJpeg(bytes);
  }
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return stripPng(bytes);
  }
  if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
    return stripWebp(bytes);
  }
  return bytes;
}

export async function stripUploadBytes(bytes: Uint8Array, mimeType?: string | null): Promise<Uint8Array> {
  const stripped = stripFileMetadata(bytes);
  if (stripped !== bytes) {
    return stripped;
  }
  const image = mimeType?.startsWith("image/") || false;
  if (!image || typeof createImageBitmap !== "function" || typeof document === "undefined") {
    return stripped;
  }
  try {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const bitmap = await createImageBitmap(new Blob([copy], { type: mimeType ?? "image/*" }));
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) {
      bitmap.close();
      return stripped;
    }
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) {
      return stripped;
    }
    return new Uint8Array(await blob.arrayBuffer());
  } catch {
    return stripped;
  }
}
