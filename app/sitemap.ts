import type { MetadataRoute } from "next";
import { getIndex } from "@/lib/content";
import { SITE_URL } from "@/lib/formats";

export const dynamic = "force-static";

/** Every page except Favourites, which only means something on one device. */
export default function sitemap(): MetadataRoute.Sitemap {
  const { sections, bundles } = getIndex();
  const paths = sections.flatMap((s) => [
    `${s.id}/`,
    ...s.categories.flatMap((c) => [`${s.id}/${c.id}/`, ...c.items.map((i) => `${i.key}/`)]),
  ]);
  return ["", "bundles/", ...bundles.map((b) => `bundles/${b.id}/`), ...paths].map((p) => ({ url: `${SITE_URL}/${p}` }));
}
