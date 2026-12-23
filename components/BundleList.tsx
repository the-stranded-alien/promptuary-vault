"use client";

import Link from "next/link";
import { NamedIcon } from "@/icons";
import { bundleHref } from "@/lib/bundles";
import type { BundleMeta } from "@/lib/types";

export function BundleList({ bundles, level = 3 }: { bundles: BundleMeta[]; level?: 2 | 3 }) {
  const H = level === 2 ? "h2" : "h3";
  return (
    <div className="v-grid v-bundles">
      {bundles.map((b) => (
        <article key={b.id} className="v-card">
          <div className="v-card-top"><NamedIcon name={b.icon} size={14} /> <span>Bundle · {b.steps.length} steps</span></div>
          <H className="v-card-title"><Link href={bundleHref(b.id)}>{b.title}</Link></H>
          <p className="v-card-desc">{b.description}</p>
        </article>
      ))}
    </div>
  );
}
