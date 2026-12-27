/**
 * The picture of an ordered product. The website's own catalogue comes first (it shows the product
 * itself; an older line may carry only the chosen fabric), then what the order line saved.
 * No picture is ever guessed from a name: a line nobody knows gets the parcel sign.
 */
import { useMemo } from 'react';
import { useGetProductOverridesQuery } from '@/redux/api/productContentApi';
import { allProducts, type Overrides } from '@/components/admin/products/catalogue';

/** Products that exist only in the sample orders: the nearest picture on the website. */
const SAMPLE_PICTURES: Record<string, string> = {
    'karmo-magnific-king': '/pages/mattress/divisions/karmo-king-mattress-main.webp',
    'karmo-magnific-queen': '/pages/mattress/divisions/karmo-king-mattress-main.webp',
    'karmo-ortho-plus-queen': '/pages/mattress/divisions/karmo-orthopaedic-mattress-bangladesh.webp',
    'karmo-ortho-plus-single': '/pages/mattress/divisions/karmo-orthopaedic-mattress-bangladesh.webp',
    'karmo-spring-comfort-semi-double': '/pages/mattress/divisions/karmo-bonnell-spring-mattress.webp',
    'poly-furniture-foam-set': '/pages/foam/furniture/products/karmo-poly-foam-bangladesh-set-v11.webp',
    'rebonded-sofa-cushion': '/pages/foam/furniture/products/karmo-2001-sofa-seat-foam-set-v11.webp',
    'high-density-foam-sheet-2': '/pages/foam/furniture/products/karmo-hd-high-density-foam-set-v11.webp',
    'hometex-cotton-bedsheet': '/shared/divisions/hometex-karmo-bedding-set.webp',
    'hometex-comforter-king': '/pages/hometex/blue-patchwork-comforter-bedroom.webp',
    'hometex-mattress-protector': '/pages/hometex/divisions/hometex-bed-linen.webp',
    'fibre-pillow-pair': '/products/hometex/pillow/relax-combo.webp',
    'memory-foam-pillow': '/products/hometex/pillow/plush-head.webp',
};

type Line = { slug?: string; thumbnail?: string; product?: { thumbnail?: string } | null };

export function useProductPicture() {
    const { data } = useGetProductOverridesQuery();
    const bySlug = useMemo(() => {
        const map = new Map<string, string>(Object.entries(SAMPLE_PICTURES));
        for (const p of allProducts((data?.data || {}) as Overrides)) if (p.image) map.set(p.slug, p.image);
        return map;
    }, [data]);
    return (it: Line) => bySlug.get(it.slug || '') || it.thumbnail || it.product?.thumbnail || '';
}
