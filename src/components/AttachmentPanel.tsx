"use client";

import { FormEvent, useEffect, useState } from "react";
import { api, apiBytes } from "@/lib/api";
import { decryptAttachment, readAttachmentKey } from "@/lib/attachmentCrypto";
import { uploadReportAttachment } from "@/lib/uploadAttachment";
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
      await uploadReportAttachment(reportId, file);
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
          "Ce fichier ne peut être ouvert que sur l’appareil qui l’a envoyé.",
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
        Le fichier est protégé sur cet appareil avant l’envoi. Les photos perdent leur lieu et
        leurs autres informations cachées avant l’envoi. Pour l’instant, seule la personne
        qui l’a envoyé peut le rouvrir, dans le même navigateur. Utilisez « Ouvrir sur cet
        appareil » pour le relire ici.
      </p>
      <form className="stack" onSubmit={(event) => void onSubmit(event)}>
        <div className="field">
          <label htmlFor={`file-${reportId}`}>Ajouter un fichier</label>
          <input id={`file-${reportId}`} name="file" type="file" required />
        </div>
        <button type="submit" className="btn" disabled={pending}>
          {pending ? "Envoi…" : "Envoyer le fichier"}
        </button>
      </form>
      {items.length === 0 ? (
        <p className="muted">Aucune pièce jointe.</p>
      ) : (
        <ul className="plain-list">
          {items.map((item) => (
            <li key={item.id}>
              <span>Fichier protégé</span>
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
