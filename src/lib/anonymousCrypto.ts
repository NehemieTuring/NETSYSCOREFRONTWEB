import { API_BASE, api, fetchCsrf } from "@/lib/api";
import type { ReportCategory, ReportResponse, ReportSeverity } from "@/contracts";

const IDENTITY_KEY = "netsyscore.zkp.identity";
const REPORTS_KEY = "netsyscore.zkp.reports";

export type AnonymousLocalReport = {
  id: string;
  retrievalSecret: string;
  schoolId: string;
};

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((value) => {
    binary += String.fromCharCode(value);
  });
  return btoa(binary);
}

function base64ToBytes(value: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function anonymousFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: "omit",
  });
  if (!response.ok) {
    let message = "La requête anonyme a échoué.";
    try {
      const body = (await response.json()) as { message?: string };
      if (body.message) message = body.message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function readLocalAnonymousReports(): AnonymousLocalReport[] {
  const raw = localStorage.getItem(REPORTS_KEY);
  return raw ? (JSON.parse(raw) as AnonymousLocalReport[]) : [];
}

function writeLocalAnonymousReports(reports: AnonymousLocalReport[]) {
  localStorage.setItem(REPORTS_KEY, JSON.stringify(reports));
}

async function loadIdentity() {
  const { Identity } = await import("@semaphore-protocol/identity");
  const exported = localStorage.getItem(IDENTITY_KEY);
  if (exported) {
    return Identity.import(exported);
  }
  const identity = new Identity();
  localStorage.setItem(IDENTITY_KEY, identity.export());
  return identity;
}

export async function enrollAnonymousMembership(schoolId: string) {
  const { RSABSSA } = await import("@cloudflare/blindrsa-ts");
  const identity = await loadIdentity();
  const suite = RSABSSA.SHA384.PSS.Randomized();
  const issuer = await anonymousFetch<{ publicKeySpki: string }>("/api/v1/anonymous/issuer-key");
  const publicKey = await crypto.subtle.importKey(
    "spki",
    base64ToBytes(issuer.publicKeySpki),
    { name: "RSA-PSS", hash: "SHA-384" },
    true,
    ["verify"],
  );
  const preparedMsg = suite.prepare(new TextEncoder().encode(identity.commitment.toString()));
  const { blindedMsg, inv } = await suite.blind(publicKey, preparedMsg);
  const csrf = await fetchCsrf();
  let signature: Uint8Array;
  try {
    const enrolled = await api<{ blindSignature: string }>("/api/v1/anonymous/enroll", {
      method: "POST",
      headers: { "X-CSRF-TOKEN": csrf },
      body: JSON.stringify({ blindedMessage: bytesToBase64(blindedMsg) }),
    });
    signature = await suite.finalize(
      publicKey,
      preparedMsg,
      base64ToBytes(enrolled.blindSignature),
      inv,
    );
    localStorage.setItem(
      `netsyscore.zkp.credential.${schoolId}`,
      JSON.stringify({
        commitment: identity.commitment.toString(),
        preparedMessage: bytesToBase64(preparedMsg),
        signature: bytesToBase64(signature),
      }),
    );
  } catch (err) {
    const stored = localStorage.getItem(`netsyscore.zkp.credential.${schoolId}`);
    if (!stored) {
      throw err;
    }
    const credential = JSON.parse(stored) as { preparedMessage: string; signature: string };
    signature = base64ToBytes(credential.signature);
    await anonymousFetch(`/api/v1/anonymous/members`, {
      method: "POST",
      body: JSON.stringify({
        schoolId,
        commitment: identity.commitment.toString(),
        preparedMessage: credential.preparedMessage,
        signature: credential.signature,
      }),
    }).catch(() => undefined);
    return;
  }
  await anonymousFetch(`/api/v1/anonymous/members`, {
    method: "POST",
    body: JSON.stringify({
      schoolId,
      commitment: identity.commitment.toString(),
      preparedMessage: bytesToBase64(preparedMsg),
      signature: bytesToBase64(signature),
    }),
  }).catch((err: unknown) => {
    if (!(err instanceof Error) || !err.message.includes("deja inscrit")) {
      throw err;
    }
  });
}

export async function submitAnonymousReport(input: {
  schoolId: string;
  category: ReportCategory;
  severity: ReportSeverity;
  narrative: string;
}) {
  const { Group } = await import("@semaphore-protocol/group");
  const { generateProof } = await import("@semaphore-protocol/proof");
  const identity = await loadIdentity();
  const groupInfo = await anonymousFetch<{ members: string[]; memberCount: number; minGroupSize: number }>(
    `/api/v1/anonymous/groups/${input.schoolId}`,
  );
  if (groupInfo.memberCount < groupInfo.minGroupSize) {
    throw new Error(
      `Il faut au moins ${groupInfo.minGroupSize} élèves inscrits pour envoyer un signalement anonymement. Pour le moment, ${groupInfo.memberCount} élève(s) sont inscrits.`,
    );
  }
  if (!groupInfo.members.includes(identity.commitment.toString())) {
    await enrollAnonymousMembership(input.schoolId);
  }
  const refreshed = await anonymousFetch<{ members: string[] }>(`/api/v1/anonymous/groups/${input.schoolId}`);
  const group = new Group(refreshed.members.map((value) => BigInt(value)));
  const narrative = input.narrative.trim();
  const message = `0x${await sha256Hex(`${input.category}|${input.severity}|${narrative}`)}`;
  const scopeNonce = crypto.randomUUID();
  const scope = `0x${await sha256Hex(`netsyscore:${input.schoolId}:${scopeNonce}`)}`;
  const proof = await generateProof(identity, group, message, scope);
  const created = await anonymousFetch<{ id: string; retrievalSecret: string }>("/api/v1/anonymous/reports", {
    method: "POST",
    body: JSON.stringify({
      schoolId: input.schoolId,
      category: input.category,
      severity: input.severity,
      narrative,
      scopeNonce,
      proof,
    }),
  });
  const local = readLocalAnonymousReports();
  local.unshift({ id: created.id, retrievalSecret: created.retrievalSecret, schoolId: input.schoolId });
  writeLocalAnonymousReports(local);
  return created;
}

export async function loadAnonymousReport(report: AnonymousLocalReport) {
  return anonymousFetch<ReportResponse>("/api/v1/anonymous/reports/status", {
    method: "POST",
    body: JSON.stringify({
      reportId: report.id,
      retrievalSecret: report.retrievalSecret,
    }),
  });
}

export async function deleteAnonymousReport(report: AnonymousLocalReport) {
  await anonymousFetch("/api/v1/anonymous/reports/delete", {
    method: "POST",
    body: JSON.stringify({
      reportId: report.id,
      retrievalSecret: report.retrievalSecret,
    }),
  });
  writeLocalAnonymousReports(readLocalAnonymousReports().filter((item) => item.id !== report.id));
}

export async function deleteAllAnonymousReports(schoolId: string) {
  const local = readLocalAnonymousReports().filter((item) => item.schoolId === schoolId);
  for (const report of local) {
    await deleteAnonymousReport(report);
  }
}
