"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "@/icons";
import { TOUR_KEY, readSmall, writeSmall } from "@/lib/store";
import { useVault } from "./VaultProvider";

const STOPS = [
  { at: "search", title: "Find anything", text: "Search titles, tags and the full text, here or on any page. Press ⌘K or Ctrl K." },
  { at: "jobs", title: "Start with a job", text: "A bundle holds the entries for one job, in order. Fill in the blanks once, then copy it all or use it in your tool." },
  { at: "library", title: "Look around the library", text: "Prompts, skills, workflows and evals. Tools has a guide for each assistant, from first steps to master tips." },
  { at: "new", title: "Add your own", text: "Write or import prompts and skills. You can also open any entry and choose Make it mine to change a copy." },
  { at: "settings", title: "It stays with you", text: "Everything is saved on this device. In Settings you can make a backup, or keep your entries in a folder." },
];
const PAD = 6;
/** The part of the page a stop is about. Some have one place on phones and another on computers. */
const find = (at: string) => [...document.querySelectorAll<HTMLElement>(`[data-tour="${at}"]`)].find((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
const done = () => { writeSmall(TOUR_KEY, "done"); offers.forEach((f) => f()); };
const offers = new Set<() => void>();

/** On Home, for someone who hasn't used AI Vault yet. */
export function TourOffer() {
  const { ui } = useVault();
  const show = useSyncExternalStore((cb) => { offers.add(cb); return () => { offers.delete(cb); }; }, () => readSmall(TOUR_KEY) === null, () => false);
  if (!show) return null;
  return (
    <section className="v-offer" aria-label="Tour">
      <p><b>New here?</b> See the main parts in under a minute.</p>
      <button type="button" className="v-btn v-btn-primary v-btn-sm" onClick={() => ui.setTour(true)}>Take the tour</button>
      <button type="button" className="v-btn v-btn-ghost v-btn-sm" onClick={done}>No, thanks</button>
    </section>
  );
}

export function Tour() {
  const { ui } = useVault();
  const pathname = usePathname(), router = useRouter();
  const on = ui.tour;
  useEffect(() => { if (on && pathname !== "/") router.push("/"); }, [on, pathname, router]);
  if (!on || pathname !== "/") return null;
  return <Stops onDone={() => { done(); ui.setTour(false); }} />;
}

function Stops({ onDone }: { onDone: () => void }) {
  const [stops, setStops] = useState<typeof STOPS>([]);
  const [n, setN] = useState(0);
  const [box, setBox] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const card = useRef<HTMLDivElement>(null), next = useRef<HTMLButtonElement>(null);
  const [from] = useState(() => document.activeElement as HTMLElement | null);
  const stop = stops[n];

  // Home may have opened a moment ago, so look for its parts once it is drawn
  useEffect(() => {
    const id = setTimeout(() => setStops(STOPS.filter((s) => find(s.at))), 60);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => () => { if (from?.isConnected) from.focus(); else document.getElementById("main")?.focus(); }, [from]);

  const measure = useCallback(() => {
    const el = stop && find(stop.at);
    if (!el) return setBox(null);
    const r = el.getBoundingClientRect(), top = Math.max(4, r.top - PAD);
    setBox({ top, left: Math.max(4, r.left - PAD), width: Math.min(r.width + PAD * 2, window.innerWidth - 8), height: Math.min(r.bottom + PAD, window.innerHeight - 4) - top });
  }, [stop]);
  useLayoutEffect(() => {
    if (stop) find(stop.at)?.scrollIntoView({ block: "center" });
    const id = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(id);
  }, [stop, measure]);
  useEffect(() => {
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => { window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, [measure]);
  const shown = box !== null;
  useEffect(() => { if (shown) next.current?.focus(); }, [stop, shown]); // the card appears after it is measured

  if (!stop || !box) return null;
  const last = n === stops.length - 1;
  const go = () => (last ? onDone() : setN(n + 1));
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onDone(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); go(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); setN(Math.max(0, n - 1)); }
    else if (e.key === "Tab") {
      e.preventDefault();
      const all = [...card.current!.querySelectorAll("button")], at = all.indexOf(document.activeElement as HTMLButtonElement);
      all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
    }
  }

  const width = Math.min(340, window.innerWidth - 24), room = 220;
  const left = Math.min(Math.max(12, box.left + box.width / 2 - width / 2), window.innerWidth - width - 12);
  const under = box.top + box.height + 12, below = under + room < window.innerHeight;
  const place = below ? { top: under } : box.top > room ? { bottom: window.innerHeight - box.top + 12 } : { bottom: 16 };
  return createPortal(
    <div className="v-tour" onKeyDown={onKeyDown}>
      <div className="v-tour-block" onMouseDown={(e) => e.preventDefault()} />
      <div className="v-tour-light" style={box} aria-hidden="true" />
      <div ref={card} className="v-tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text" style={{ width, left, ...place }}>
        <div className="v-tour-head">
          <span>{n + 1} of {stops.length}</span>
          <button type="button" className="pr-icon-btn" aria-label="Close the tour" onClick={onDone}><X size={14} /></button>
        </div>
        <div aria-live="polite"><h2 id="tour-title">{stop.title}</h2><p id="tour-text">{stop.text}</p></div>
        <div className="v-tour-foot">
          {n > 0
            ? <button type="button" className="v-btn v-btn-ghost v-btn-sm" onClick={() => setN(n - 1)}><ChevronLeft size={12} /> Back</button>
            : <button type="button" className="v-btn v-btn-ghost v-btn-sm" onClick={onDone}>Skip</button>}
          <button ref={next} type="button" className="v-btn v-btn-primary v-btn-sm" onClick={go}>{last ? "Done" : <>Next <ChevronRight size={12} /></>}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
