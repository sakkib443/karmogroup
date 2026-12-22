import ChemicalSchema from "@/components/karmo/division/ChemicalSchema";
import ChemicalSectionView from "@/components/karmo/division/ChemicalSectionView";
import StandardStrip from "@/components/karmo/home/StandardStrip";
import { editedPage } from "@/components/karmo/product/productOverrides";
import { getProductOverrides } from "@/components/karmo/product/productOverridesServer";
import { pageMetadata } from "@/config/site";
import { getChemicalSection } from "@/data/divisions/chemicalSections";

/**
 * One Chemicals section page (/chemicals/<slug>): the banner and the site-wide trust icons for
 * now; the rest comes later. Words and pictures from data/divisions/chemicalSections.js with
 * what staff changed in Admin → Products → Chemicals laid over them.
 */
async function sectionFor(slug) {
  const base = getChemicalSection(slug);
  return base && editedPage(base, await getProductOverrides(), "chemicals");
}

export async function chemicalSectionMetadata(slug) {
  const s = await sectionFor(slug);
  if (!s) return { title: "Chemicals" };
  return pageMetadata({
    title: s.seo?.title || s.metaTitle,
    description: s.seo?.description || s.description,
    path: `/chemicals/${s.slug}`,
    image: s.image,
    imageAlt: s.imageAlt,
  });
}

export async function ChemicalSectionRoute({ slug }) {
  const s = await sectionFor(slug);
  if (!s) return null;
  const path = `/chemicals/${s.slug}`;
  return (
    <>
      <ChemicalSchema path={path} name={s.name} description={s.seo?.description || s.description} />
      <ChemicalSectionView section={s} />
      <StandardStrip />
    </>
  );
}
