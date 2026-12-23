"use client";

import { useEffect, useMemo, useState } from "react";
import type { SearchDoc } from "@/lib/types";
import { useVault } from "./VaultProvider";

let cache: Map<string, string> | null = null;
let pending: Promise<Map<string, string> | null> | null = null;

function load(): Promise<Map<string, string> | null> {
  pending ??= fetch("/search-index.json")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((docs: SearchDoc[]) => (cache = new Map(docs.map((d) => [d.key, d.text]))))
    .catch(() => {
      pending = null; // try again next time; titles, tags and descriptions still search meanwhile
      return null;
    });
  return pending;
}

/** The full text of every entry, the user's own included. The built-in part is fetched once, when a search box first needs it. */
export function useFullText(enabled = true): Map<string, string> | undefined {
  const { ownText } = useVault();
  const [map, setMap] = useState<Map<string, string> | null>(cache);
  useEffect(() => {
    if (!enabled || cache) return;
    let live = true;
    load().then((m) => { if (live && m) setMap(m); });
    return () => { live = false; };
  }, [enabled]);
  const builtIn = map ?? cache;
  return useMemo(() => (builtIn || ownText.size ? new Map([...(builtIn ?? []), ...ownText]) : undefined), [builtIn, ownText]);
}
