import type { Metadata } from "next";
import { MineView } from "@/components/MineView";

export const metadata: Metadata = { title: "Yours", robots: { index: false } };

export default function MinePage() {
  return <MineView />;
}
