import { api, fetchCsrf } from "@/lib/api";
import type { AttachmentResponse, ConversationResponse, MeResponse } from "@/contracts";

const ATTACHMENT_KEY_PREFIX = "netsyscore.attachment.";

export async function forgetReportLocalData(reportId: string) {
  const me = await api<MeResponse>("/api/v1/me").catch(() => null);
  try {
    const items = await api<AttachmentResponse[]>(`/api/v1/reports/${reportId}/attachments`);
    for (const item of items) {
      sessionStorage.removeItem(ATTACHMENT_KEY_PREFIX + item.id);
    }
  } catch {
    // Le dossier peut déjà être inaccessible.
  }
  try {
    const conversation = await api<ConversationResponse>(`/api/v1/reports/${reportId}/conversation`);
    if (me) {
      localStorage.removeItem(`safecampus.msg.${me.id}.conv.${conversation.id}`);
      localStorage.removeItem(`safecampus.msg.${me.id}.wrap.${conversation.id}`);
    }
  } catch {
    // Pas de conversation pour ce dossier.
  }
}

export async function deleteIdentifiedReport(reportId: string) {
  await forgetReportLocalData(reportId);
  const csrf = await fetchCsrf();
  await api(`/api/v1/reports/${reportId}`, {
    method: "DELETE",
    headers: { "X-CSRF-TOKEN": csrf },
  });
}

export async function deleteAllIdentifiedReports() {
  const reports = await api<{ id: string }[]>("/api/v1/reports");
  for (const report of reports) {
    await forgetReportLocalData(report.id);
  }
  const csrf = await fetchCsrf();
  await api("/api/v1/reports", {
    method: "DELETE",
    headers: { "X-CSRF-TOKEN": csrf },
  });
}
