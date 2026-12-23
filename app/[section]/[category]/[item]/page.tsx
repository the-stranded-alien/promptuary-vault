import { OG } from "@/lib/formats";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ItemView } from "@/components/ItemView";
import { findItem, getIndex, getItemContent } from "@/lib/content";

export const dynamicParams = false;

export function generateStaticParams() {
  return getIndex().sections.flatMap((s) =>
    s.categories.flatMap((c) => c.items.map((i) => ({ section: s.id, category: c.id, item: i.id }))),
  );
}

type Params = Promise<{ section: string; category: string; item: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { section, category, item } = await params;
  const f = findItem(section, category, item);
  if (!f) return {};
  return {
    title: f.item.title,
    description: f.item.description,
    keywords: f.item.tags,
    alternates: { canonical: `/${f.item.key}/` },
    openGraph: { ...OG, title: f.item.title, description: f.item.description, type: "article" },
  };
}

export default async function ItemPage({ params }: { params: Params }) {
  const { section, category, item } = await params;
  const f = findItem(section, category, item);
  const content = f && getItemContent(f.item.key);
  if (!f || !content) notFound();
  return <ItemView itemKey={f.item.key} markdown={content.markdown} reference={content.reference} />;
}
