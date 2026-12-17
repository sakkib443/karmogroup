import DivisionPage from "@/components/karmo/division/DivisionPage";
import hometex from "@/data/divisions/hometex";

export const metadata = {
  title: "Wipes / Towels — HomeTex | Karmo Group",
  description: "Karmo HomeTex Wipes / Towels — soft, breathable home comfort, made in Bangladesh since 1965.",
};

/* `/hometex/towels` — its own page, opened from the HomeTex menu (client, 6 Dec 2026).
   Uses the HomeTex division template for now; its own content comes next. */
const page = {
  ...hometex,
  slug: "towels",
  banner: {
    ...hometex.banner,
    slides: [{ id: "towels-1", bg: "/pages/hometex/hometex-slide-red.webp", headline: "Soft towels and wipes for every day", align: "left" }],
  },
};

export default function TowelsRoute() {
  return <DivisionPage data={page} />;
}
