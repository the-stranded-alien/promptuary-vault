"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bundle, ChevronRight, ExternalLink, Github, Home, Lock, Search, Star, Write, X, NamedIcon } from "@/icons";
import { bundleHref, searchBundles } from "@/lib/bundles";
import { hrefOf } from "@/lib/mine";
import { FolderLine } from "./FolderSync";
import { search } from "@/lib/search";
import { HUB_URL, Lockup, REPO_URL } from "./AppShell";
import { useVault } from "./VaultProvider";

export function Sidebar() {
  const { index, mine, own, entries, data, prefs, setPrefs, ui, byKey } = useVault();
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const [filter, setFilter] = useState("");
  const closer = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLElement>(null);
  // The drawer covers the page, so focus goes into it, and back to the button that opened it
  useEffect(() => {
    if (!ui.drawer) return;
    const from = document.activeElement as HTMLElement | null;
    closer.current?.focus();
    return () => from?.focus();
  }, [ui.drawer]);
  useEffect(() => { scroller.current?.querySelector('[aria-current="page"], [data-active="true"]')?.scrollIntoView({ block: "nearest" }); }, [pathname]);

  const parts = pathname.split("/").filter(Boolean);
  const [activeSection, activeCategory] = parts;
  const favCount = data.favourites.filter((k) => byKey.has(k)).length;
  const hits = filter.trim() ? search(entries, filter) : null;
  const packs = searchBundles(index.bundles, filter);

  return (
    <>
      {ui.drawer && <div className="v-scrim v-only-mobile" onClick={() => ui.setDrawer(false)} aria-hidden="true" />}
      <aside className="v-sidebar" id="vault-nav" data-open={ui.drawer} aria-label="Vault navigation"
        onKeyDown={(e) => { if (e.key === "Escape" && ui.drawer) ui.setDrawer(false); }}>
        <div className="v-sidebar-head">
          <Lockup />
          <button ref={closer} type="button" className="pr-icon-btn" aria-label="Close navigation" data-tooltip="Close navigation" data-tooltip-align="end" onClick={() => ui.setDrawer(false)}>
            <X size={16} />
          </button>
        </div>
        <div className="v-sidebar-filter">
          <Search size={14} />
          <input className="v-input" type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter entries" aria-label="Filter entries"
            onKeyDown={(e) => {
              if (e.key === "Enter" && packs[0]) router.push(bundleHref(packs[0].id));
              else if (e.key === "Enter" && hits?.[0]) router.push(hrefOf(hits[0].item.key));
              if (e.key === "Escape" && filter) { e.stopPropagation(); setFilter(""); }
            }} />
        </div>
        <nav ref={scroller} className="v-sidebar-scroll" aria-label="Sections">
          {hits ? (
            <>
              {packs.length > 0 && (
                <div className="v-nav-group">
                  <span className="v-eyebrow v-nav-label" id="hits-bundles">Bundles</span>
                  <ul className="v-nav-list" aria-labelledby="hits-bundles">
                    {packs.map((b) => <li key={b.id}><Link className="v-nav-link" href={bundleHref(b.id)} aria-current={pathname === bundleHref(b.id) ? "page" : undefined}>{b.title}</Link></li>)}
                  </ul>
                </div>
              )}
              {[mine, ...index.sections].map((s) => {
                const found = hits.filter((h) => h.item.sectionId === s.id);
                return found.length > 0 && (
                  <div className="v-nav-group" key={s.id}>
                    <span className="v-eyebrow v-nav-label" id={`hits-${s.id}`}>{s.name}</span>
                    <ul className="v-nav-list" aria-labelledby={`hits-${s.id}`}>
                      {found.map((h) => (
                        <li key={h.item.key}>
                          <Link className="v-nav-link" href={hrefOf(h.item.key)} aria-current={pathname === `/${h.item.key}/` ? "page" : undefined}>{h.item.title}</Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
              <p className="v-nav-empty" role="status">{!hits.length && !packs.length && `No entry matches “${filter.trim()}”.`}</p>
            </>
          ) : (
            <>
              <ul className="v-nav-list v-nav-group">
                <li><Link className="v-nav-link" href="/" aria-current={pathname === "/" ? "page" : undefined}><Home size={16} /> Home</Link></li>
                <li>
                  <Link className="v-nav-link" href="/favourites/" aria-current={activeSection === "favourites" ? "page" : undefined}>
                    <Star size={16} /> Favourites <span className="count">{favCount}</span>
                  </Link>
                </li>
                <li>
                  <Link className="v-nav-link" href="/mine/" aria-current={pathname === "/mine/" ? "page" : undefined} data-active={pathname === "/mine/entry/" ? "true" : undefined}>
                    <Write size={16} /> {mine.name} <span className="count">{own.entries.length}</span>
                  </Link>
                </li>
              </ul>
              <div className="v-nav-group">
                <span className="v-eyebrow v-nav-label" id="nav-library">Library</span>
                <ul className="v-nav-list" aria-labelledby="nav-library">
                  <li>
                    <Link className="v-nav-link" href="/bundles/" aria-current={pathname === "/bundles/" ? "page" : undefined} data-active={activeSection === "bundles" && parts.length > 1 ? "true" : undefined}>
                      <Bundle size={16} /> Bundles <span className="count">{index.bundles.length}</span>
                    </Link>
                  </li>
                  {index.sections.map((s) => {
                    const here = activeSection === s.id;
                    const open = here || prefs.navOpen.includes(s.id);
                    return (
                      <li key={s.id}>
                        <div className="v-nav-row">
                          <Link className="v-nav-link" href={`/${s.id}/`} aria-current={here && parts.length === 1 ? "page" : undefined}>
                            <NamedIcon name={s.icon} size={16} /> {s.name} <span className="count">{s.categories.reduce((n, c) => n + c.items.length, 0)}</span>
                          </Link>
                          {/* The section you're in stays open */}
                          <button type="button" className="v-nav-fold" aria-expanded={open} aria-controls={`nav-${s.id}`} aria-label={`${s.name} categories`} disabled={here}
                            onClick={() => setPrefs({ navOpen: open ? prefs.navOpen.filter((x) => x !== s.id) : [...prefs.navOpen, s.id] })}>
                            <ChevronRight size={12} />
                          </button>
                        </div>
                        <ul className="v-nav-sub" id={`nav-${s.id}`} hidden={!open}>
                          {s.categories.map((c) => (
                            <li key={c.id}>
                              <Link className="v-nav-link" href={`/${s.id}/${c.id}/`}
                                aria-current={here && activeCategory === c.id && parts.length === 2 ? "page" : undefined}
                                data-active={here && activeCategory === c.id && parts.length === 3 ? "true" : undefined}>
                                {c.name} <span className="count">{c.items.length}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </>
          )}
        </nav>
        <div className="v-sidebar-foot">
          <FolderLine />
          <p className="v-private" style={{ margin: 0 }}>
            <Lock size={14} /> <span>Runs on your device. Nothing is uploaded.</span>
          </p>
          <div className="v-foot-links">
            <a href={HUB_URL} target="_blank" rel="noopener noreferrer">More Promptuary apps <ExternalLink size={12} /></a>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer"><Github size={12} /> Source</a>
          </div>
        </div>
      </aside>
    </>
  );
}
