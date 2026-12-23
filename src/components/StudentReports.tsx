"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { AttachmentPanel } from "@/components/AttachmentPanel";
import { ConversationPanel } from "@/components/ConversationPanel";
import { api, fetchCsrf } from "@/lib/api";
import { uploadReportAttachment } from "@/lib/uploadAttachment";
import {
  deleteAllAnonymousReports,
  deleteAnonymousReport,
  loadAnonymousReport,
  readLocalAnonymousReports,
  submitAnonymousReport,
} from "@/lib/anonymousCrypto";
import { deleteAllIdentifiedReports, deleteIdentifiedReport } from "@/lib/reportCleanup";
import { categoryLabel, reporterModeLabel, severityLabel, statusLabel } from "@/lib/reportLabels";
import type { ReportCategory, ReportResponse, ReportSeverity } from "@/contracts";

const CATEGORIES: ReportCategory[] = [
  "HARASSMENT",
  "VIOLENCE",
  "INTIMIDATION",
  "DISCRIMINATION",
  "OTHER",
];
const SEVERITIES: ReportSeverity[] = ["LOW", "MEDIUM", "HIGH", "IMMEDIATE"];

export function StudentReports({ schoolId }: { schoolId: string }) {
  const [reports, setReports] = useState<ReportResponse[]>([]);
  const [anonymousReports, setAnonymousReports] = useState<ReportResponse[]>([]);
  const [selected, setSelected] = useState<ReportResponse | null>(null);
  const [category, setCategory] = useState<ReportCategory>("HARASSMENT");
  const [severity, setSeverity] = useState<ReportSeverity>("MEDIUM");
  const [narrative, setNarrative] = useState("");
  const [reporterMode, setReporterMode] = useState<"IDENTIFIED" | "ANONYMOUS">("IDENTIFIED");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  async function refresh() {
    const list = await api<ReportResponse[]>("/api/v1/reports");
    setReports(list);
    const local = readLocalAnonymousReports().filter((item) => item.schoolId === schoolId);
    const loaded = await Promise.all(
      local.map((item) => loadAnonymousReport(item).catch(() => null)),
    );
    setAnonymousReports(loaded.filter((item): item is ReportResponse => item !== null));
  }

  useEffect(() => {
    refresh().catch((err: unknown) =>
      setError(err instanceof Error ? err.message : "Liste indisponible"),
    );
  }, [schoolId]);

  async function uploadPendingFiles(reportId: string) {
    for (const file of pendingFiles) {
      await uploadReportAttachment(reportId, file);
    }
  }

  async function save() {
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      if (reporterMode === "ANONYMOUS") {
        if (pendingFiles.length > 0) {
          throw new Error("Pour joindre un fichier, indiquez votre nom.");
        }
        await submitAnonymousReport({ schoolId, category, severity, narrative });
        await refresh();
        setNarrative("");
        setMessage(
          "Signalement envoyé anonymement. Les référents ne voient pas votre nom.",
        );
        return;
      }
      const csrf = await fetchCsrf();
      const created = await api<ReportResponse>("/api/v1/reports", {
        method: "POST",
        headers: { "X-CSRF-TOKEN": csrf },
        body: JSON.stringify({ category, severity, narrative, submit: true }),
      });
      try {
        await uploadPendingFiles(created.id);
      } catch {
        await refresh();
        setSelected(created);
        setNarrative("");
        setPendingFiles([]);
        throw new Error("Le signalement a été enregistré, mais le fichier n’a pas pu être envoyé.");
      }
      await refresh();
      setSelected(created);
      setNarrative("");
      setPendingFiles([]);
      setMessage("Signalement envoyé. Les référents de votre établissement peuvent le lire.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Envoi impossible");
    } finally {
      setPending(false);
    }
  }

  async function submitDraft(id: string) {
    setPending(true);
    setError(null);
    try {
      const csrf = await fetchCsrf();
      const updated = await api<ReportResponse>(`/api/v1/reports/${id}/submit`, {
        method: "POST",
        headers: { "X-CSRF-TOKEN": csrf },
      });
      await refresh();
      setSelected(updated);
      setMessage("Signalement envoyé. Les référents de votre établissement peuvent le lire.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Envoi impossible");
    } finally {
      setPending(false);
    }
  }

  async function openReport(id: string) {
    setError(null);
    try {
      setSelected(await api<ReportResponse>(`/api/v1/reports/${id}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dossier indisponible");
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void save();
  }

  async function removeSelected() {
    if (!selected) return;
    if (!window.confirm("Supprimer ce signalement ? Le texte, les fichiers et les messages de ce dossier seront effacés.")) {
      return;
    }
    setPending(true);
    setError(null);
    try {
      if (selected.reporterMode === "ANONYMOUS") {
        const local = readLocalAnonymousReports().find((item) => item.id === selected.id);
        if (!local) {
          throw new Error("Ce signalement anonyme n’est plus disponible sur ce navigateur.");
        }
        await deleteAnonymousReport(local);
      } else {
        await deleteIdentifiedReport(selected.id);
      }
      setSelected(null);
      await refresh();
      setMessage("Signalement supprimé.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible");
    } finally {
      setPending(false);
    }
  }

  async function removeAll() {
    if (!window.confirm("Supprimer tous vos signalements ? Le texte, les fichiers et les messages de ces dossiers seront effacés.")) {
      return;
    }
    setPending(true);
    setError(null);
    try {
      await deleteAllIdentifiedReports();
      await deleteAllAnonymousReports(schoolId);
      setSelected(null);
      await refresh();
      setMessage("Tous vos signalements ont été supprimés.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="grid-2">
      <form className="panel stack" onSubmit={onSubmit}>
        <h2>Nouveau signalement</h2>
        <p className="muted">
          Vous pouvez envoyer un signalement en indiquant votre nom, ou anonymement. Les messages
          privés restent lisibles uniquement par les personnes de ce dossier.
        </p>
        <fieldset className="field">
          <legend>Visibilité de votre identité</legend>
          <label className="choice">
            <input
              type="radio"
              name="reporterMode"
              value="IDENTIFIED"
              checked={reporterMode === "IDENTIFIED"}
              onChange={() => setReporterMode("IDENTIFIED")}
            />
            Identifié : les référents voient votre nom.
          </label>
          <label className="choice">
            <input
              type="radio"
              name="reporterMode"
              value="ANONYMOUS"
              checked={reporterMode === "ANONYMOUS"}
              onChange={() => setReporterMode("ANONYMOUS")}
            />
            Anonymement
          </label>
          {reporterMode === "ANONYMOUS" && (
            <p className="hint">
              Les référents ne voient ni votre nom, ni votre e-mail. Il faut au moins 3 élèves
              inscrits. Conservez ce navigateur pour retrouver vos signalements.
            </p>
          )}
        </fieldset>
        <p className="alert">
          En cas de danger immédiat, n’attendez pas cette application. Ouvrez la page Urgence ou
          appelez le 117.
        </p>
        <div className="field">
          <label htmlFor="category">Catégorie</label>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ReportCategory)}
          >
            {CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {categoryLabel(value)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="severity">Gravité</label>
          <select
            id="severity"
            value={severity}
            onChange={(e) => setSeverity(e.target.value as ReportSeverity)}
          >
            {SEVERITIES.map((value) => (
              <option key={value} value={value}>
                {severityLabel(value)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="narrative">Ce qui s’est passé</label>
          <div className="narrative-box">
            <textarea
              id="narrative"
              value={narrative}
              onChange={(e) => setNarrative(e.target.value)}
              maxLength={4000}
              required
            />
            <button
              type="button"
              className="attach-btn"
              aria-label="Joindre un fichier"
              onClick={() => fileInput.current?.click()}
            >
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                <path
                  d="M16.5 6.5v9.25a4.25 4.25 0 1 1-8.5 0V6.75a2.75 2.75 0 1 1 5.5 0v8.5a1.25 1.25 0 1 1-2.5 0V7.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <input
              ref={fileInput}
              type="file"
              hidden
              multiple
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                if (files.length > 0) {
                  setPendingFiles((current) => [...current, ...files]);
                }
                event.target.value = "";
              }}
            />
          </div>
          {pendingFiles.length > 0 && (
            <ul className="pending-files">
              {pendingFiles.map((file, index) => (
                <li key={`${file.name}-${index}`}>
                  <span>{file.name}</span>
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      setPendingFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))
                    }
                  >
                    Retirer
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {message && <p className="alert">{message}</p>}
        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Envoi…" : "Envoyer aux référents"}
          </button>
        </div>
      </form>

      <article className="panel stack">
        <h2>Mes signalements</h2>
        {(reports.length > 0 || anonymousReports.length > 0) && (
          <button type="button" className="btn" disabled={pending} onClick={() => void removeAll()}>
            Supprimer tous mes signalements
          </button>
        )}
        {reports.length === 0 && anonymousReports.length === 0 ? (
          <p className="muted">Aucun signalement pour le moment.</p>
        ) : (
          <ul className="plain-list">
            {reports.map((report) => (
              <li key={report.id}>
                <button type="button" className="linkish" onClick={() => void openReport(report.id)}>
                  <strong>{categoryLabel(report.category)}</strong>
                  <span className="muted">
                    {statusLabel(report.status)} · {severityLabel(report.severity)}
                  </span>
                </button>
              </li>
            ))}
            {anonymousReports.map((report) => (
              <li key={report.id}>
                <button type="button" className="linkish" onClick={() => setSelected(report)}>
                  <strong>{categoryLabel(report.category)}</strong>
                  <span className="muted">
                    {reporterModeLabel(report.reporterMode)} · {statusLabel(report.status)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {selected && (
          <div className="stack">
            <h3>{categoryLabel(selected.category)}</h3>
            <p className="muted">
              {statusLabel(selected.status)} · {reporterModeLabel(selected.reporterMode)}
            </p>
            <p>{selected.narrative}</p>
            {selected.statusEvents.length > 0 && (
              <ol className="plain-list">
                {selected.statusEvents.map((event) => (
                  <li key={`${event.createdAt}-${event.newStatus}`}>
                    <span className="muted">{statusLabel(event.newStatus)}</span>
                  </li>
                ))}
              </ol>
            )}
            {selected.status === "DRAFT" && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={pending}
                onClick={() => void submitDraft(selected.id)}
              >
                Envoyer aux référents
              </button>
            )}
            {selected.status !== "DRAFT" && selected.reporterMode === "IDENTIFIED" && (
              <ConversationPanel reportId={selected.id} />
            )}
            {selected.reporterMode === "IDENTIFIED" && <AttachmentPanel reportId={selected.id} />}
            <button type="button" className="btn" disabled={pending} onClick={() => void removeSelected()}>
              Supprimer ce signalement
            </button>
          </div>
        )}
      </article>
    </section>
  );
}
