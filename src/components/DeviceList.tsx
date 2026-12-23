"use client";

import { useEffect, useState } from "react";
import { api, fetchCsrf } from "@/lib/api";
import type { DeviceResponse } from "@/contracts";

export function DeviceList() {
  const [devices, setDevices] = useState<DeviceResponse[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setDevices(await api<DeviceResponse[]>("/api/v1/me/devices"));
  }

  useEffect(() => {
    refresh().catch((err: unknown) =>
      setError(err instanceof Error ? err.message : "Appareils indisponibles"),
    );
  }, []);

  async function revoke(id: string) {
    const csrf = await fetchCsrf();
    await api(`/api/v1/me/devices/${id}`, {
      method: "DELETE",
      headers: { "X-CSRF-TOKEN": csrf },
    });
    await refresh();
  }

  return (
    <section className="panel stack">
      <h2>Appareils</h2>
      <p className="muted">Révoquez un appareil perdu. Cela ne remplace pas un verrouillage local.</p>
      {devices.length === 0 ? (
        <p className="muted">Aucun appareil enregistré pour le moment.</p>
      ) : (
        <ul className="plain-list">
          {devices.map((device) => (
            <li key={device.id}>
              <strong>{device.platform}</strong>
              <span className="muted">{device.status === "REVOKED" ? "Révoqué" : "Actif"}</span>
              {device.status !== "REVOKED" && (
                <button type="button" className="btn" onClick={() => void revoke(device.id)}>
                  Révoquer
                </button>
              )}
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
