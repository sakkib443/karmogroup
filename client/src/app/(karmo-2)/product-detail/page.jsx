import { redirect } from "next/navigation";

import { getMattressProductDetail, sharedProductDetail } from "@/components/karmo/product/productDetailData";

/**
 * Legacy URL — forwards to `/mattress/[slug]`.
 * Prefer the division URL going forward.
 */
export default async function LegacyProductDetailPage({ searchParams }) {
  const params = await searchParams;
  redirect((getMattressProductDetail(params?.p) || sharedProductDetail).href);
}
