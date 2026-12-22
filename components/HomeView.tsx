"use client";

import Link from "next/link";
import { ChevronRight, History, Lock, Search, Star, NamedIcon } from "@/icons";
import { ItemCard } from "./ItemCard";
import { Kbd, useModKey } from "./ui";
import { useVault } from "./VaultProvider";

/** Hand-picked first stops for someone new to the vault. */
const STARTERS = [
  "prompts/coding/code-review",
  "prompts/coding/debug",
  "skills/claude-code/claude-hooks",
  "commands/claude-code-commands/slash-commands",
  "prompts/agentic-ai/agent-system-prompt",
  "workflows/agentic/code-feature",
];

export function HomeView() {
  const { index, total, data, byKey, ui } = useVault();
  const mod = useModKey();
  const recent = data.recent.map((k) => byKey.get(k)).filter(Boolean).slice(0, 6);
  const favourites = data.favourites.map((k) => byKey.get(k)).filter(Boolean).slice(0, 6);
  const starters = STARTERS.map((k) => byKey.get(k)).filter(Boolean);
  const firstPrimary = index.sections.find((s) => s.primary) ?? index.sections[0];

  return (
    <div className="v-page">
      <section className="v-hero" aria-labelledby="home-title">
        <span className="v-eyebrow">Promptuary AI Vault</span>
        <h1 id="home-title">Prompts, skills and commands, ready to hand.</h1>
        <p>
          {total} entries for Claude Code, Codex and any LLM. Search, fill in the blanks, copy.
          Favourites and notes are saved on this device.
        </p>
        <div className="v-hero-actions">
          <button type="button" className="v-btn v-btn-primary v-btn-lg" onClick={() => ui.setPalette(true)} aria-haspopup="dialog">
            <Search size={16} /> Search the vault <Kbd>{mod}K</Kbd>
          </button>
          {firstPrimary && (
            <Link className="v-btn v-btn-secondary v-btn-lg" href={`/${firstPrimary.id}/`}>
              Browse {firstPrimary.name.toLowerCase()} <ChevronRight size={14} />
            </Link>
          )}
        </div>
        <div className="v-hero-stats">
          {index.sections.map((s) => (
            <div className="v-stat" key={s.id}>
              <b>{s.categories.reduce((n, c) => n + c.items.length, 0)}</b>
              <span>{s.name}</span>
            </div>
          ))}
        </div>
      </section>

      {recent.length > 0 && (
        <>
          <div className="v-h2-row">
            <h2 className="v-h2"><History size={18} /> Pick up where you left off</h2>
          </div>
          <div className="v-grid v-stagger">
            {recent.map((l) => <ItemCard key={l!.item.key} item={l!.item} showSection />)}
          </div>
        </>
      )}

      {favourites.length > 0 && (
        <>
          <div className="v-h2-row">
            <h2 className="v-h2"><Star size={18} /> Favourites</h2>
            <Link className="v-link" href="/favourites/">See all {data.favourites.length} <ChevronRight size={12} /></Link>
          </div>
          <div className="v-grid v-stagger">
            {favourites.map((l) => <ItemCard key={l!.item.key} item={l!.item} showSection />)}
          </div>
        </>
      )}

      <div className="v-h2-row">
        <h2 className="v-h2">Library</h2>
      </div>
      <div className="v-bento v-stagger">
        {index.sections.map((s) => {
          const count = s.categories.reduce((n, c) => n + c.items.length, 0);
          return (
            <Link key={s.id} href={`/${s.id}/`} className="v-section-tile">
              <span className="v-tile-icon"><NamedIcon name={s.icon} size={22} /></span>
              <h3>{s.name}</h3>
              <p>{s.description}</p>
              <div className="chips" aria-hidden="true">
                {s.categories.slice(0, 4).map((c) => <span key={c.id} className="v-tag">{c.name}</span>)}
                {s.categories.length > 4 && <span className="v-tag">+{s.categories.length - 4}</span>}
              </div>
              <div className="foot"><span><b>{count}</b> entries</span><ChevronRight size={14} /></div>
            </Link>
          );
        })}
      </div>

      {recent.length === 0 && starters.length > 0 && (
        <>
          <div className="v-h2-row">
            <h2 className="v-h2">Good places to start</h2>
          </div>
          <div className="v-grid v-stagger">
            {starters.map((l) => <ItemCard key={l!.item.key} item={l!.item} showSection />)}
          </div>
        </>
      )}

      <p className="v-private" style={{ marginTop: 40, justifyContent: "center" }}>
        <Lock size={14} /> <span>Runs on your device. No accounts, no tracking. Nothing you save is uploaded.</span>
      </p>
    </div>
  );
}
