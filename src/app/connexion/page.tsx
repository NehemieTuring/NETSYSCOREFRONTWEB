"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { api, fetchCsrf } from "@/lib/api";
import type { LoginResponse } from "@/contracts";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [totp, setTotp] = useState("");
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const csrf = await fetchCsrf();
      if (challengeToken) {
        await api<LoginResponse>("/api/v1/auth/mfa/verify", {
          method: "POST",
          headers: { "X-CSRF-TOKEN": csrf },
          body: JSON.stringify({ challengeToken, totp }),
        });
        router.push("/espace");
        return;
      }
      const result = await api<LoginResponse>("/api/v1/auth/login", {
        method: "POST",
        headers: { "X-CSRF-TOKEN": csrf },
        body: JSON.stringify({ email, password, totp: totp || undefined }),
      });
      if (result.status === "PASSWORD_CHANGE_REQUIRED") {
        router.push("/mot-de-passe");
        return;
      }
      if (result.status === "MFA_REQUIRED" && result.challengeToken) {
        setChallengeToken(result.challengeToken);
        return;
      }
      if (result.status === "MFA_ENROLLMENT_REQUIRED") {
        router.push("/mfa");
        return;
      }
      router.push("/espace");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connexion impossible");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="form-card stack">
      <div>
        <p className="kicker">{challengeToken ? "Étape 2 sur 2" : "Accès au compte"}</p>
        <h1>{challengeToken ? "Code de vérification" : "Connexion"}</h1>
        <p className="muted">
          {challengeToken
            ? "Saisissez le code à 6 chiffres de votre application d’authentification."
            : "Utilisez votre identifiant. Pour un compte d’établissement, c’est l’e-mail reçu."}
        </p>
      </div>

      {!challengeToken && (
        <>
          <div className="field">
            <label htmlFor="email">Identifiant</label>
            <input
              id="email"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="password">Mot de passe</label>
            <div className="field-row">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
        </>
      )}

      {challengeToken && (
        <div className="field">
          <label htmlFor="totp">Code à 6 chiffres</label>
          <input
            id="totp"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={totp}
            onChange={(e) => setTotp(e.target.value)}
            required
          />
        </div>
      )}

      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}

      <button type="submit" disabled={pending} className="btn btn-primary btn-block">
        {pending ? "Connexion…" : "Continuer"}
      </button>

      {!challengeToken && (
        <p className="muted">
          À la première connexion, vous choisirez un nouveau mot de passe.
        </p>
      )}
    </form>
  );
}
