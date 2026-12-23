"use client";

import { useEffect, useState } from "react";
import { API_BASE, api } from "@/lib/api";
import { disabledMessagingCrypto } from "@/lib/messagingCrypto";
import type { ConversationResponse, EnvelopeResponse } from "@/contracts";

export function ConversationPanel({ reportId }: { reportId: string }) {
  const [conversation, setConversation] = useState<ConversationResponse | null>(null);
  const [envelopes, setEnvelopes] = useState<EnvelopeResponse[]>([]);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let source: EventSource | null = null;
    let cancelled = false;

    async function load() {
      try {
        const current = await api<ConversationResponse>(`/api/v1/reports/${reportId}/conversation`);
        if (cancelled) return;
        setConversation(current);
        setEnvelopes(await api<EnvelopeResponse[]>(`/api/v1/conversations/${current.id}/envelopes`));
        source = new EventSource(`${API_BASE}/api/v1/conversations/${current.id}/events`, {
          withCredentials: true,
        });
        source.addEventListener("ready", () => setLive(true));
        source.addEventListener("envelope", (event) => {
          const envelope = JSON.parse((event as MessageEvent).data) as EnvelopeResponse;
          setEnvelopes((existing) =>
            existing.some((item) => item.id === envelope.id) ? existing : [...existing, envelope],
          );
        });
        source.onerror = () => setLive(false);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Conversation indisponible");
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
      source?.close();
    };
  }, [reportId]);

  if (error) {
    return (
      <p className="alert alert-error" role="alert">
        {error}
      </p>
    );
  }

  if (!conversation) {
    return <p className="muted">Ouverture de la conversation…</p>;
  }

  return (
    <section className="stack" aria-labelledby="conversation-title">
      <h3 id="conversation-title">Conversation du dossier</h3>
      <p className="alert">
        Chiffrement de bout en bout : {conversation.e2eeActive ? "actif" : "non activé"}. Le serveur
        ne reçoit que des enveloppes opaques. Aucun message en clair n’est proposé tant que
        l’interopérabilité MLS n’est pas validée.
      </p>
      <p className="muted">
        Mise à jour {live ? "instantanée" : "en reconnexion"} · {conversation.members.length}{" "}
        membre{conversation.members.length > 1 ? "s" : ""} · {envelopes.length} enveloppe
        {envelopes.length > 1 ? "s" : ""}
      </p>
      <ul className="plain-list">
        {conversation.members.map((member) => (
          <li key={member.userId}>
            <strong>{member.displayName ?? "Membre"}</strong>
            <span className="muted">{member.memberRole === "STUDENT" ? "Élève" : "Référent"}</span>
          </li>
        ))}
      </ul>
      {envelopes.length === 0 ? (
        <p className="muted">Aucune enveloppe pour le moment.</p>
      ) : (
        <ol className="plain-list">
          {envelopes.map((envelope) => (
            <li key={envelope.id}>
              <span className="muted">Enveloppe opaque reçue</span>
            </li>
          ))}
        </ol>
      )}
      <p className="muted">
        Interface crypto : {disabledMessagingCrypto.e2eeActive ? "active" : "désactivée"}.
      </p>
    </section>
  );
}
