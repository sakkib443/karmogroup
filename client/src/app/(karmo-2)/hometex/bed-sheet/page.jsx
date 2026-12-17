import DivisionPage from "@/components/karmo/division/DivisionPage";
import hometex from "@/data/divisions/hometex";

export const metadata = {
  title: "Bed Sheet — HomeTex | Karmo Group",
  description: "Karmo HomeTex Bed Sheet — soft, breathable home comfort, made in Bangladesh since 1965.",
};

/* `/hometex/bed-sheet` — its own page, opened from the HomeTex menu (client, 6 Dec 2026).
   Uses the HomeTex division template for now; its own content comes next. */
const page = {
  ...hometex,
  slug: "bed-sheet",
  banner: {
    ...hometex.banner,
    slides: [{ id: "bed-sheet-1", bg: "/pages/hometex/hometex-first-sub/bed.webp", headline: "Bed sheets made for better sleep", align: "left" }],
  },
};

export default function BedSheetRoute() {
  return <DivisionPage data={page} />;
}
