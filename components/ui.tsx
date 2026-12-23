"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode, RefObject } from "react";
import { createPortal } from "react-dom";
import { X, type Icon } from "@/icons";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/* The dialog on top. Messages are shown inside it, because nothing behind an open dialog can be reached. */
let openDialogs: HTMLElement[] = [];
const watchers = new Set<() => void>();
const setOpenDialogs = (next: HTMLElement[]) => { openDialogs = next; watchers.forEach((w) => w()); };
export function useTopDialog(): HTMLElement | null {
  return useSyncExternalStore((w) => { watchers.add(w); return () => { watchers.delete(w); }; }, () => openDialogs.at(-1) ?? null, () => null);
}

/* ── Dialog ────────────────────────────────────────────────────────── */

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** A line under the title. */
  note?: string;
  /** Hide the visible header (the palette has its own input row). */
  bare?: boolean;
  className?: string;
  center?: boolean;
  initialFocus?: RefObject<HTMLElement | null>;
  role?: "dialog" | "alertdialog";
  describedBy?: string;
  children: ReactNode;
}

export function Dialog({ open, onClose, title, note, bare, className, center, initialFocus, role = "dialog", describedBy, children }: DialogProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; });

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const node = ref.current;
    if (node) setOpenDialogs([...openDialogs, node]);
    (initialFocus?.current ?? node)?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
      } else if (e.key === "Tab" && node) {
        const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === node)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    // A pressed button that is disabled or removed drops the focus on the page, outside the dialog
    function onLost(e: KeyboardEvent) {
      if (openDialogs.at(-1) !== node || document.activeElement !== document.body) return;
      if (e.key === "Escape") onKey(e);
      else if (e.key === "Tab") node?.focus(); // Tab then moves on from the dialog
    }
    node?.addEventListener("keydown", onKey);
    document.addEventListener("keydown", onLost, true);
    return () => {
      node?.removeEventListener("keydown", onKey);
      document.removeEventListener("keydown", onLost, true);
      setOpenDialogs(openDialogs.filter((d) => d !== node));
      if (previous && document.contains(previous)) previous.focus();
    };
  }, [open, initialFocus]);

  if (!open) return null;
  return createPortal(
    <div className={`v-overlay${center ? " center" : ""}`} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        ref={ref}
        role={role}
        aria-modal="true"
        aria-labelledby={bare ? undefined : titleId}
        aria-label={bare ? title : undefined}
        aria-describedby={describedBy}
        tabIndex={-1}
        className={`v-dialog${className ? ` ${className}` : ""}`}
      >
        {!bare && (
          <div className="v-dialog-head">
            <div className="v-dialog-title"><h2 id={titleId}>{title}</h2>{note && <p>{note}</p>}</div>
            <button type="button" className="pr-icon-btn" aria-label="Close" data-tooltip="Close" data-tooltip-align="end" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}

/* ── Menu ──────────────────────────────────────────────────────────── */

export type MenuEntry =
  | { label: string; icon?: Icon; hint?: string; onSelect: () => void }
  | { divider: true }
  | { heading: string };

interface MenuProps {
  label: string;
  items: MenuEntry[];
  children: ReactNode;
  buttonClassName?: string;
  tooltipAlign?: "start" | "end";
  showTooltip?: boolean;
}

export function Menu({ label, items, children, buttonClassName = "pr-icon-btn", tooltipAlign = "end", showTooltip = true }: MenuProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const close = useCallback((focusTrigger: boolean) => {
    setOpen(false);
    setPos(null);
    if (focusTrigger) btn.current?.focus();
  }, []);

  useLayoutEffect(() => {
    if (!open || !btn.current || !menu.current) return;
    const r = btn.current.getBoundingClientRect();
    const m = menu.current.getBoundingClientRect();
    let left = r.right - m.width;
    left = Math.min(Math.max(8, left), window.innerWidth - m.width - 8);
    let top = r.bottom + 6;
    if (top + m.height > window.innerHeight - 8) top = Math.max(8, r.top - m.height - 6);
    setPos({ top, left });
    menu.current.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onDown(e: PointerEvent) {
      const t = e.target as Node;
      if (!menu.current?.contains(t) && !btn.current?.contains(t)) close(false);
    }
    function onResize() { close(false); }
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", onResize);
    };
  }, [open, close]);

  function onKeyDown(e: React.KeyboardEvent) {
    const list = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const i = list.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
    else if (e.key === "Home") { e.preventDefault(); list[0]?.focus(); }
    else if (e.key === "End") { e.preventDefault(); list[list.length - 1]?.focus(); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === "Tab") close(false);
  }

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={buttonClassName}
        aria-label={label}
        data-tooltip={showTooltip ? label : undefined}
        data-tooltip-align={tooltipAlign}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => (open ? close(false) : setOpen(true))}
        onKeyDown={(e) => { if (e.key === "ArrowDown" && !open) { e.preventDefault(); setOpen(true); } }}
      >
        {children}
      </button>
      {open && createPortal(
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label={label}
          className="v-menu"
          style={pos ? { top: pos.top, left: pos.left } : { top: -9999, left: -9999 }}
          onKeyDown={onKeyDown}
        >
          {items.map((entry, i) => {
            if ("divider" in entry) return <hr key={i} />;
            if ("heading" in entry) return <div key={i} className="v-eyebrow v-menu-label" role="presentation">{entry.heading}</div>;
            const ItemIcon = entry.icon;
            return (
              <button key={i} type="button" role="menuitem" tabIndex={-1} onClick={() => { close(true); entry.onSelect(); }}>
                {ItemIcon && <ItemIcon size={16} />}
                <span>{entry.label}</span>
                {entry.hint && <span className="hint">{entry.hint}</span>}
              </button>
            );
          })}
        </div>,
        document.body,
      )}
    </>
  );
}

/* ── Small pieces ──────────────────────────────────────────────────── */

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="v-kbd">{children}</kbd>;
}

export function EmptyState({ icon: IconC, title, children, action, headingLevel = 2 }: { icon: Icon; title: string; children: ReactNode; action?: ReactNode; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="v-empty">
      <span className="v-tile-icon"><IconC size={22} /></span>
      <H>{title}</H>
      <p>{children}</p>
      {action}
    </div>
  );
}

/** ⌘ on Apple devices, Ctrl elsewhere. Rendered after mount to avoid a hydration mismatch. */
export function useModKey(): string {
  const [mod, setMod] = useState("Ctrl");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- platform is only known in the browser
    if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) setMod("⌘");
  }, []);
  return mod;
}

/** True while focus is in a text field, so single-key shortcuts stay out of the way. */
export function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT";
}
