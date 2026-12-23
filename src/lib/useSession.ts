"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { MeResponse } from "@/contracts";

export function useSession() {
  const [me, setMe] = useState<MeResponse | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    api<MeResponse>("/api/v1/me")
      .then((user) => {
        if (!cancelled) setMe(user);
      })
      .catch(() => {
        if (!cancelled) setMe(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return me;
}
