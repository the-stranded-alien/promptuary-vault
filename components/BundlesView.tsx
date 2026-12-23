"use client";

import { Bundle } from "@/icons";
import { BundleList } from "./BundleList";
import { useVault } from "./VaultProvider";

export function BundlesView() {
  const { index } = useVault();
  return (
    <div className="v-page">
      <div className="v-page-head">
        <span className="v-tile-icon"><Bundle size={20} /></span>
        <div>
          <h1 className="v-page-title">Bundles</h1>
          <p className="v-page-lede">Entries that belong together, for one job. Fill in the blanks once, then copy them, keep them or use them in your tool.</p>
        </div>
      </div>
      <BundleList bundles={index.bundles} level={2} />
    </div>
  );
}
