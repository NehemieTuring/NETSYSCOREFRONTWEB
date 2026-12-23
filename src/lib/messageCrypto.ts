import { x25519 } from "@noble/curves/ed25519.js";

const MAGIC = 0xe2;
const TYPE_WRAP = 1;
const TYPE_MESSAGE = 2;
const KEY_PACKAGE_VERSION = 2;

export type IdentityKeys = {
  secretKey: Uint8Array;
  publicKey: Uint8Array;
};

export type WrapRecipient = {
  userId: string;
  publicKey: Uint8Array;
};

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((value) => {
    binary += String.fromCharCode(value);
  });
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function uuidBytes(id: string): Uint8Array {
  const hex = id.replace(/-/g, "");
  if (hex.length !== 32) {
    throw new Error("Identifiant invalide.");
  }
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesUuid(bytes: Uint8Array): string {
  const hex = [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function asBufferSource(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy;
}

async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", asBufferSource(bytes)));
}

async function deriveWrapKey(shared: Uint8Array): Promise<CryptoKey> {
  const material = new Uint8Array(shared.length + 16);
  material.set(shared, 0);
  material.set(new TextEncoder().encode("safecampus-wrap"), shared.length);
  const digest = await sha256(material);
  return crypto.subtle.importKey("raw", asBufferSource(digest), { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

async function aesEncrypt(rawKey: Uint8Array, plain: Uint8Array): Promise<{ nonce: Uint8Array; cipher: Uint8Array }> {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.importKey("raw", asBufferSource(rawKey), { name: "AES-GCM" }, false, [
    "encrypt",
  ]);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: asBufferSource(nonce) }, key, asBufferSource(plain)),
  );
  return { nonce, cipher };
}

async function aesDecrypt(rawKey: Uint8Array, nonce: Uint8Array, cipher: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", asBufferSource(rawKey), { name: "AES-GCM" }, false, [
    "decrypt",
  ]);
  return new Uint8Array(
    await crypto.subtle.decrypt({ name: "AES-GCM", iv: asBufferSource(nonce) }, key, asBufferSource(cipher)),
  );
}

export function createIdentity(): IdentityKeys {
  const keys = x25519.keygen();
  return { secretKey: keys.secretKey, publicKey: keys.publicKey };
}

export function encodeKeyPackage(publicKey: Uint8Array): string {
  const packed = new Uint8Array(1 + publicKey.length);
  packed[0] = KEY_PACKAGE_VERSION;
  packed.set(publicKey, 1);
  return toBase64(packed);
}

export function decodeKeyPackage(value: string): Uint8Array | null {
  try {
    const packed = fromBase64(value);
    if (packed.length === 33 && packed[0] === KEY_PACKAGE_VERSION) {
      return packed.slice(1);
    }
    return null;
  } catch {
    return null;
  }
}

export function encodeBytes(bytes: Uint8Array): string {
  return toBase64(bytes);
}

export function decodeBytes(value: string): Uint8Array {
  return fromBase64(value);
}

export function createConversationKey(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(32));
}

export async function sealWrap(
  conversationKey: Uint8Array,
  recipients: WrapRecipient[],
): Promise<Uint8Array> {
  const parts: Uint8Array[] = [new Uint8Array([MAGIC, TYPE_WRAP, recipients.length])];
  for (const recipient of recipients) {
    const ephemeral = x25519.keygen();
    const shared = x25519.getSharedSecret(ephemeral.secretKey, recipient.publicKey);
    const wrapKey = await deriveWrapKey(shared);
    const nonce = crypto.getRandomValues(new Uint8Array(12));
    const cipher = new Uint8Array(
      await crypto.subtle.encrypt(
        { name: "AES-GCM", iv: asBufferSource(nonce) },
        wrapKey,
        asBufferSource(conversationKey),
      ),
    );
    const header = new Uint8Array(16 + 32 + 12 + 2);
    header.set(uuidBytes(recipient.userId), 0);
    header.set(ephemeral.publicKey, 16);
    header.set(nonce, 48);
    header[60] = (cipher.length >> 8) & 0xff;
    header[61] = cipher.length & 0xff;
    parts.push(header, cipher);
  }
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const packed = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    packed.set(part, offset);
    offset += part.length;
  }
  return packed;
}

export async function openWrap(
  packed: Uint8Array,
  userId: string,
  secretKey: Uint8Array,
): Promise<Uint8Array | null> {
  if (packed.length < 3 || packed[0] !== MAGIC || packed[1] !== TYPE_WRAP) {
    return null;
  }
  const count = packed[2];
  let offset = 3;
  for (let index = 0; index < count; index += 1) {
    if (offset + 62 > packed.length) return null;
    const recipientId = bytesUuid(packed.slice(offset, offset + 16));
    const ephemeralPublic = packed.slice(offset + 16, offset + 48);
    const nonce = packed.slice(offset + 48, offset + 60);
    const cipherLength = (packed[offset + 60] << 8) | packed[offset + 61];
    offset += 62;
    if (offset + cipherLength > packed.length) return null;
    const cipher = packed.slice(offset, offset + cipherLength);
    offset += cipherLength;
    if (recipientId !== userId) continue;
    try {
      const shared = x25519.getSharedSecret(secretKey, ephemeralPublic);
      const wrapKey = await deriveWrapKey(shared);
      return new Uint8Array(
        await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: asBufferSource(nonce) },
          wrapKey,
          asBufferSource(cipher),
        ),
      );
    } catch {
      continue;
    }
  }
  return null;
}

export function wrapRecipientIds(packed: Uint8Array): string[] {
  if (packed.length < 3 || packed[0] !== MAGIC || packed[1] !== TYPE_WRAP) {
    return [];
  }
  const ids: string[] = [];
  const count = packed[2];
  let offset = 3;
  for (let index = 0; index < count; index += 1) {
    if (offset + 62 > packed.length) return ids;
    ids.push(bytesUuid(packed.slice(offset, offset + 16)));
    const cipherLength = (packed[offset + 60] << 8) | packed[offset + 61];
    offset += 62 + cipherLength;
  }
  return ids;
}

export function isWrapEnvelope(packed: Uint8Array): boolean {
  return packed.length >= 3 && packed[0] === MAGIC && packed[1] === TYPE_WRAP;
}

export function isMessageEnvelope(packed: Uint8Array): boolean {
  return packed.length >= 14 && packed[0] === MAGIC && packed[1] === TYPE_MESSAGE;
}

export async function sealMessage(conversationKey: Uint8Array, text: string): Promise<Uint8Array> {
  const body = new TextEncoder().encode(text);
  const plain = new Uint8Array(2 + body.length);
  plain[0] = (body.length >> 8) & 0xff;
  plain[1] = body.length & 0xff;
  plain.set(body, 2);
  const { nonce, cipher } = await aesEncrypt(conversationKey, plain);
  const packed = new Uint8Array(2 + nonce.length + cipher.length);
  packed[0] = MAGIC;
  packed[1] = TYPE_MESSAGE;
  packed.set(nonce, 2);
  packed.set(cipher, 14);
  return packed;
}

export async function openMessage(conversationKey: Uint8Array, packed: Uint8Array): Promise<string | null> {
  if (!isMessageEnvelope(packed)) return null;
  try {
    const plain = await aesDecrypt(conversationKey, packed.slice(2, 14), packed.slice(14));
    if (plain.length < 2) return null;
    const length = (plain[0] << 8) | plain[1];
    if (length < 1 || 2 + length > plain.length) return null;
    return new TextDecoder().decode(plain.slice(2, 2 + length));
  } catch {
    return null;
  }
}
