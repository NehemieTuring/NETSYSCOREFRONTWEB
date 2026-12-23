export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080";

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });
  } catch {
    throw new Error("Impossible de joindre le service. Vérifiez votre connexion.");
  }
  if (!response.ok) {
    let message = "La requête a échoué.";
    try {
      const body = (await response.json()) as { message?: string };
      if (body.message) message = body.message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function fetchCsrf(): Promise<string> {
  const data = await api<{ token: string }>("/api/v1/auth/csrf");
  return data.token;
}

export async function apiForm<T>(path: string, form: FormData, csrf: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "X-CSRF-TOKEN": csrf },
      body: form,
      credentials: "include",
    });
  } catch {
    throw new Error("Impossible de joindre le service. Vérifiez votre connexion.");
  }
  if (!response.ok) {
    let message = "La requête a échoué.";
    try {
      const body = (await response.json()) as { message?: string };
      if (body.message) message = body.message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export async function apiBytes(path: string): Promise<Uint8Array> {
  const response = await fetch(`${API_BASE}${path}`, { credentials: "include" });
  if (!response.ok) {
    throw new Error("Téléchargement impossible.");
  }
  return new Uint8Array(await response.arrayBuffer());
}

