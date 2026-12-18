import { Suspense } from 'react';
import type { Metadata } from 'next';
import { pageMetadata } from '@/config/site';
import JsonLd from '@/components/seo/JsonLd';
import { breadcrumbSchema } from '@/lib/schema';
import ProductsPage from '@/components/products/ProductsPage';

export const metadata: Metadata = pageMetadata({
    title: "All Products: Foam, Mattress & Comforter",
    description: "Browse all Karmo products in Bangladesh: foam, mattresses, comforters, pillows and adhesives, with prices and delivery across the country.",
    path: "/products",
});

export default function ProductsRoutePage() {
    return (
        <>
        <JsonLd data={breadcrumbSchema([['All products', '/products']])} />
        <Suspense fallback={
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                {/* The list draws its own heading once it loads; this one is for the page as it is first sent. */}
                <h1 className="sr-only">All Karmo products</h1>
                <div className="animate-spin w-8 h-8 border-2 border-[var(--color-primary)] border-t-transparent rounded-full" />
            </div>
        }>
            <ProductsPage />
        </Suspense>
        </>
    );
}
