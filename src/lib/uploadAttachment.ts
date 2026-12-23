import { apiForm, fetchCsrf } from "@/lib/api";
import { encryptAttachment, rememberAttachmentKey } from "@/lib/attachmentCrypto";
import { stripUploadBytes } from "@/lib/stripMetadata";
import type { AttachmentResponse } from "@/contracts";

export async function uploadReportAttachment(reportId: string, file: File): Promise<AttachmentResponse> {
  const cleaned = await stripUploadBytes(new Uint8Array(await file.arrayBuffer()), file.type);
  const cleanedCopy = new Uint8Array(cleaned.byteLength);
  cleanedCopy.set(cleaned);
  const cleanedFile = new File([cleanedCopy], file.name, { type: file.type || "application/octet-stream" });
  const { packed, rawKey } = await encryptAttachment(cleanedFile);
  const csrf = await fetchCsrf();
  const form = new FormData();
  form.append(
    "ciphertext",
    new Blob([packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength)], {
      type: "application/octet-stream",
    }),
    "blob.bin",
  );
  const created = await apiForm<AttachmentResponse>(`/api/v1/reports/${reportId}/attachments`, form, csrf);
  rememberAttachmentKey(created.id, rawKey);
  return created;
}
