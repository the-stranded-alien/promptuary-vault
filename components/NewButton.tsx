"use client";

import { useRouter } from "next/navigation";
import { ChevronDown, Plus, Upload, iconByName } from "@/icons";
import { KINDS, newHref } from "@/lib/mine";
import { Menu } from "./ui";
import { useVault } from "./VaultProvider";

export function NewButton({ small }: { small?: boolean }) {
  const router = useRouter();
  const { ui } = useVault();
  return (
    <Menu label="New" showTooltip={false} buttonClassName={`v-btn v-btn-primary${small ? " v-btn-sm" : ""}`}
      items={[...KINDS.map((k) => ({ label: k.name, icon: iconByName(k.icon), hint: k.id === "prompt" ? "N" : undefined, onSelect: () => router.push(newHref(k.id)) })),
        { divider: true }, { label: "Import…", icon: Upload, onSelect: () => ui.setImporting(true) }]}>
      <Plus size={16} /> New <ChevronDown size={12} />
    </Menu>
  );
}
