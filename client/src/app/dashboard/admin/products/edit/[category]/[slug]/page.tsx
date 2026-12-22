"use client";

import { useParams } from 'next/navigation';
import ProductEditor from '@/components/admin/products/editor/ProductEditor';

/** Admin → Products → edit one product's details page (left: the form, right: live preview). */
export default function ProductEditPage() {
    const params = useParams();
    const category = String(params?.category || '');
    const slug = String(params?.slug || '');
    return <ProductEditor key={`${category}/${slug}`} category={category} slug={slug} />;
}
