const KEY_PREFIX = "netsyscore.attachment.";

function toBase64(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  view.forEach((value) => {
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

export async function encryptAttachment(file: File): Promise<{ packed: Uint8Array<ArrayBuffer>; rawKey: ArrayBuffer }> {
  if (!globalThis.crypto?.subtle) {
    throw new Error("La protection des fichiers n’est pas disponible sur cet appareil.");
  }
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const plain = new Uint8Array(await file.arrayBuffer());
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, plain),
  );
  const packed = new Uint8Array(1 + nonce.length + cipher.length) as Uint8Array<ArrayBuffer>;
  packed[0] = 1;
  packed.set(nonce, 1);
  packed.set(cipher, 13);
  const rawKey = await crypto.subtle.exportKey("raw", key);
  return { packed, rawKey };
}

export async function decryptAttachment(packed: Uint8Array, rawKey: ArrayBuffer): Promise<Blob> {
  if (packed.length < 29 || packed[0] !== 1) {
    throw new Error("Piece jointe illisible.");
  }
  const nonce = packed.slice(1, 13);
  const cipher = packed.slice(13);
  const key = await crypto.subtle.importKey("raw", rawKey, { name: "AES-GCM" }, false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, key, cipher);
  return new Blob([plain]);
}

export function rememberAttachmentKey(attachmentId: string, rawKey: ArrayBuffer) {
  sessionStorage.setItem(KEY_PREFIX + attachmentId, toBase64(rawKey));
}

export function readAttachmentKey(attachmentId: string): ArrayBuffer | null {
  const stored = sessionStorage.getItem(KEY_PREFIX + attachmentId);
  if (!stored) return null;
  const bytes = fromBase64(stored);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function forgetAttachmentKeys() {
  Object.keys(sessionStorage)
    .filter((key) => key.startsWith(KEY_PREFIX))
    .forEach((key) => sessionStorage.removeItem(key));
}
