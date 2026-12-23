import type { Metadata } from "next";
import { Suspense } from "react";
import { OwnEntryView } from "@/components/OwnEntryView";

export const metadata: Metadata = { title: "Yours", robots: { index: false } };

// One page for every entry of the user's own: only their browser knows which ones exist.
export default function OwnEntryPage() {
  return <Suspense><OwnEntryView /></Suspense>;
}
