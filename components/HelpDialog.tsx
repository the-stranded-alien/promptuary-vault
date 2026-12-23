"use client";

import { useState } from "react";
import { Search } from "@/icons";
import { Dialog, Kbd, useModKey } from "./ui";
import { useVault, type SettingsTab } from "./VaultProvider";

const TOPICS: { title: string; items: { q: string; a: string; open?: [string, SettingsTab] }[] }[] = [
  { title: "Getting started", items: [
    { q: "How does it work?", a: "Find an entry, fill in the blanks and choose Copy. Then paste it into Claude, ChatGPT or any other assistant." },
    { q: "What are the blanks?", a: "Words such as {{LANGUAGE}} in an entry. Each one is a field beside the text. What you type is remembered for that entry." },
    { q: "Finding something", a: "Search looks through titles, tags and the full text. Home and every section also have filters: favourites, notes, blanks and tags." },
  ] },
  { title: "Bundles", items: [
    { q: "What is a bundle?", a: "A few entries that belong together for one job, in the order you need them. Open Bundles in the sidebar, or choose a job on Home." },
    { q: "Use a bundle in a chat", a: "Fill in the blanks once, then choose Copy all and paste it into your assistant. It works through the steps one at a time. You can also copy a single step." },
    { q: "Use a bundle in Claude Code, Codex or another tool", a: "Choose Download and pick your tool. You get a ZIP with the skills in the folder that tool reads, and a page on how to use them. Unpack it in your project." },
    { q: "Change a bundle", a: "Choose Add to Yours. You get a copy of each entry in a collection with the bundle’s name, with your answers filled in. Undo takes them out again." },
  ] },
  { title: "Tool guides", items: [
    { q: "Get better at Claude, ChatGPT, Copilot or another tool", a: "Open Tools and choose one. Its guide has first steps, set-up, daily habits, tips, shortcuts and common mistakes, and entries here that go well with it." },
    { q: "Not sure which tool to use?", a: "Open Tools, then Compare Tools. One page matches jobs to tools. The other shows where each tool keeps instructions, skills and commands." },
    { q: "Is a guide up to date?", a: "The end of each guide names its official sources and the day it was checked. These tools change often, so trust the source if they differ." },
  ] },
  { title: "Your own entries", items: [
    { q: "Write your own", a: "Choose New at the top, or press N. It saves as you type. Put {{NAME}} in capitals wherever something changes each time, and it becomes a blank to fill in." },
    { q: "Change a built-in entry", a: "Open it and choose Make it mine. You get a copy to edit, and the original stays as it is." },
    { q: "Tags and collections", a: "Separate them with commas. A collection groups entries in Yours, for example by project or client." },
    { q: "Get an older version back", a: "Open your entry, then More ways to use this, then Version history. The last 30 versions are kept." },
  ] },
  { title: "Import and export", items: [
    { q: "Bring in what I already have", a: "Choose New, then Import. You can paste text, or choose Markdown files, a skill folder or a ZIP. Dropping them anywhere in AI Vault works too. You see what was found, and what you already have, before anything is saved." },
    { q: "Is it safe to import a skill with scripts?", a: "AI Vault shows scripts and never runs them. Your AI tool can run them, so read them first and only use skills from people you trust." },
    { q: "Take my entries out", a: "In Yours, choose Export for everything or one collection. You get a ZIP of Markdown files, with skills in folders your AI tool can use. For one entry, open its menu." },
  ] },
  { title: "Your folder", items: [
    { q: "Keep my entries in a folder", a: "In Settings, under Storage, choose a folder. Your entries become Markdown files there, and changes go both ways. It works in Chrome and Edge on a computer. In other browsers, use Export." },
    { q: "Use my skills in Claude Code or another tool", a: "Skills are in skills, with a folder and a SKILL.md each, and commands are in commands. Copy or link the ones you want into the place your tool reads." },
    { q: "What if I change the same entry in both places?", a: "AI Vault asks: Keep mine, Use the other or Keep both. It also asks before it deletes anything, here or in the folder." },
  ] },
  { title: "Using an entry", items: [
    { q: "Preview, source or both", a: "Choose Preview, Source or Split above an entry. Split shows both side by side, and needs a wide window." },
    { q: "Copy as a skill or a command", a: "Open More ways to use this, next to Copy. It makes a SKILL.md or a slash command for Claude Code, or a Markdown file." },
    { q: "Open in Claude or ChatGPT", a: "This opens their website with the text already filled in, so the text is sent to them. Long entries are cut short there: copy and paste those.", open: ["Open Entries", "entries"] },
    { q: "Favourites and notes", a: "Choose the star to keep an entry in Favourites. Every entry also has room for your own notes." },
  ] },
  { title: "Storage and backup", items: [
    { q: "Where are my entries, favourites and notes?", a: "In this browser, on this device. They aren’t uploaded, so they don’t appear in other browsers or on your phone by themselves.", open: ["Open Storage", "storage"] },
    { q: "Moving to another device", a: "Back up in Settings → Storage, send yourself the file, and choose Restore on the other device.", open: ["Open Storage", "storage"] },
    { q: "Can I lose them?", a: "Clearing this site’s data in the browser removes them. Choose Keep my data in Settings, and keep a backup.", open: ["Open Storage", "storage"] },
    { q: "Undoing a change", a: "Choose Undo in the message at the bottom. It stays for eight seconds." },
    { q: "Working offline", a: "After your first visit every entry opens without a connection. You can also install AI Vault.", open: ["Open App", "app"] },
  ] },
  { title: "Settings", items: [
    { q: "More room on the screen", a: "Hide the sidebar with the button beside the logo, and choose List beside the filters to see more entries at once." },
    { q: "Dark theme and high contrast", a: "Use the button at the top, or Settings → Appearance. System follows your device.", open: ["Open Appearance", "appearance"] },
    { q: "What changed in the last version?", a: "Every version and its changes are listed in Settings.", open: ["Open Versions", "versions"] },
  ] },
];

export function HelpDialog() {
  const { ui } = useVault();
  const mod = useModKey();
  const [query, setQuery] = useState("");
  const close = () => { ui.setHelp(false); setQuery(""); };
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const match = (text: string) => words.every((w) => text.toLowerCase().includes(w));
  const shortcuts: { title: string; items: [string[], string][] }[] = [
    { title: "Anywhere", items: [[[mod, "K"], "Search"], [["/"], "Search"], [["N"], "New prompt"], [[","], "Settings"], [["?"], "Help"], [["Esc"], "Close what’s open"]] },
    { title: "On an entry", items: [[["C"], "Copy"], [["F"], "Add to favourites, or remove"], [["E"], "Edit, if it’s yours"], [["P"], "Preview or source"], [["["], "Previous entry"], [["]"], "Next entry"]] },
  ];
  const topics = TOPICS.map((t) => ({ ...t, items: t.items.filter((i) => match(`${t.title} ${i.q} ${i.a}`)) })).filter((t) => t.items.length);
  const groups = shortcuts.map((g) => ({ ...g, items: g.items.filter(([k, what]) => match(`${k.join(" ")} ${what} shortcuts keyboard`)) })).filter((g) => g.items.length);
  return (
    <Dialog open={ui.help} onClose={close} title="Help" className="v-help">
      <div className="v-help-search" role="search">
        <Search size={16} />
        <input type="search" className="v-input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search help" aria-label="Search help" />
      </div>
      {!query && <div className="v-help-tour"><span>New here? See the main parts in under a minute.</span><button type="button" className="v-btn v-btn-secondary v-btn-sm" onClick={() => { close(); ui.setTour(true); }}>Take the tour</button></div>}
      <div className="v-help-body" tabIndex={0} role="region" aria-label="Answers">
        <div>
          {topics.map((t) => (
            <section key={t.title}>
              <h3 className="v-eyebrow">{t.title}</h3>
              {t.items.map((i) => (
                <div key={i.q} className="v-topic">
                  <h4>{i.q}</h4>
                  <p>{i.a}</p>
                  {i.open && <button type="button" className="v-link" onClick={() => { close(); ui.setSettings(i.open![1]); }}>{i.open[0]}</button>}
                </div>
              ))}
            </section>
          ))}
        </div>
        {groups.length > 0 && (
          <section>
            <h3 className="v-eyebrow">Shortcuts</h3>
            {groups.map((g) => (
              <dl key={g.title} className="v-shortcuts" aria-label={g.title}>
                {g.items.map(([k, what]) => <div key={k.join()}><dt>{what}</dt><dd>{k.map((key) => <Kbd key={key}>{key}</Kbd>)}</dd></div>)}
              </dl>
            ))}
          </section>
        )}
        <p role="status" className="v-muted">{!topics.length && !groups.length && `Nothing in Help matches “${query}”. Try one word.`}</p>
      </div>
    </Dialog>
  );
}
