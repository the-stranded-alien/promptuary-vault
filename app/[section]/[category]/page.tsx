import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionView } from "@/components/SectionView";
import { getIndex } from "@/lib/content";

export const dynamicParams = false;

export function generateStaticParams() {
  return getIndex().sections.flatMap((s) => s.categories.map((c) => ({ section: s.id, category: c.id })));
}

type Params = Promise<{ section: string; category: string }>;

function find(section: string, category: string) {
  const s = getIndex().sections.find((x) => x.id === section);
  const c = s?.categories.find((x) => x.id === category);
  return s && c ? { s, c } : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { section, category } = await params;
  const f = find(section, category);
  return f
    ? { title: `${f.c.name} ${f.s.name.toLowerCase()}`, description: `${f.c.items.length} ${f.s.name.toLowerCase()} for ${f.c.name}: ${f.c.items.map((i) => i.title).join(", ")}.`, alternates: { canonical: `/${section}/${category}/` } }
    : {};
}

export default async function CategoryPage({ params }: { params: Params }) {
  const { section, category } = await params;
  if (!find(section, category)) notFound();
  return <SectionView sectionId={section} categoryId={category} />;
}
