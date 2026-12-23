import { Product } from '../product/product.model';

/**
 * The goods of an order. Karmo keeps no count of what lies in the store (owner, 24 Dec 2026): nothing is
 * checked or taken off when an order is placed. What was sent, what came back and who did it is read from
 * the orders themselves (order.movements.ts). A product that cannot be sold now is set to "Not available".
 */
const same = (a: unknown, b: unknown) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

/** The variant a colour and size name; undefined for a product without variants or when nothing matches. */
export function variantOf(product: any, color?: unknown, size?: unknown): any | undefined {
    if (!product?.variants?.length || (!color && !size)) return undefined;
    const fits = product.variants.filter((v: any) => (!color || same(v.color, color)) && (!size || same(v.size, size)));
    // Only a colour, or only a size, and several fit: it has not been chosen yet.
    return fits.every((v: any) => same(v.color, fits[0].color) && same(v.size, fits[0].size)) ? fits[0] : undefined;
}

/** How many of a product were sold in all (best sellers): `n` more, or less when `n` is below zero. */
export async function countSold(line: { product?: unknown }, n: number): Promise<void> {
    if (line.product && n) await Product.updateOne({ _id: line.product }, { $inc: { totalSold: n } });
}
