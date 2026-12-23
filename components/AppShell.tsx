"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { Contrast, Help, Menu as MenuIcon, Moon, More, PanelLeft, Search, Settings, Sun, Upload, iconByName } from "@/icons";
import { KINDS, newHref } from "@/lib/mine";
import { CommandPalette } from "./CommandPalette";
import { SettingsDialog } from "./SettingsDialog";
import { FolderWatcher } from "./FolderSync";
import { HelpDialog } from "./HelpDialog";
import { DropToImport, ImportDialog } from "./ImportDialog";
import { NewButton } from "./NewButton";
import { Notices } from "./Notices";
import { WhatsNew } from "./WhatsNew";
import { Overlays } from "./Overlays";
import { Sidebar } from "./Sidebar";
import { Tour } from "./Tour";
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
  const router = useRouter();
  const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
  const sidebarLabel = prefs.sidebar ? "Hide the sidebar" : "Show the sidebar";
  const themeLabel = nextTheme === "dark" ? "Switch to dark theme" : "Switch to light theme";
  return (
    <header className="v-header">
      <div className="v-header-start">
        <button type="button" className="pr-icon-btn v-only-mobile" aria-label="Open navigation" data-tooltip="Open navigation" data-tooltip-align="start"
          aria-expanded={ui.drawer} aria-controls="vault-nav" onClick={() => ui.setDrawer(true)}>
          <MenuIcon size={18} />
        </button>
        <button type="button" className="pr-icon-btn v-only-wide" aria-label={sidebarLabel} data-tooltip={sidebarLabel} data-tooltip-align="start"
          aria-expanded={prefs.sidebar} aria-controls="vault-nav" onClick={() => setPrefs({ sidebar: !prefs.sidebar })}>
          <PanelLeft size={18} />
        </button>
        <Lockup />
      </div>
      <div className="v-header-center">
        <button type="button" className="v-search-trigger" data-tour="search" onClick={() => ui.setPalette(true)} aria-haspopup="dialog">
          <Search size={16} />
          <span className="label">Search prompts, skills, commands…</span>
          <Kbd>{mod}K</Kbd>
        </button>
      </div>
      <div className="v-header-end">
        <span className="v-wide" data-tour="new"><NewButton small /></span>
        <button type="button" className="pr-icon-btn v-wide" aria-label={themeLabel} data-tooltip={themeLabel} data-tooltip-align="end"
          onClick={() => setPrefs({ theme: nextTheme })}>
          {resolvedTheme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <span className="v-narrow">
          <Menu label="More" items={[
            ...KINDS.map((k) => ({ label: `New ${k.name.toLowerCase()}`, icon: iconByName(k.icon), onSelect: () => router.push(newHref(k.id)) })),
            { label: "Import…", icon: Upload, onSelect: () => ui.setImporting(true) },
            { divider: true },
            { label: themeLabel, icon: resolvedTheme === "dark" ? Sun : Moon, onSelect: () => setPrefs({ theme: nextTheme }) },
            { label: prefs.highContrast ? "Turn off high contrast" : "Turn on high contrast", icon: Contrast, onSelect: () => setPrefs({ highContrast: !prefs.highContrast }) },
          ]}>
            <More size={18} />
          </Menu>
        </span>
        <button type="button" className="pr-icon-btn" data-tour="settings" aria-label="Settings" data-tooltip="Settings" data-tooltip-align="end"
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

function GlobalKeys() {
  const { ui } = useVault();
  const router = useRouter();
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
      else if (e.key === "n") { e.preventDefault(); router.push(newHref("prompt")); }
      else if (e.key === ",") { e.preventDefault(); ui.setSettings("appearance"); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ui, router]);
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
      <ImportDialog />
      <DropToImport />
      <FolderWatcher />
      <HelpDialog />
      <Notices />
      <WhatsNew />
      <Tour />
      <Overlays />
    </div>
  );
}
