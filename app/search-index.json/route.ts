import { getSearchDocs } from "@/lib/content";

// Written once at build time to /search-index.json; the search box fetches it on first use.
export const dynamic = "force-static";

export function GET() {
  return Response.json(getSearchDocs());
}
