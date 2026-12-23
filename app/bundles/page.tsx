import type { Metadata } from "next";
import { BundlesView } from "@/components/BundlesView";

export const metadata: Metadata = { title: "Bundles", description: "Prompts and skills that belong together, for one job: ship a feature, review code, research and write, and more.", alternates: { canonical: "/bundles/" } };

export default function BundlesPage() {
  return <BundlesView />;
}
