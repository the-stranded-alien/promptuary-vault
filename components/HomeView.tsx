"use client";

import Link from "next/link";
import { ChevronRight, History, Lock, Star, Write, NamedIcon, type Icon } from "@/icons";
import { bundleHref } from "@/lib/bundles";
import { hrefOf } from "@/lib/mine";
import { ownKey } from "@/lib/own";
import { Browser, ItemList } from "./Browser";
import { NewButton } from "./NewButton";
import { TourOffer } from "./Tour";
import { useVault, type Located } from "./VaultProvider";

/** Hand-picked first stops for someone new to the vault. */
const STARTERS = [
  "prompts/coding/code-review",
  "prompts/coding/debug",
  "skills/claude-code/claude-hooks",
  "commands/claude-code-commands/guide",
  "prompts/agentic-ai/agent-system-prompt",
  "workflows/agentic/code-feature",
];
const SHOWN = 5;

function QuickList({ id, title, icon: IconC, items, empty, more }: { id: string; title: string; icon: Icon; items: Located[]; empty: string; more?: { href: string; label: string } }) {
  return (
    <section className="v-panel" aria-labelledby={id}>
      <div className="v-panel-head">
        <IconC size={16} />
        <h2 id={id}>{title}</h2>
        {more && <span className="end"><Link className="v-link" href={more.href}>{more.label} <ChevronRight size={12} /></Link></span>}
      </div>
      {items.length ? (
        <ul className="v-related">
          {items.map((l) => (
            <li key={l.item.key}>
              <Link href={hrefOf(l.item.key)}>
                <span className="t">{l.item.title}</span>
                <span className="d">{l.section.name} · {l.category.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="v-panel-empty">{empty}</p>}
    </section>
  );
}

export function HomeView() {
  const { index, total, data, byKey, mine, own } = useVault();
  const find = (keys: string[]) => keys.map((k) => byKey.get(k)).filter((l) => l !== undefined);
  const recent = find(data.recent);
  const favourites = find(data.favourites);
  const yours = find(own.entries.map((e) => ownKey(e.id)));
  const returning = recent.length > 0 || favourites.length > 0 || yours.length > 0;

  return (
    <div className="v-page">
      <div className="v-page-head">
        <div>
          <h1 className="v-page-title">What do you want to do?</h1>
          <p className="v-page-lede">{total} prompts, skills and guides. Find one, fill in the blanks, copy it.</p>
        </div>
        <span className="end v-narrow" data-tour="new"><NewButton /></span>
      </div>

      {!returning && <TourOffer />}

      <Browser label="Search the whole vault">
        {returning && (
          <div className="v-quick">
            <QuickList id="recent-h" title="Recent" icon={History} items={recent.slice(0, SHOWN)} empty="Entries you open appear here." />
            <QuickList id="fav-h" title="Favourites" icon={Star} items={favourites.slice(0, SHOWN)} empty="Star an entry to keep it here."
              more={favourites.length > SHOWN ? { href: "/favourites/", label: `All ${favourites.length}` } : undefined} />
            {yours.length > 0 && (
              <QuickList id="yours-h" title={mine.name} icon={Write} items={yours.slice(0, SHOWN)} empty="" more={{ href: "/mine/", label: yours.length > SHOWN ? `All ${yours.length}` : "Open" }} />
            )}
          </div>
        )}

        <div className="v-h2-row">
          <h2 className="v-h2">Start with a job</h2>
          <Link className="v-link" href="/bundles/">All bundles <ChevronRight size={12} /></Link>
        </div>
        <ul className="v-filter-row v-jobs" data-tour="jobs">
          {index.bundles.map((b) => <li key={b.id}><Link className="v-chip" href={bundleHref(b.id)}><NamedIcon name={b.icon} size={14} /> {b.title}</Link></li>)}
        </ul>

        <h2 className="v-h2">Library</h2>
        <div className="v-sections" data-tour="library">
          {index.sections.map((s) => (
            <Link key={s.id} href={`/${s.id}/`} className="v-section-tile">
              <span className="v-tile-icon sm"><NamedIcon name={s.icon} size={18} /></span>
              <span className="body">
                <span className="name">{s.name} <span className="n">{s.categories.reduce((n, c) => n + c.items.length, 0)}</span></span>
                <span className="desc">{s.description}</span>
              </span>
            </Link>
          ))}
        </div>

        {!returning && (
          <>
            <h2 className="v-h2">Good places to start</h2>
            <ItemList items={find(STARTERS).map((l) => l.item)} showSection stagger />
          </>
        )}
      </Browser>

      <p className="v-private v-home-private">
        <Lock size={14} /> <span>Runs on your device. No accounts, no tracking. Nothing you save is uploaded.</span>
      </p>
    </div>
  );
}
