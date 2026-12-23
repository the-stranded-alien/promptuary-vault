import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BundleView } from "@/components/BundleView";
import { bundleHref } from "@/lib/bundles";
import { getIndex, getItemContent } from "@/lib/content";
import { OG } from "@/lib/formats";

export const dynamicParams = false;

export function generateStaticParams() {
  return getIndex().bundles.map((b) => ({ bundle: b.id }));
}

type Params = Promise<{ bundle: string }>;
const find = async (params: Params) => { const { bundle } = await params; return getIndex().bundles.find((b) => b.id === bundle); };

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const b = await find(params);
  return b ? { title: b.title, description: `${b.description}.`, alternates: { canonical: bundleHref(b.id) }, openGraph: { ...OG, title: b.title, description: `${b.description}.` } } : {};
}

export default async function BundlePage({ params }: { params: Params }) {
  const b = await find(params);
  if (!b) notFound();
  return <BundleView id={b.id} texts={b.steps.map((s) => getItemContent(s.key)!.markdown)} />;
}
