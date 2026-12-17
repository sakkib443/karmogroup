import DivisionPage from "@/components/karmo/division/DivisionPage";
import hometex from "@/data/divisions/hometex";

export const metadata = {
  title: "Airflow Mosquito Net — HomeTex | Karmo Group",
  description: "Karmo HomeTex Airflow Mosquito Net — soft, breathable home comfort, made in Bangladesh since 1965.",
};

/* `/hometex/mosquito-net` — its own page, opened from the HomeTex menu (client, 6 Dec 2026).
   Uses the HomeTex division template for now; its own content comes next. */
const page = {
  ...hometex,
  slug: "mosquito-net",
  banner: {
    ...hometex.banner,
    slides: [{ id: "mosquito-net-1", bg: "/pages/hometex/hometex-slide-blue.webp", headline: "Airflow mosquito nets for peaceful nights", align: "left" }],
  },
};

export default function MosquitoNetRoute() {
  return <DivisionPage data={page} />;
}
