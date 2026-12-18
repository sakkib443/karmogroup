import type { Metadata } from 'next';
import { pageMetadata } from '@/config/site';
import CategoryPage from '@/components/category/CategoryPage';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    const pretty = slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    return pageMetadata({
        title: `${pretty} Price in BD`,
        description: `Shop Karmo ${pretty} in Bangladesh. Compare products and prices, and order online from Karmo Group.`,
        path: `/category/${slug}`,
    });
}

export default async function CategoryRoutePage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    return <CategoryPage slug={slug} />;
}
