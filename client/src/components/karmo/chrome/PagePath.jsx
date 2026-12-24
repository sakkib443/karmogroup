"use client";

import { Fragment } from "react";
import Link from "@/components/karmo/HoverLink"; /* a link that fetches its page ahead on hover or touch, not on sight */
import { usePathname } from "next/navigation";

import { PAGE_HEADINGS } from "@/components/karmo/chrome/pageHeading";

/**
 * The page path over the icon strip: Home > Foam > Furniture & Upholstery, the open page in red
 * (client, 20 Dec 2026). A landing page finds its trail in TRAILS; a product page passes its own:
 * trail = [["Foam", "/foam"], ["Karmo 280"]]. The home page has none, so nothing shows there.
 */
const FOAM = ["Foam", "/foam"];
const HOMETEX = ["HomeTex", "/hometex"];
const CHEMICALS = ["Chemicals & Polymers", "/chemicals"];

export const TRAILS = {
  "/foam": [FOAM],
  "/foam/furniture": [FOAM, ["Furniture & Upholstery"]],
  "/foam/bed-automotive": [FOAM, ["Bed & Automotive"]],
  "/foam/footwear": [FOAM, ["Footwear"]],
  "/mattress": [["Mattress"]],
  "/hometex": [HOMETEX],
  "/hometex/comforter": [HOMETEX, ["Comforter"]],
  "/hometex/pillow": [HOMETEX, ["Pillow"]],
  "/hometex/bed-sheet": [HOMETEX, ["Bed Sheet"]],
  "/hometex/quilts": [HOMETEX, ["Quilts & Bed Spreads"]],
  "/hometex/mosquito-net": [HOMETEX, ["Airflow Mosquito Net"]],
  "/hometex/towels": [HOMETEX, ["Towels & Wipes"]],
  "/chemicals": [CHEMICALS],
  "/chemicals/polyurethane": [CHEMICALS, ["Polyurethane / Solvent"]],
  "/chemicals/specialized": [CHEMICALS, ["Specialized Chemicals & Additives"]],
  "/chemicals/karmo-adhesive": [CHEMICALS, ["Karmo Adhesive"]],
  "/chemicals/evergain": [CHEMICALS, ["Evergain Chemical"]],
  "/chemicals/sodium-silicate": [CHEMICALS, ["Sodium Silicate"]],
  "/about": [["About Us"]],
};

export default function PagePath({ trail, className = "pt-6 md:pt-7" }) {
  const pathname = usePathname();
  const steps = trail ?? TRAILS[pathname];
  /* A landing page with a search heading shows its path on the banner instead (HeroSearchHeading). */
  if (!steps || (!trail && PAGE_HEADINGS[pathname])) return null;

  const all = [["Home", "/"], ...steps];
  return (
    <div className={`px-5 ${className}`}>
    <nav aria-label="Breadcrumb">
      <ol className="body-copy flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[13.5px] font-medium leading-snug text-ink/75 md:gap-x-3 md:text-[15px]">
        {all.map(([label, href], i) => {
          const here = i === all.length - 1;
          return (
            <Fragment key={label}>
              {i > 0 && <li aria-hidden className="text-ink/60">&gt;</li>}
              <li>
                {here ? (
                  <span aria-current="page" className="font-semibold text-brand">{label}</span>
                ) : (
                  <Link href={href} className="transition-colors hover:text-brand">{label}</Link>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
    </div>
  );
}
