import type { Metadata } from "next";
import { FavouritesView } from "@/components/FavouritesView";

export const metadata: Metadata = { title: "Favourites", robots: { index: false } };

export default function FavouritesPage() {
  return <FavouritesView />;
}
