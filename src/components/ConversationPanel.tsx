"use client";

import { FormEvent, useEffect, useState } from "react";
import { API_BASE, api } from "@/lib/api";
import { sendPrivateMessage, syncPrivateConversation, type ChatMessage } from "@/lib/privateMessages";
import type { ConversationResponse, EnvelopeResponse } from "@/contracts";

function formatTime(value: string) {
  return new Date(value).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ConversationPanel({ reportId }: { reportId: string }) {
  const [conversation, setConversation] = useState<ConversationResponse | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [waiting, setWaiting] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let source: EventSource | null = null;
    let cancelled = false;
    let current: ConversationResponse | null = null;

    async function refresh(active: ConversationResponse) {
      const envelopes = await api<EnvelopeResponse[]>(`/api/v1/conversations/${active.id}/envelopes`);
      const sync = await syncPrivateConversation(active, envelopes);
      const latest = sync.ready
        ? await api<EnvelopeResponse[]>(`/api/v1/conversations/${active.id}/envelopes`)
        : envelopes;
      const settled = latest === envelopes ? sync : await syncPrivateConversation(active, latest);
      if (cancelled) return;
      setMessages(settled.messages);
      setWaiting(settled.waiting);
      setReady(settled.ready);
    }

    async function load() {
      try {
        const opened = await api<ConversationResponse>(`/api/v1/reports/${reportId}/conversation`);
        if (cancelled) return;
        current = opened;
        setConversation(opened);
        await refresh(opened);
        source = new EventSource(`${API_BASE}/api/v1/conversations/${opened.id}/events`, {
          withCredentials: true,
        });
        source.addEventListener("ready", () => setLive(true));
        source.addEventListener("envelope", () => {
          if (current) {
            refresh(current).catch(() => undefined);
          }
        });
        source.onerror = () => setLive(false);
        timer = setInterval(() => {
          if (current) {
            refresh(current).catch(() => undefined);
          }
        }, 2000);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Conversation indisponible");
        }
      }
    }

    let timer: ReturnType<typeof setInterval> | null = null;
    void load();
    return () => {
      cancelled = true;
      source?.close();
      if (timer) clearInterval(timer);
    };
  }, [reportId]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!conversation) return;
    setPending(true);
    setError(null);
    try {
      const envelopes = await api<EnvelopeResponse[]>(`/api/v1/conversations/${conversation.id}/envelopes`);
      await sendPrivateMessage(conversation, envelopes, draft);
      setDraft("");
      const latest = await api<EnvelopeResponse[]>(`/api/v1/conversations/${conversation.id}/envelopes`);
      const sync = await syncPrivateConversation(conversation, latest);
      setMessages(sync.messages);
      setWaiting(sync.waiting);
      setReady(sync.ready);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Envoi impossible");
    } finally {
      setPending(false);
    }
  }

  if (error && !conversation) {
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
      <p className="muted">
        Ces messages ne sont lisibles que par les personnes de ce dossier. Mise à jour{" "}
        {live ? "instantanée" : "en reconnexion"}.
      </p>
      <ul className="plain-list">
        {conversation.members.map((member, index) => (
          <li key={member.userId ?? `${member.memberRole}-${index}`}>
            <strong>{member.displayName ?? "Membre"}</strong>
            <span className="muted">{member.memberRole === "STUDENT" ? "Élève" : "Référent"}</span>
          </li>
        ))}
      </ul>
      {messages.length === 0 ? (
        <p className="muted">Aucun message pour le moment.</p>
      ) : (
        <ol className="message-list">
          {messages.map((message) => (
            <li key={message.id} className={message.mine ? "message-mine" : undefined}>
              <strong>{message.senderName}</strong>
              <span className="muted">{formatTime(message.createdAt)}</span>
              <p>{message.text}</p>
            </li>
          ))}
        </ol>
      )}
      {waiting && <p className="muted">{waiting}</p>}
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      <form className="stack" onSubmit={(event) => void onSubmit(event)}>
        <div className="field">
          <label htmlFor={`message-${reportId}`}>Votre message</label>
          <textarea
            id={`message-${reportId}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={2000}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={pending || !ready}>
          {pending ? "Envoi…" : "Envoyer le message"}
        </button>
      </form>
    </section>
  );
}
