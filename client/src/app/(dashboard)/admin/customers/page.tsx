import { redirect } from 'next/navigation';

// Old leftover admin (demo data, and a home that asked GET /api/dashboard/summary, which the
// API never had). The real panel is /dashboard/admin.
export default function OldAdminPage() {
    redirect('/dashboard/admin');
}
