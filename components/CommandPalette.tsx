"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Bundle, Contrast, Help, History, Moon, Plus, Search, Settings, Star, Storage, Sun, Zap, iconByName, type Icon, Upload } from "@/icons";
import { BUNDLES, bundleHref, searchBundles } from "@/lib/bundles";
import { KINDS, hrefOf, newHref } from "@/lib/mine";
import { search } from "@/lib/search";
import { Dialog, Kbd } from "./ui";
import { useFullText } from "./useFullText";
import { useVault } from "./VaultProvider";

interface Option {
  id: string;
  group: string;
  title: string;
  detail?: string;
  end?: string;
  icon: Icon;
  run: () => void;
}

export function CommandPalette() {
  const { ui, entries, byKey, data, index, mine, resolvedTheme, prefs, setPrefs } = useVault();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const fullText = useFullText(ui.palette);
  const close = () => { ui.setPalette(false); setQuery(""); setActive(0); };

  const options = useMemo<Option[]>(() => {
    const go = (href: string) => () => { router.push(href); };
    const q = query.trim();
    const out: Option[] = [];

    const itemOption = (key: string, group: string, extra?: string): Option | null => {
      const loc = byKey.get(key);
      if (!loc) return null;
      return {
        id: `item:${group}:${key}`,
        group,
        title: loc.item.title,
        detail: extra ?? loc.item.description,
        end: `${loc.section.name} · ${loc.category.name}`,
        icon: iconByName(loc.category.icon),
        run: go(hrefOf(key)),
      };
    };

    if (!q) {
      data.recent.slice(0, 5).forEach((k) => { const o = itemOption(k, "Recently viewed"); if (o) out.push({ ...o, icon: History }); });
      data.favourites.slice(0, 5).forEach((k) => { const o = itemOption(k, "Favourites"); if (o) out.push({ ...o, icon: Star }); });
    } else {
      for (const b of searchBundles(index.bundles, q)) out.push({ id: `bundle:${b.id}`, group: "Bundles", title: b.title, detail: b.description, end: `${b.steps.length} steps`, icon: iconByName(b.icon), run: go(bundleHref(b.id)) });
      for (const hit of search(entries, q, { fullText, limit: 30 })) {
        const o = itemOption(hit.item.key, "Entries", hit.inContent ? `Mentions “${q}” in the text` : undefined);
        if (o) out.push(o);
      }
    }

    const ql = q.toLowerCase();
    if (!ql || "bundles".includes(ql)) out.push({ id: "section:bundles", group: "Sections", title: "Bundles", detail: "Entries that belong together, for one job", icon: Bundle, run: go(`/${BUNDLES}/`) });
    for (const s of [mine, ...index.sections]) {
      if (!ql || s.name.toLowerCase().includes(ql)) {
        out.push({ id: `section:${s.id}`, group: "Sections", title: s.name, detail: s.description, icon: iconByName(s.icon), run: go(`/${s.id}/`) });
      }
    }

    const actions: Option[] = [
      ...KINDS.map((k): Option => ({ id: `a:new-${k.id}`, group: "Actions", title: `New ${k.name.toLowerCase()}`, end: k.id === "prompt" ? "N" : undefined, icon: Plus, run: () => router.push(newHref(k.id)) })),
      { id: "a:import", group: "Actions", title: "Import files, a skill or a ZIP", icon: Upload, run: () => ui.setImporting(true) },
      { id: "a:fav", group: "Actions", title: "Open favourites", icon: Star, run: go("/favourites/") },
      resolvedTheme === "dark"
        ? { id: "a:light", group: "Actions", title: "Switch to light theme", icon: Sun, run: () => setPrefs({ theme: "light" }) }
        : { id: "a:dark", group: "Actions", title: "Switch to dark theme", icon: Moon, run: () => setPrefs({ theme: "dark" }) },
      { id: "a:hc", group: "Actions", title: prefs.highContrast ? "Turn off high contrast" : "Turn on high contrast", icon: Contrast, run: () => setPrefs({ highContrast: !prefs.highContrast }) },
      { id: "a:settings", group: "Actions", title: "Open settings", end: ",", icon: Settings, run: () => ui.setSettings("appearance") },
      { id: "a:backup", group: "Actions", title: "Back up or restore…", icon: Storage, run: () => ui.setSettings("storage") },
      { id: "a:new", group: "Actions", title: "What’s new", icon: Zap, run: () => ui.setSettings("versions") },
      { id: "a:tour", group: "Actions", title: "Take the tour", icon: Bundle, run: () => ui.setTour(true) },
      { id: "a:help", group: "Actions", title: "Help and keyboard shortcuts", end: "?", icon: Help, run: () => ui.setHelp(true) },
    ];
    out.push(...actions.filter((a) => !ql || a.title.toLowerCase().includes(ql)));
    return out;
  }, [query, entries, byKey, data.recent, data.favourites, index, mine, fullText, resolvedTheme, prefs.highContrast, setPrefs, ui, router]);

  // Keep the highlighted row valid and visible.
  const current = Math.min(active, Math.max(0, options.length - 1));
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${current}"]`)?.scrollIntoView({ block: "nearest" });
  }, [current]);

  function choose(i: number) {
    const opt = options[i];
    if (!opt) return;
    close();
    opt.run();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((current + 1) % Math.max(1, options.length)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((current - 1 + options.length) % Math.max(1, options.length)); }
    else if (e.key === "Home" && e.ctrlKey) { e.preventDefault(); setActive(0); }
    else if (e.key === "End" && e.ctrlKey) { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === "Enter") { e.preventDefault(); choose(current); }
  }

  let lastGroup = "";
  const activeId = options[current] ? `${listId}-${current}` : undefined;

  return (
    <Dialog open={ui.palette} onClose={close} title="Search the vault" bare className="v-palette" initialFocus={inputRef}>
      <div className="v-palette-input">
        <Search size={18} />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setActive(0); }}
          onKeyDown={onKeyDown}
          placeholder="Search prompts, skills, commands, tags…"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={activeId}
          aria-autocomplete="list"
          aria-label="Search the vault"
          autoComplete="off"
          spellCheck={false}
        />
        <Kbd>Esc</Kbd>
      </div>
      {options.length === 0 ? (
        <div className="v-palette-empty" role="status">
          Nothing matches “{query}”. Try fewer words, or a tag such as <b>review</b> or <b>agents</b>.
        </div>
      ) : (
        <ul ref={listRef} id={listId} role="listbox" aria-label="Results" className="v-palette-list">
          {options.map((o, i) => {
            const heading = o.group !== lastGroup ? o.group : null;
            lastGroup = o.group;
            const OIcon = o.icon;
            return (
              <li key={o.id} role="presentation">
                {heading && <div className="v-eyebrow v-palette-group" role="presentation">{heading}</div>}
                <div
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={i === current}
                  className="v-opt"
                  onMouseMove={() => { if (i !== current) setActive(i); }}
                  onClick={() => choose(i)}
                >
                  <span className="v-tile-icon sm"><OIcon size={16} /></span>
                  <span className="body">
                    <span className="t">{o.title}</span>
                    {o.detail && <span className="d">{o.detail}</span>}
                  </span>
                  {o.end && <span className="end v-hide-sm">{o.end}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="v-palette-foot" aria-hidden="true">
        <span><Kbd>↑</Kbd><Kbd>↓</Kbd> to move</span>
        <span><Kbd>↵</Kbd> to open</span>
        <span className="v-hide-sm">{fullText ? "Searching titles, tags and full text" : "Searching titles and tags…"}</span>
      </div>
    </Dialog>
  );
}
