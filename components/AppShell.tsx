"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { Contrast, ExternalLink, Github, Help, Home, Lock, Menu as MenuIcon, Moon, More, Search, Settings, Star, Sun, X, NamedIcon } from "@/icons";
import { CommandPalette } from "./CommandPalette";
import { SettingsDialog } from "./SettingsDialog";
import { HelpDialog } from "./HelpDialog";
import { Notices } from "./Notices";
import { WhatsNew } from "./WhatsNew";
import { Overlays } from "./Overlays";
import { Kbd, Menu, isTyping, useModKey } from "./ui";
import { useVault } from "./VaultProvider";

export const REPO_URL = "https://github.com/the-stranded-alien/promptuary-vault";
export const HUB_URL = "https://promptuary.in/";

export function Lockup() {
  return (
    <Link href="/" className="v-lockup" aria-label="Promptuary AI Vault, home">
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, no image optimiser */}
      <img src="/favicon.svg" alt="" width={28} height={28} />
      <span className="v-lockup-text">
        <span className="v-lockup-brand">Promptuary</span> <span className="v-lockup-product">AI Vault</span>
      </span>
    </Link>
  );
}

function Header() {
  const { ui, resolvedTheme, prefs, setPrefs } = useVault();
  const mod = useModKey();
  const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
  const themeLabel = nextTheme === "dark" ? "Switch to dark theme" : "Switch to light theme";
  return (
    <header className="v-header">
      <div className="v-header-start">
        <button type="button" className="pr-icon-btn v-only-mobile" aria-label="Open navigation" data-tooltip="Open navigation" data-tooltip-align="start"
          aria-expanded={ui.drawer} aria-controls="vault-nav" onClick={() => ui.setDrawer(true)}>
          <MenuIcon size={18} />
        </button>
        <Lockup />
      </div>
      <div className="v-header-center">
        <button type="button" className="v-search-trigger" onClick={() => ui.setPalette(true)} aria-haspopup="dialog">
          <Search size={16} />
          <span className="label">Search prompts, skills, commands…</span>
          <Kbd>{mod}K</Kbd>
        </button>
      </div>
      <div className="v-header-end">
        <button type="button" className="pr-icon-btn v-wide" aria-label={themeLabel} data-tooltip={themeLabel} data-tooltip-align="end"
          onClick={() => setPrefs({ theme: nextTheme })}>
          {resolvedTheme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <span className="v-narrow">
          <Menu label="More" items={[
            { label: themeLabel, icon: resolvedTheme === "dark" ? Sun : Moon, onSelect: () => setPrefs({ theme: nextTheme }) },
            { label: prefs.highContrast ? "Turn off high contrast" : "Turn on high contrast", icon: Contrast, onSelect: () => setPrefs({ highContrast: !prefs.highContrast }) },
          ]}>
            <More size={18} />
          </Menu>
        </span>
        <button type="button" className="pr-icon-btn" aria-label="Settings" data-tooltip="Settings" data-tooltip-align="end"
          aria-haspopup="dialog" onClick={() => ui.setSettings("appearance")}>
          <Settings size={18} />
        </button>
        <button type="button" className="pr-icon-btn" aria-label="Help" data-tooltip="Help" data-tooltip-align="end"
          aria-haspopup="dialog" onClick={() => ui.setHelp(true)}>
          <Help size={18} />
        </button>
      </div>
    </header>
  );
}

function Sidebar() {
  const { index, data, ui, byKey } = useVault();
  const pathname = usePathname() ?? "/";
  const closer = useRef<HTMLButtonElement>(null);
  // The drawer covers the page, so focus goes into it, and back to the button that opened it
  useEffect(() => {
    if (!ui.drawer) return;
    const from = document.activeElement as HTMLElement | null;
    closer.current?.focus();
    return () => from?.focus();
  }, [ui.drawer]);
  const parts = pathname.split("/").filter(Boolean);
  const [activeSection, activeCategory] = parts;
  const favCount = data.favourites.filter((k) => byKey.has(k)).length;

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
        <nav className="v-sidebar-scroll" aria-label="Sections">
          <div className="v-nav-group">
            <ul className="v-nav-list">
              <li>
                <Link className="v-nav-link" href="/" aria-current={pathname === "/" ? "page" : undefined}>
                  <Home size={16} /> Home
                </Link>
              </li>
              <li>
                <Link className="v-nav-link" href="/favourites/" aria-current={activeSection === "favourites" ? "page" : undefined}>
                  <Star size={16} /> Favourites <span className="count">{favCount}</span>
                </Link>
              </li>
            </ul>
          </div>
          <div className="v-nav-group">
            <span className="v-eyebrow v-nav-label" id="nav-library">Library</span>
            <ul className="v-nav-list" aria-labelledby="nav-library">
              {index.sections.map((s) => {
                const count = s.categories.reduce((n, c) => n + c.items.length, 0);
                const inSection = activeSection === s.id;
                return (
                  <li key={s.id}>
                    <Link className="v-nav-link" href={`/${s.id}/`}
                      aria-current={inSection && parts.length === 1 ? "page" : undefined}
                      data-active={inSection && parts.length > 1 ? "true" : undefined}>
                      <NamedIcon name={s.icon} size={16} /> {s.name} <span className="count">{count}</span>
                    </Link>
                    {inSection && (
                      <ul className="v-nav-sub">
                        {s.categories.map((c) => (
                          <li key={c.id}>
                            <Link className="v-nav-link" href={`/${s.id}/${c.id}/`}
                              aria-current={activeCategory === c.id && parts.length === 2 ? "page" : undefined}
                              data-active={activeCategory === c.id && parts.length === 3 ? "true" : undefined}>
                              {c.name} <span className="count">{c.items.length}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>
        <div className="v-sidebar-foot">
          <p className="v-private" style={{ margin: 0 }}>
            <Lock size={14} /> <span>Runs on your device. Favourites and notes never leave this browser.</span>
          </p>
          <div className="v-foot-links">
            <a href={HUB_URL} target="_blank" rel="noopener noreferrer">Promptuary <ExternalLink size={12} /></a>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer"><Github size={12} /> Source</a>
          </div>
        </div>
      </aside>
    </>
  );
}

function GlobalKeys() {
  const { ui } = useVault();
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ui.setPalette(!ui.palette);
        return;
      }
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.key === "/") { e.preventDefault(); ui.setPalette(true); }
      else if (e.key === "?") { e.preventDefault(); ui.setHelp(true); }
      else if (e.key === ",") { e.preventDefault(); ui.setSettings("appearance"); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ui]);
  return null;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { ui } = useVault();
  const { setDrawer } = ui;

  // A new page closes the drawer and starts at the top.
  useEffect(() => {
    setDrawer(false);
    document.getElementById("main")?.scrollTo({ top: 0 });
  }, [pathname, setDrawer]);

  return (
    <div className="v-shell">
      <a className="v-skip" href="#main">Skip to content</a>
      <Header />
      <div className="v-body">
        <Sidebar />
        <main id="main" className="v-main" tabIndex={-1}>
          {children}
        </main>
      </div>
      <GlobalKeys />
      <CommandPalette />
      <SettingsDialog />
      <HelpDialog />
      <Notices />
      <WhatsNew />
      <Overlays />
    </div>
  );
}
