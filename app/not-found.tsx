"use client";

import Link from "next/link";
import { Search } from "@/icons";
import { EmptyState } from "@/components/ui";
import { useVault } from "@/components/VaultProvider";

export default function NotFound() {
  const { ui } = useVault();
  return (
    <div className="v-page">
      <EmptyState icon={Search} title="This page isn't in the vault"
        action={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
            <button type="button" className="v-btn v-btn-primary" onClick={() => ui.setPalette(true)}><Search size={16} /> Search the vault</button>
            <Link className="v-btn v-btn-secondary" href="/">Go home</Link>
          </div>
        }>
        The link may be old, or the entry may have moved. Search for it by name instead.
      </EmptyState>
    </div>
  );
}
