/**
 * Server-side: every product edit saved in Admin → Products, for the product pages, the
 * category cards and /api/catalogue-quote. One small request for all of them, cached for a
 * minute and refreshed at once when staff save (POST /api/product-revalidate busts the tag).
 * If the API cannot be reached the site simply shows the products as written in code.
 */
import { API_URL } from "@/config/api";

export const PRODUCT_CONTENT_TAG = "product-content";

export async function getProductOverrides() {
  if (!API_URL) return {};
  try {
    const res = await fetch(`${API_URL}/products/content`, {
      next: { revalidate: 60, tags: [PRODUCT_CONTENT_TAG] },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return {};
    const json = await res.json();
    const data = json?.data;
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}
