"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DeviceList } from "@/components/DeviceList";
import { NotificationList } from "@/components/NotificationList";
import { OfficerQueue } from "@/components/OfficerQueue";
import { StudentReports } from "@/components/StudentReports";
import { api, fetchCsrf } from "@/lib/api";
import type {
  CreatedAccountResponse,
  MeResponse,
  SchoolCreatedResponse,
  SchoolResponse,
  UserResponse,
} from "@/contracts";

export default function WorkspacePage() {
  const router = useRouter();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<MeResponse>("/api/v1/me")
      .then((user) => {
        if (user.mustChangePassword) {
          router.replace("/mot-de-passe");
          return;
        }
        if (user.mfaRequired && !user.mfaEnabled) {
          router.replace("/mfa");
          return;
        }
        setMe(user);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Session requise"));
  }, [router]);

  async function logout() {
    const csrf = await fetchCsrf();
    await api("/api/v1/auth/logout", {
      method: "POST",
      headers: { "X-CSRF-TOKEN": csrf },
    });
    router.push("/");
  }

  if (error) {
    return (
      <section className="form-card stack">
        <h1>Session requise</h1>
        <p className="muted">{error}</p>
        <Link href="/connexion" className="btn btn-primary">
          Se connecter
        </Link>
      </section>
    );
  }

  if (!me) {
    return <p>Chargement de votre espace…</p>;
  }

  return (
    <div className="stack">
      <section className="hero">
        <p className="kicker">{roleLabel(me.role)}</p>
        <h1>Bonjour {me.displayName}</h1>
        <p className="lead">
          {me.role === "SUPER_ADMIN"
            ? "Créez un établissement et le compte de son administrateur."
            : me.role === "SCHOOL_ADMIN"
              ? "Créez les comptes des référents et des élèves de votre établissement."
              : me.role === "REFERRAL_OFFICER"
                ? "Traitez les signalements identifiés de votre établissement."
                : "Déposez un signalement identifié et suivez son traitement."}
        </p>
        <div className="actions">
          <Link href="/urgence" className="btn">
            Danger immédiat
          </Link>
          <button type="button" className="btn btn-primary" onClick={logout}>
            Se déconnecter
          </button>
        </div>
      </section>

      <NotificationList />
      {me.role === "SUPER_ADMIN" && <SuperAdminPanel />}
      {me.role === "SCHOOL_ADMIN" && me.schoolId && <SchoolAdminPanel schoolId={me.schoolId} />}
      {me.role === "STUDENT" && <StudentReports />}
      {me.role === "REFERRAL_OFFICER" && <OfficerQueue officerId={me.id} />}
      <DeviceList />
    </div>
  );
}

function SuperAdminPanel() {
  const [schools, setSchools] = useState<SchoolResponse[]>([]);
  const [name, setName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    api<SchoolResponse[]>("/api/v1/admin/schools")
      .then(setSchools)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Liste indisponible"));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const csrf = await fetchCsrf();
      const created = await api<SchoolCreatedResponse>("/api/v1/admin/schools", {
        method: "POST",
        headers: { "X-CSRF-TOKEN": csrf },
        body: JSON.stringify({
          name,
          adminFirstName: firstName,
          adminLastName: lastName,
          adminEmail: email,
        }),
      });
      setSchools((current) => [created.school, ...current]);
      setMessage(`Le compte a été créé. L’e-mail d’activation a été envoyé à ${created.admin.email}.`);
      setName("");
      setFirstName("");
      setLastName("");
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Création impossible");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="grid-2">
      <form className="panel stack" onSubmit={onSubmit}>
        <h2>Nouvel établissement</h2>
        <p className="muted">
          Le nom, le prénom et l’e-mail créent le compte administrateur. Son mot de passe est
          généré et envoyé par e-mail.
        </p>
        <div className="field">
          <label htmlFor="school-name">Nom de l’établissement</label>
          <input id="school-name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="admin-first">Prénom de l’administrateur</label>
          <input id="admin-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="admin-last">Nom de l’administrateur</label>
          <input id="admin-last" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="admin-email">E-mail de l’administrateur</label>
          <input
            id="admin-email"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        {message && <p className="alert">{message}</p>}
        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? "Création…" : "Créer l’établissement"}
        </button>
      </form>
      <article className="panel">
        <h2>Établissements</h2>
        {schools.length === 0 ? (
          <p className="muted">Aucun établissement pour le moment.</p>
        ) : (
          <ul className="plain-list">
            {schools.map((school) => (
              <li key={school.id}>
                <strong>{school.name}</strong>
                <span className="muted">{school.status === "ACTIVE" ? "Actif" : "Suspendu"}</span>
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}

function SchoolAdminPanel({ schoolId }: { schoolId: string }) {
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [role, setRole] = useState<"STUDENT" | "REFERRAL_OFFICER">("STUDENT");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    api<UserResponse[]>(`/api/v1/schools/${schoolId}/users`)
      .then(setUsers)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Liste indisponible"));
  }, [schoolId]);

  async function revoke(userId: string) {
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const csrf = await fetchCsrf();
      await api(`/api/v1/schools/${schoolId}/users/${userId}/access`, {
        method: "DELETE",
        headers: { "X-CSRF-TOKEN": csrf },
      });
      const refreshed = await api<UserResponse[]>(`/api/v1/schools/${schoolId}/users`);
      setUsers(refreshed);
      setMessage("Accès retiré.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Révocation impossible");
    } finally {
      setPending(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const csrf = await fetchCsrf();
      const created = await api<CreatedAccountResponse>(`/api/v1/schools/${schoolId}/users`, {
        method: "POST",
        headers: { "X-CSRF-TOKEN": csrf },
        body: JSON.stringify({ role, firstName, lastName, email }),
      });
      const refreshed = await api<UserResponse[]>(`/api/v1/schools/${schoolId}/users`);
      setUsers(refreshed);
      setMessage(`Le compte a été créé. L’e-mail d’activation a été envoyé à ${created.email}.`);
      setFirstName("");
      setLastName("");
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Création impossible");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="grid-2">
      <form className="panel stack" onSubmit={onSubmit}>
        <h2>Nouveau compte</h2>
        <p className="muted">
          L’identifiant est l’e-mail. Le mot de passe est généré par le serveur et envoyé à la
          personne.
        </p>
        <div className="field">
          <label htmlFor="role">Rôle</label>
          <select id="role" value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
            <option value="STUDENT">Élève ou étudiant</option>
            <option value="REFERRAL_OFFICER">Référent</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="user-first">Prénom</label>
          <input id="user-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="user-last">Nom</label>
          <input id="user-last" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="user-email">E-mail</label>
          <input
            id="user-email"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        {message && <p className="alert">{message}</p>}
        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? "Création…" : "Créer le compte"}
        </button>
      </form>
      <article className="panel">
        <h2>Comptes de l’établissement</h2>
        {users.length === 0 ? (
          <p className="muted">Aucun compte pour le moment.</p>
        ) : (
          <ul className="plain-list">
            {users.map((user) => (
              <li key={user.id}>
                <strong>{user.displayName}</strong>
                <span className="muted">
                  {roleLabel(user.role)} · {user.email} · {user.status === "ACTIVE" ? "Actif" : "Révoqué"}
                </span>
                {user.status === "ACTIVE" && user.role !== "SCHOOL_ADMIN" && (
                  <button
                    type="button"
                    className="btn"
                    disabled={pending}
                    onClick={() => void revoke(user.id)}
                  >
                    Retirer l’accès
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}

function roleLabel(role: MeResponse["role"]) {
  switch (role) {
    case "SUPER_ADMIN":
      return "Administrateur général";
    case "SCHOOL_ADMIN":
      return "Responsable d’établissement";
    case "REFERRAL_OFFICER":
      return "Référent";
    case "STUDENT":
      return "Élève ou étudiant";
    default:
      return role;
  }
}
