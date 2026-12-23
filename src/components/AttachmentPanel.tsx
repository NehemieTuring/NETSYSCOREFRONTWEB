"use client";

import { FormEvent, useEffect, useState } from "react";
import { api, apiBytes, apiForm, fetchCsrf } from "@/lib/api";
import {
  decryptAttachment,
  encryptAttachment,
  readAttachmentKey,
  rememberAttachmentKey,
} from "@/lib/attachmentCrypto";
import type { AttachmentResponse } from "@/contracts";

export function AttachmentPanel({ reportId }: { reportId: string }) {
  const [items, setItems] = useState<AttachmentResponse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function refresh() {
    setItems(await api<AttachmentResponse[]>(`/api/v1/reports/${reportId}/attachments`));
  }

  useEffect(() => {
    refresh().catch((err: unknown) =>
      setError(err instanceof Error ? err.message : "Pièces jointes indisponibles"),
    );
  }, [reportId]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = event.currentTarget.elements.namedItem("file") as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    setPending(true);
    setError(null);
    try {
      const { packed, rawKey } = await encryptAttachment(file);
      const csrf = await fetchCsrf();
      const form = new FormData();
      form.append(
        "ciphertext",
        new Blob([packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength)], {
          type: "application/octet-stream",
        }),
        "blob.bin",
      );
      const created = await apiForm<AttachmentResponse>(
        `/api/v1/reports/${reportId}/attachments`,
        form,
        csrf,
      );
      rememberAttachmentKey(created.id, rawKey);
      input.value = "";
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Envoi impossible");
    } finally {
      setPending(false);
    }
  }

  async function openLocal(id: string) {
    setError(null);
    try {
      const key = readAttachmentKey(id);
      if (!key) {
        throw new Error(
          "La clé de ce fichier n’est pas sur cet appareil. Le partage E2EE n’est pas encore actif.",
        );
      }
      const packed = await apiBytes(`/api/v1/attachments/${id}`);
      const blob = await decryptAttachment(packed, key);
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ouverture impossible");
    }
  }

  return (
    <section className="stack">
      <h3>Pièces jointes</h3>
      <p className="muted">
        Le fichier est chiffré sur cet appareil avant l’envoi. Le serveur ne stocke que le
        ciphertext. Les autres membres ne peuvent pas encore l’ouvrir : le partage de clé attend
        l’activation E2EE.
      </p>
      <form className="stack" onSubmit={(event) => void onSubmit(event)}>
        <div className="field">
          <label htmlFor={`file-${reportId}`}>Ajouter un fichier</label>
          <input id={`file-${reportId}`} name="file" type="file" required />
        </div>
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Chiffrement…" : "Envoyer le fichier chiffré"}
        </button>
      </form>
      {items.length === 0 ? (
        <p className="muted">Aucune pièce jointe.</p>
      ) : (
        <ul className="plain-list">
          {items.map((item) => (
            <li key={item.id}>
              <span>Fichier chiffré · {item.byteSize} octets</span>
              <button type="button" className="btn" onClick={() => void openLocal(item.id)}>
                Ouvrir sur cet appareil
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
