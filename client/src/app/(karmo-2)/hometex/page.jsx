import DivisionPage from "@/components/karmo/division/DivisionPage";
import JsonLd from "@/components/seo/JsonLd";
import { pageMetadata } from "@/config/site";
import hometex from "@/data/divisions/hometex";
import { breadcrumbSchema, collectionSchema } from "@/lib/schema";
import PageGuide from "@/components/karmo/seo/PageGuide";
import { PAGE_GUIDES } from "@/data/seo/pageGuides";

const DESCRIPTION =
  "Comforter, pillow and bed sheet prices in Bangladesh: Karmo HomeTex microfiber comforters in 18 prints, sleeping pillows, cushions and bedding sets.";

export const metadata = pageMetadata({
  title: "Comforter, Bed Sheet & Pillow Price in BD | Karmo Group",
  description: DESCRIPTION,
  path: "/hometex",
  image: "/pages/hometex/orange-patchwork-comforter-bedroom.webp",
  imageAlt: "Orange patchwork Karmo comforter on a bed in a sunlit room",
});

const PILLOW = "/pages/hometex/pillow";
const VIEWS = "/products/hometex/comforter/views";
const SUB = "/pages/hometex/hometex-first-sub";

/* Client, 14 Dec 2026: the Furniture page's running order —
   hero → icons → four square pictures → banner → three pictures → banner → products.
   Set here, not in data/divisions/hometex.js: the bed sheet, towel and other HomeTex pages spread that file. */
const page = {
  ...hometex,
  recommended: null,
  shapeGrid: null,
  lounge: null,
  furnitureBrands: {
    heading: "Karmo HomeTex in the room",
    sofas: [
      { id: "comforter", src: `${VIEWS}/azure-bloom-bed.webp`, alt: "Karmo Azure Bloom comforter on a bed with white pillows", label: "Comforter", href: "/hometex/comforter" },
      { id: "pillow", src: `${PILLOW}/aesthetic/relax-time-window.webp`, alt: "Two white Karmo pillows stacked on a bed by a bright window", label: "Pillow", href: "/hometex/pillow" },
      { id: "cushion", src: `${PILLOW}/pillow-banner.webp`, alt: "White Karmo cushions on a grey sofa", label: "Cushion", href: "/hometex/pillow/cushion-16x16" },
      { id: "bedding", src: "/shared/divisions/hometex-karmo-bedding-set.webp", alt: "Karmo pillow, folded sheet and rolled comforter on a bed", label: "Bedding set", href: "/hometex/bed-sheet" },
    ],
  },
  pictureStory: {
    top: {
      image: { src: `${VIEWS}/sapphire-mosaic-wide.webp`, alt: "Blue patchwork Karmo comforter on a bed in a sunlit room", position: "object-right" },
      title: ["Elegance woven", "for peaceful nights"],
    },
    trio: {
      label: "Why Karmo HomeTex",
      items: [
        { src: `${SUB}/woman-asleep-black-gold-comforter.webp`, alt: "A woman asleep under a black and gold Karmo comforter", label: "Deep, peaceful sleep", position: "object-[55%_center]" },
        { src: `${SUB}/green-floral-comforter-glass-jar.webp`, alt: "A green floral Karmo comforter folded into a glass jar", label: "Soft and full", position: "object-[43%_center]" },
        { src: `${SUB}/aqua-comforter-quilted-edge.webp`, alt: "Hands holding the quilted edge of an aqua Karmo comforter", label: "Quilted with care" },
      ],
    },
    bottom: {
      image: { src: `${PILLOW}/hero/pillow-floating-cloud-feathers-wide.webp`, alt: "Two Karmo Plush pillows floating over soft clouds with feathers", position: "object-[85%_center]" },
      title: ["The comfort", "you feel every day"],
    },
  },
};

/**
 * `/hometex` — the HomeTex division catalogue.
 * Renders the shared `DivisionPage` template with the hometex data.
 * Lives in (karmo-2) so it shares HeaderTwo + Footer with the homepage.
 */
export default function HomeTexRoute() {
  const items = [...page.furnitureBrands.sofas.map((s) => ({ name: s.label, path: s.href, image: s.src })), ...page.products.items.map((p) => ({ name: `Comforter ${p.name}`, path: p.href, image: p.image }))];
  return (
    <>
      <JsonLd
        data={[
          breadcrumbSchema([["HomeTex", "/hometex"]]),
          collectionSchema({ name: "Karmo HomeTex", description: DESCRIPTION, path: "/hometex", items }),
        ]}
      />
      <DivisionPage data={page} />
      <PageGuide guide={PAGE_GUIDES["/hometex"]} />
    </>
  );
}
