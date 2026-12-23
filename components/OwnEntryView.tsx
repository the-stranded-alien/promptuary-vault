"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Search } from "@/icons";
import { KINDS, blankEntry } from "@/lib/mine";
import { ownKey } from "@/lib/own";
import { EntryEditor } from "./EntryEditor";
import { ItemView } from "./ItemView";
import { EmptyState } from "./ui";
import { useVault } from "./VaultProvider";

/** An entry of the user's own: read it, edit it (&edit=1) or start it (&new=prompt). */
export function OwnEntryView() {
  const { own } = useVault();
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const kind = KINDS.find((k) => k.id === params.get("new"))?.id;
  const stored = own.entries.find((e) => e.id === id);
  const editing = Boolean(kind) || params.has("edit");
  const title = stored?.title;

  useEffect(() => { if (title) document.title = `${title} · AI Vault`; }, [title, editing]);
  useEffect(() => { document.getElementById("main")?.scrollTo({ top: 0 }); }, [id, editing]);

  if (own.status === "loading") return <div className="v-page"><h1 className="sr-only">Yours</h1><p className="v-muted" role="status">Opening your entry…</p></div>;
  if (editing && (stored || (kind && /^[0-9a-f-]{36}$/.test(id)))) return <Editing key={id} id={id} kind={kind ?? "prompt"} />;
  if (stored) return <ItemView key={id} itemKey={ownKey(id)} markdown={stored.body} reference={null} own={stored} />;
  return (
    <div className="v-page">
      <EmptyState icon={Search} title="This entry isn’t in this browser" action={<Link className="v-btn v-btn-primary" href="/mine/">See your entries</Link>}>
        It may have been deleted, or it’s saved in another browser. {own.error}
      </EmptyState>
    </div>
  );
}

function Editing({ id, kind }: { id: string; kind: (typeof KINDS)[number]["id"] }) {
  const { own } = useVault();
  const stored = own.entries.find((e) => e.id === id);
  const [initial] = useState(() => stored ?? blankEntry(id, kind)); // what the editor opened with
  return <EntryEditor initial={initial} stored={stored} />;
}
