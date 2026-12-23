import type { ReportCategory, ReportSeverity, ReportStatus } from "@/contracts";

export function categoryLabel(category: ReportCategory) {
  switch (category) {
    case "HARASSMENT":
      return "Harcèlement";
    case "VIOLENCE":
      return "Violence";
    case "INTIMIDATION":
      return "Intimidation";
    case "DISCRIMINATION":
      return "Discrimination";
    default:
      return "Autre situation";
  }
}

export function severityLabel(severity: ReportSeverity) {
  switch (severity) {
    case "LOW":
      return "Faible";
    case "MEDIUM":
      return "Modérée";
    case "HIGH":
      return "Élevée";
    default:
      return "Danger immédiat";
  }
}

export function statusLabel(status: ReportStatus) {
  switch (status) {
    case "DRAFT":
      return "Non envoyé";
    case "SUBMITTED":
      return "Envoyé";
    case "RECEIVED":
      return "Reçu";
    case "ACKNOWLEDGED":
      return "Pris en charge";
    case "IN_PROGRESS":
      return "En traitement";
    case "RESOLVED":
      return "Résolu";
    default:
      return "Clôturé";
  }
}

export function reporterModeLabel(mode: "IDENTIFIED" | "ANONYMOUS") {
  return mode === "ANONYMOUS" ? "Anonyme auprès des référents" : "Identifié";
}

export function reporterNameLabel(report: { reporterMode: "IDENTIFIED" | "ANONYMOUS"; reporterDisplayName: string | null }) {
  if (report.reporterMode === "ANONYMOUS" && !report.reporterDisplayName) {
    return "Élève anonyme";
  }
  return report.reporterDisplayName ?? "Élève";
}

export const NEXT_STATUS: Partial<Record<ReportStatus, ReportStatus>> = {
  RECEIVED: "ACKNOWLEDGED",
  ACKNOWLEDGED: "IN_PROGRESS",
  IN_PROGRESS: "RESOLVED",
  RESOLVED: "CLOSED",
};
