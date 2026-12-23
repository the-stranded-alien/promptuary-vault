"use client";

import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { Warning, X } from "@/icons";
import { Dialog, useTopDialog } from "./ui";
import { useVault } from "./VaultProvider";

/** Toasts (role="status", with Undo where it applies) and the shared confirm dialog. */
export function Overlays() {
  const { toasts, dismissToast, pendingConfirm } = useVault();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const bodyId = useId();
  const top = useTopDialog();

  const messages = (
      <div className="v-toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="v-toast">
            {t.tone === "error" && <Warning size={16} />}
            <span>{t.message}</span>
            {t.action && (
              <button type="button" onClick={() => { t.action!.run(); dismissToast(t.id); }}>{t.action.label}</button>
            )}
            <button type="button" className="x" aria-label="Dismiss" onClick={() => dismissToast(t.id)}>
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
  );

  return (
    <>
      {top ? createPortal(messages, top) : messages}
      <Dialog
        open={Boolean(pendingConfirm)}
        onClose={() => pendingConfirm?.resolve(false)}
        title={pendingConfirm?.title ?? ""}
        role="alertdialog"
        center
        describedBy={bodyId}
        // Danger confirmations focus Cancel, so Enter never destroys anything by accident.
        initialFocus={pendingConfirm?.danger ? cancelRef : confirmRef}
        className="v-confirm"
      >
        <div className="v-dialog-body" id={bodyId}>
          <p style={{ margin: 0, color: "var(--text-2)" }}>{pendingConfirm?.body}</p>
        </div>
        <div className="v-dialog-foot">
          <button ref={cancelRef} type="button" className="v-btn v-btn-secondary" onClick={() => pendingConfirm?.resolve(false)}>Cancel</button>
          <button ref={confirmRef} type="button" className={`v-btn ${pendingConfirm?.danger ? "v-btn-danger-solid" : "v-btn-primary"}`}
            onClick={() => pendingConfirm?.resolve(true)}>
            {pendingConfirm?.confirmLabel}
          </button>
        </div>
      </Dialog>
    </>
  );
}
