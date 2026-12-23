import { api, fetchCsrf } from "@/lib/api";
import {
  createConversationKey,
  createIdentity,
  decodeBytes,
  decodeKeyPackage,
  encodeBytes,
  encodeKeyPackage,
  isMessageEnvelope,
  isWrapEnvelope,
  openMessage,
  openWrap,
  sealMessage,
  sealWrap,
  wrapRecipientIds,
  type IdentityKeys,
} from "@/lib/messageCrypto";
import type { ConversationResponse, EnvelopeResponse, KeyPackageResponse, MeResponse } from "@/contracts";

export type ChatMessage = {
  id: string;
  senderId: string | null;
  senderName: string;
  text: string;
  createdAt: string;
  mine: boolean;
};

export type ConversationSync = {
  ready: boolean;
  waiting: string | null;
  messages: ChatMessage[];
};

function identityStorageKey(userId: string) {
  return `safecampus.msg.${userId}.identity`;
}

function conversationStorageKey(userId: string, conversationId: string) {
  return `safecampus.msg.${userId}.conv.${conversationId}`;
}

function readIdentity(userId: string): IdentityKeys | null {
  const raw = localStorage.getItem(identityStorageKey(userId));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { secretKey: string; publicKey: string };
    return { secretKey: decodeBytes(parsed.secretKey), publicKey: decodeBytes(parsed.publicKey) };
  } catch {
    return null;
  }
}

function writeIdentity(userId: string, keys: IdentityKeys) {
  localStorage.setItem(
    identityStorageKey(userId),
    JSON.stringify({ secretKey: encodeBytes(keys.secretKey), publicKey: encodeBytes(keys.publicKey) }),
  );
}

function readConversationKey(userId: string, conversationId: string): Uint8Array | null {
  const raw = localStorage.getItem(conversationStorageKey(userId, conversationId));
  return raw ? decodeBytes(raw) : null;
}

function writeConversationKey(userId: string, conversationId: string, key: Uint8Array) {
  localStorage.setItem(conversationStorageKey(userId, conversationId), encodeBytes(key));
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const csrf = await fetchCsrf();
  return api<T>(path, {
    method: "POST",
    headers: { "X-CSRF-TOKEN": csrf },
    body: JSON.stringify(body),
  });
}

async function ensureIdentity(userId: string): Promise<IdentityKeys> {
  let keys = readIdentity(userId);
  if (!keys) {
    keys = createIdentity();
    writeIdentity(userId, keys);
  }
  const published = await api<KeyPackageResponse[]>(`/api/v1/mls/key-packages/${userId}`);
  const alreadyPublished = published.some((item) => {
    const decoded = decodeKeyPackage(item.packageBytes);
    return (
      decoded &&
      decoded.length === keys.publicKey.length &&
      decoded.every((value, index) => value === keys.publicKey[index])
    );
  });
  if (!alreadyPublished) {
    await postJson("/api/v1/mls/key-packages", { packageBytes: encodeKeyPackage(keys.publicKey) });
  }
  return keys;
}

async function memberPublicKeys(conversation: ConversationResponse) {
  const keys: { userId: string; publicKey: Uint8Array }[] = [];
  for (const member of conversation.members) {
    if (!member.userId) continue;
    const packages = await api<KeyPackageResponse[]>(`/api/v1/mls/key-packages/${member.userId}`);
    for (const item of packages) {
      const decoded = decodeKeyPackage(item.packageBytes);
      if (decoded) {
        keys.push({ userId: member.userId, publicKey: decoded });
      }
    }
  }
  return keys;
}

function memberName(conversation: ConversationResponse, senderId: string | null, meId: string) {
  if (!senderId) return "Membre";
  if (senderId === meId) return "Vous";
  return conversation.members.find((member) => member.userId === senderId)?.displayName ?? "Membre";
}

export async function syncPrivateConversation(
  conversation: ConversationResponse,
  envelopes: EnvelopeResponse[],
): Promise<ConversationSync> {
  const me = await api<MeResponse>("/api/v1/me");
  const identity = await ensureIdentity(me.id);
  const publicKeys = await memberPublicKeys(conversation);
  const wraps = envelopes
    .map((envelope) => ({ envelope, packed: decodeBytes(envelope.ciphertext) }))
    .filter((item) => isWrapEnvelope(item.packed));

  let conversationKey: Uint8Array | null = null;
  for (const wrap of wraps) {
    const opened = await openWrap(wrap.packed, me.id, identity.secretKey);
    if (opened) {
      conversationKey = opened;
      writeConversationKey(me.id, conversation.id, opened);
      break;
    }
  }

  if (!conversationKey && wraps.length === 0) {
    conversationKey = readConversationKey(me.id, conversation.id) ?? createConversationKey();
    writeConversationKey(me.id, conversation.id, conversationKey);
  }

  if (conversationKey) {
    const fingerprint = publicKeys
      .map((item) => `${item.userId}:${encodeBytes(item.publicKey)}`)
      .sort()
      .join("|");
    const fingerprintKey = `safecampus.msg.${me.id}.wrap.${conversation.id}`;
    if (publicKeys.length > 0 && (wraps.length === 0 || localStorage.getItem(fingerprintKey) !== fingerprint)) {
      const packed = await sealWrap(conversationKey, publicKeys);
      await postJson(`/api/v1/conversations/${conversation.id}/envelopes`, {
        ciphertext: encodeBytes(packed),
      });
      localStorage.setItem(fingerprintKey, fingerprint);
    }
  }

  if (!conversationKey) {
    return {
      ready: false,
      waiting: "Les messages se préparent. Rouvrez ce dossier dans un instant.",
      messages: [],
    };
  }

  const messages: ChatMessage[] = [];
  for (const envelope of envelopes) {
    const packed = decodeBytes(envelope.ciphertext);
    if (!isMessageEnvelope(packed)) continue;
    const text = await openMessage(conversationKey, packed);
    messages.push({
      id: envelope.id,
      senderId: envelope.senderId,
      senderName: memberName(conversation, envelope.senderId, me.id),
      text: text ?? "Message illisible sur cet appareil.",
      createdAt: envelope.createdAt,
      mine: envelope.senderId === me.id,
    });
  }

  const knownMembers = new Set(publicKeys.map((item) => item.userId));
  const missingMembers = conversation.members.filter(
    (member) => member.userId && !knownMembers.has(member.userId),
  );
  return {
    ready: true,
    waiting:
      missingMembers.length > 0
        ? "Un membre doit encore ouvrir l’application pour recevoir les prochains messages."
        : null,
    messages,
  };
}

export async function sendPrivateMessage(
  conversation: ConversationResponse,
  envelopes: EnvelopeResponse[],
  text: string,
): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("Écrivez un message.");
  }
  if (trimmed.length > 2000) {
    throw new Error("Le message est trop long.");
  }
  const sync = await syncPrivateConversation(conversation, envelopes);
  if (!sync.ready) {
    throw new Error(sync.waiting ?? "Les messages ne sont pas encore prêts.");
  }
  const me = await api<MeResponse>("/api/v1/me");
  const conversationKey = readConversationKey(me.id, conversation.id);
  if (!conversationKey) {
    throw new Error("Les messages ne sont pas encore prêts.");
  }
  const packed = await sealMessage(conversationKey, trimmed);
  await postJson(`/api/v1/conversations/${conversation.id}/envelopes`, {
    ciphertext: encodeBytes(packed),
  });
}
