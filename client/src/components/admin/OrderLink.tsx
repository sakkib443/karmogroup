'use client';

/** An order number: a link for those who may open orders, plain text for the rest (accounts). */
import React from 'react';
import Link from 'next/link';
import { canOpen } from './access';
import { useViewRole } from './viewRole';

export default function OrderLink({ id, className, children }: { id: string; className?: string; children: React.ReactNode }) {
    const { role } = useViewRole();
    const href = `/dashboard/admin/orders/${id}`;
    return canOpen(role, href) ? <Link href={href} className={className}>{children}</Link> : <span className="font-semibold text-gray-800">{children}</span>;
}
