import DivisionPage from "@/components/karmo/division/DivisionPage";
import hometex from "@/data/divisions/hometex";

export const metadata = {
  title: "Quilts & Bed Spreads — HomeTex | Karmo Group",
  description: "Karmo HomeTex Quilts & Bed Spreads — soft, breathable home comfort, made in Bangladesh since 1965.",
};

/* `/hometex/quilts` — its own page, opened from the HomeTex menu (client, 6 Dec 2026).
   Uses the HomeTex division template for now; its own content comes next. */
const page = {
  ...hometex,
  slug: "quilts",
  banner: {
    ...hometex.banner,
    slides: [{ id: "quilts-1", bg: "/pages/hometex/comforter-3.webp", headline: "Quilts and bed spreads for every season", align: "left" }],
  },
};

export default function QuiltsRoute() {
  return <DivisionPage data={page} />;
}
