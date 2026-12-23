"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { api, fetchCsrf } from "@/lib/api";

export default function MfaPage() {
  const router = useRouter();
  const [secret, setSecret] = useState<string | null>(null);
  const [otpauthUri, setOtpauthUri] = useState<string | null>(null);
  const [totp, setTotp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function startEnroll() {
    setError(null);
    setPending(true);
    try {
      const csrf = await fetchCsrf();
      const result = await api<{ secret: string; otpauthUri: string }>("/api/v1/auth/mfa/enroll", {
        method: "POST",
        headers: { "X-CSRF-TOKEN": csrf },
      });
      setSecret(result.secret);
      setOtpauthUri(result.otpauthUri);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enrôlement impossible");
    } finally {
      setPending(false);
    }
  }

  async function confirm(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const csrf = await fetchCsrf();
      await api("/api/v1/auth/mfa/confirm", {
        method: "POST",
        headers: { "X-CSRF-TOKEN": csrf },
        body: JSON.stringify({ totp }),
      });
      router.push("/espace");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Code invalide");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="form-card stack">
      <div>
        <p className="kicker">{secret ? "Étape 2 sur 2" : "Étape 1 sur 2"}</p>
        <h1>Vérification en deux étapes</h1>
        <p className="muted">
          Les comptes d’administration et de référent doivent activer un code temporaire. Cela
          protège l’accès même si le mot de passe est connu.
        </p>
      </div>

      {!secret ? (
        <button onClick={startEnroll} disabled={pending} className="btn btn-primary btn-block">
          {pending ? "Préparation…" : "Générer mon code secret"}
        </button>
      ) : (
        <form onSubmit={confirm} className="stack">
          <div className="field">
            <span className="hint">1. Ajoutez ce secret dans votre application d’authentification.</span>
            <p className="secret">{secret}</p>
            {otpauthUri && <p className="secret">{otpauthUri}</p>}
          </div>
          <div className="field">
            <label htmlFor="totp">2. Saisissez le code à 6 chiffres affiché</label>
            <input
              id="totp"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={totp}
              onChange={(e) => setTotp(e.target.value)}
              required
            />
          </div>
          <button type="submit" disabled={pending} className="btn btn-primary btn-block">
            {pending ? "Vérification…" : "Confirmer"}
          </button>
        </form>
      )}
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
