"use client";

import { FormEvent, useEffect, useState } from "react";
import { AttachmentPanel } from "@/components/AttachmentPanel";
import { ConversationPanel } from "@/components/ConversationPanel";
import { api, fetchCsrf } from "@/lib/api";
import { categoryLabel, severityLabel, statusLabel } from "@/lib/reportLabels";
import type { ReportCategory, ReportResponse, ReportSeverity } from "@/contracts";

const CATEGORIES: ReportCategory[] = [
  "HARASSMENT",
  "VIOLENCE",
  "INTIMIDATION",
  "DISCRIMINATION",
  "OTHER",
];
const SEVERITIES: ReportSeverity[] = ["LOW", "MEDIUM", "HIGH", "IMMEDIATE"];

export function StudentReports() {
  const [reports, setReports] = useState<ReportResponse[]>([]);
  const [selected, setSelected] = useState<ReportResponse | null>(null);
  const [category, setCategory] = useState<ReportCategory>("HARASSMENT");
  const [severity, setSeverity] = useState<ReportSeverity>("MEDIUM");
  const [narrative, setNarrative] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function refresh() {
    const list = await api<ReportResponse[]>("/api/v1/reports");
    setReports(list);
  }

  useEffect(() => {
    refresh().catch((err: unknown) =>
      setError(err instanceof Error ? err.message : "Liste indisponible"),
    );
  }, []);

  async function save(submit: boolean) {
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const csrf = await fetchCsrf();
      const created = await api<ReportResponse>("/api/v1/reports", {
        method: "POST",
        headers: { "X-CSRF-TOKEN": csrf },
        body: JSON.stringify({ category, severity, narrative, submit }),
      });
      await refresh();
      setSelected(created);
      setNarrative("");
      setMessage(
        submit
          ? "Signalement envoyé. Les référents de votre établissement peuvent le lire."
          : "Brouillon enregistré. Vous pourrez l’envoyer plus tard.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible");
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
    void save(true);
  }

  return (
    <section className="grid-2">
      <form className="panel stack" onSubmit={onSubmit}>
        <h2>Nouveau signalement identifié</h2>
        <p className="muted">
          Votre nom est visible par les référents de votre établissement. Le mode anonyme n’est pas
          encore disponible. Les messages chiffrés de bout en bout ne sont pas encore activés : le
          texte est conservé pour le traitement du dossier.
        </p>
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
          <textarea
            id="narrative"
            value={narrative}
            onChange={(e) => setNarrative(e.target.value)}
            maxLength={4000}
            required
          />
        </div>
        {message && <p className="alert">{message}</p>}
        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="button" className="btn" disabled={pending} onClick={() => void save(false)}>
            Enregistrer le brouillon
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "Envoi…" : "Envoyer aux référents"}
          </button>
        </div>
      </form>

      <article className="panel stack">
        <h2>Mes signalements</h2>
        {reports.length === 0 ? (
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
          </ul>
        )}

        {selected && (
          <div className="stack">
            <h3>{categoryLabel(selected.category)}</h3>
            <p className="muted">
              {statusLabel(selected.status)}
              {selected.assignedOfficerName ? ` · ${selected.assignedOfficerName}` : ""}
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
                Envoyer ce brouillon
              </button>
            )}
            {selected.status !== "DRAFT" && (
              <>
                <ConversationPanel reportId={selected.id} />
                <AttachmentPanel reportId={selected.id} />
              </>
            )}
          </div>
        )}
      </article>
    </section>
  );
}
