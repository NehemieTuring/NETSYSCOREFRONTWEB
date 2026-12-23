"use client";

import { useEffect, useState } from "react";
import { api, fetchCsrf } from "@/lib/api";
import type { NotificationResponse } from "@/contracts";

export function NotificationList() {
  const [items, setItems] = useState<NotificationResponse[]>([]);

  async function refresh() {
    setItems(await api<NotificationResponse[]>("/api/v1/notifications"));
  }

  useEffect(() => {
    refresh().catch(() => undefined);
    const timer = window.setInterval(() => {
      refresh().catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(timer);
  }, []);

  async function markRead(id: string) {
    const csrf = await fetchCsrf();
    await api(`/api/v1/notifications/${id}/read`, {
      method: "POST",
      headers: { "X-CSRF-TOKEN": csrf },
    });
    await refresh();
  }

  if (items.length === 0) {
    return null;
  }

  return (
    <section className="panel stack" aria-labelledby="notifications-title">
      <h2 id="notifications-title">Mises à jour</h2>
      <ul className="plain-list">
        {items.slice(0, 8).map((item) => (
          <li key={item.id}>
            <span>{item.body}</span>
            {!item.readAt && (
              <button type="button" className="btn" onClick={() => void markRead(item.id)}>
                Marquer comme lue
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
