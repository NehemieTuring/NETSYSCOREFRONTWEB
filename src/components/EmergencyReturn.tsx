"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/useSession";

export function EmergencyReturn() {
  const router = useRouter();
  const me = useSession();

  return (
    <div className="actions">
      <button type="button" className="btn" onClick={() => router.back()}>
        Revenir
      </button>
      {me ? (
        <Link href="/espace" className="btn btn-primary">
          Mon espace
        </Link>
      ) : me === null ? (
        <Link href="/" className="btn">
          Accueil
        </Link>
      ) : null}
    </div>
  );
}
