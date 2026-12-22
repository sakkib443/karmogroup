"use client";

import { createContext, useContext } from "react";
import { footwearContent } from "@/data/divisions/foamFootwear";
import { useLiveProduct } from "@/components/karmo/product/useLiveProduct";

/**
 * The footwear page's foams, shoe cut-away, density chart, roll sizes and partner logos: the
 * code's (data/divisions/foamFootwear.js) with what staff changed in Admin → Products → Foam →
 * Footwear page. In the editor's preview it follows the form as you type.
 */
const FootwearContext = createContext(footwearContent);

export function FootwearContentProvider({ content, children }) {
  const live = useLiveProduct(content || footwearContent);
  return <FootwearContext.Provider value={live || footwearContent}>{children}</FootwearContext.Provider>;
}

/** One part of the content, falling back to the code's when a saved edit leaves it out. */
export function useFootwear() {
  const c = useContext(FootwearContext) || footwearContent;
  return {
    range: c.range || footwearContent.range,
    cutaway: { ...footwearContent.cutaway, ...c.cutaway },
    densityRows: c.densityRows || footwearContent.densityRows,
    densityRanges: c.densityRanges || footwearContent.densityRanges,
    densitySizes: { ...footwearContent.densitySizes, ...c.densitySizes },
    partners: c.partners || footwearContent.partners,
    texts: { ...footwearContent.texts, ...c.texts },
  };
}
