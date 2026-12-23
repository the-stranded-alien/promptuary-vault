"use client";

import { Warning } from "@/icons";
import { EmptyState } from "@/components/ui";

/** Shown in place of a page that stopped working. The header, search and Settings stay. */
export default function PageError({ reset }: { reset: () => void }) {
  return (
    <div className="v-page">
      <EmptyState icon={Warning} title="This page stopped working"
        action={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
            <button type="button" className="v-btn v-btn-primary" onClick={() => location.reload()}>Reload the page</button>
            <button type="button" className="v-btn v-btn-secondary" onClick={reset}>Try again</button>
          </div>
        }>
        Your favourites and notes are safe in this browser.
      </EmptyState>
    </div>
  );
}
