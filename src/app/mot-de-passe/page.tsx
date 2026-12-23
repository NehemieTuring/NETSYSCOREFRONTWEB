"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { api, fetchCsrf } from "@/lib/api";
import type { LoginResponse } from "@/contracts";

export default function ChangePasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (newPassword !== confirm) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setPending(true);
    try {
      const csrf = await fetchCsrf();
      const result = await api<LoginResponse>("/api/v1/auth/password", {
        method: "POST",
        headers: { "X-CSRF-TOKEN": csrf },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (result.status === "MFA_ENROLLMENT_REQUIRED") {
        router.push("/mfa");
        return;
      }
      router.push("/espace");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Changement impossible");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="form-card stack">
      <div>
        <p className="kicker">Première connexion</p>
        <h1>Choisir un nouveau mot de passe</h1>
        <p className="muted">
          Le mot de passe reçu par e-mail ne sert qu’une fois. Choisissez-en un autre, d’au moins 12
          caractères.
        </p>
      </div>
      <div className="field">
        <label htmlFor="current">Mot de passe reçu par e-mail</label>
        <div className="field-row">
          <input
            id="current"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
          <button
            type="button"
            className="btn"
            onClick={() => setShowPassword((value) => !value)}
            aria-pressed={showPassword}
          >
            {showPassword ? "Masquer" : "Afficher"}
          </button>
        </div>
      </div>
      <div className="field">
        <label htmlFor="next">Nouveau mot de passe</label>
        <input
          id="next"
          type={showPassword ? "text" : "password"}
          minLength={12}
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="confirm">Confirmer le nouveau mot de passe</label>
        <input
          id="confirm"
          type={showPassword ? "text" : "password"}
          minLength={12}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          required
        />
      </div>
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-primary btn-block">
        {pending ? "Enregistrement…" : "Enregistrer mon mot de passe"}
      </button>
    </form>
  );
}
