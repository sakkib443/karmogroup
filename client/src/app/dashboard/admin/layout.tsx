"use client";

import AdminLayout from '@/components/admin/AdminLayout';
import AuthGuard from '@/components/shared/AuthGuard';
import BlockedPageNotice from '@/components/admin/BlockedPageNotice';

export default function AdminRootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    // Staff only — every staff role signs in here. What each role may open is decided in
    // components/admin/access.ts (AdminLayout redirects away from anything else), and the
    // server checks the same rules on every request.
    return (
        <AuthGuard requiredRole={['admin', 'manager', 'online_sales', 'agency', 'factory', 'accounts', 'hr']}>
            {/* Says "You don't have access to …" when AdminLayout sends a role away from a page. */}
            <BlockedPageNotice />
            <AdminLayout>{children}</AdminLayout>
        </AuthGuard>
    );
}
