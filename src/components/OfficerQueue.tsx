"use client";

import { useEffect, useState } from "react";
import { AttachmentPanel } from "@/components/AttachmentPanel";
import { ConversationPanel } from "@/components/ConversationPanel";
import { api, fetchCsrf } from "@/lib/api";
import { NEXT_STATUS, categoryLabel, severityLabel, statusLabel } from "@/lib/reportLabels";
import type {
  DashboardSummaryResponse,
  OfficerSummaryResponse,
  ReportResponse,
} from "@/contracts";

export function OfficerQueue({ officerId }: { officerId: string }) {
  const [reports, setReports] = useState<ReportResponse[]>([]);
  const [officers, setOfficers] = useState<OfficerSummaryResponse[]>([]);
  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null);
  const [selected, setSelected] = useState<ReportResponse | null>(null);
  const [assignee, setAssignee] = useState(officerId);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function refresh() {
    const [list, people, dash] = await Promise.all([
      api<ReportResponse[]>("/api/v1/reports"),
      api<OfficerSummaryResponse[]>("/api/v1/officers"),
      api<DashboardSummaryResponse>("/api/v1/dashboard/summary"),
    ]);
    setReports(list);
    setOfficers(people);
    setSummary(dash);
  }

  useEffect(() => {
    refresh().catch((err: unknown) =>
      setError(err instanceof Error ? err.message : "File indisponible"),
    );
  }, []);

  async function openReport(id: string) {
    setError(null);
    try {
      const report = await api<ReportResponse>(`/api/v1/reports/${id}`);
      setSelected(report);
      setAssignee(report.assignedOfficerId ?? officerId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dossier indisponible");
    }
  }

  async function mutate(path: string, method: string, body?: unknown) {
    if (!selected) return;
    setPending(true);
    setError(null);
    try {
      const csrf = await fetchCsrf();
      const updated = await api<ReportResponse>(path, {
        method,
        headers: { "X-CSRF-TOKEN": csrf },
        body: body ? JSON.stringify(body) : undefined,
      });
      setSelected(updated);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action impossible");
    } finally {
      setPending(false);
    }
  }

  const next = selected ? NEXT_STATUS[selected.status] : undefined;

  return (
    <section className="stack">
      {summary && (
        <article className="panel">
          <h2>File de l’établissement</h2>
          <p className="muted">
            {summary.total} dossier{summary.total > 1 ? "s" : ""} reçu{summary.total > 1 ? "s" : ""}.
            {summary.byStatus.RECEIVED ? ` ${summary.byStatus.RECEIVED} à prendre en charge.` : ""}
          </p>
        </article>
      )}
      <section className="grid-2">
        <article className="panel">
          <h2>Signalements</h2>
          {reports.length === 0 ? (
            <p className="muted">Aucun signalement reçu.</p>
          ) : (
            <ul className="plain-list">
              {reports.map((report) => (
                <li key={report.id}>
                  <button type="button" className="linkish" onClick={() => void openReport(report.id)}>
                    <strong>
                      {categoryLabel(report.category)} · {report.reporterDisplayName}
                    </strong>
                    <span className="muted">
                      {statusLabel(report.status)} · {severityLabel(report.severity)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </article>
        <article className="panel stack">
          <h2>Dossier</h2>
          {!selected ? (
            <p className="muted">Choisissez un signalement pour le traiter.</p>
          ) : (
            <>
              <p className="muted">
                Signalement identifié de {selected.reporterDisplayName}. Le dépôt d’enveloppes est
                prêt. Le chiffrement de bout en bout n’est pas activé.
              </p>
              {selected.severity === "IMMEDIATE" && (
                <p className="alert">
                  Gravité immédiate. Si une personne est en danger maintenant, orientez vers les
                  secours. L’application ne remplace pas le 117.
                </p>
              )}
              <p>{selected.narrative}</p>
              <p className="muted">
                {statusLabel(selected.status)} · {severityLabel(selected.severity)}
                {selected.assignedOfficerName ? ` · ${selected.assignedOfficerName}` : " · Non affecté"}
              </p>
              <div className="field">
                <label htmlFor="assignee">Affecter à</label>
                <select
                  id="assignee"
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                >
                  {officers.map((officer) => (
                    <option key={officer.id} value={officer.id}>
                      {officer.displayName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  disabled={pending}
                  onClick={() =>
                    void mutate(`/api/v1/reports/${selected.id}/assignments`, "POST", {
                      officerId: assignee,
                    })
                  }
                >
                  Enregistrer l’affectation
                </button>
                {next && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={pending}
                    onClick={() =>
                      void mutate(`/api/v1/reports/${selected.id}/status`, "PATCH", { status: next })
                    }
                  >
                    Passer à « {statusLabel(next)} »
                  </button>
                )}
                {selected.status !== "CLOSED" && selected.severity !== "IMMEDIATE" && (
                  <button
                    type="button"
                    className="btn"
                    disabled={pending}
                    onClick={() =>
                      void mutate(`/api/v1/reports/${selected.id}/escalations`, "POST", {
                        severity: "HIGH",
                        reasonCode: "ESCALATE",
                      })
                    }
                  >
                    Escalader
                  </button>
                )}
              </div>
              <ConversationPanel reportId={selected.id} />
              <AttachmentPanel reportId={selected.id} />
            </>
          )}
          {error && (
            <p className="alert alert-error" role="alert">
              {error}
            </p>
          )}
        </article>
      </section>
    </section>
  );
}
