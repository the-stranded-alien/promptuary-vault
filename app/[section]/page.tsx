import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionView } from "@/components/SectionView";
import { getIndex } from "@/lib/content";

export const dynamicParams = false;

export function generateStaticParams() {
  return getIndex().sections.map((s) => ({ section: s.id }));
}

type Params = Promise<{ section: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { section } = await params;
  const s = getIndex().sections.find((x) => x.id === section);
  return s ? { title: s.name, description: s.description, alternates: { canonical: `/${s.id}/` } } : {};
}

export default async function SectionPage({ params }: { params: Params }) {
  const { section } = await params;
  if (!getIndex().sections.some((s) => s.id === section)) notFound();
  return <SectionView sectionId={section} />;
}
