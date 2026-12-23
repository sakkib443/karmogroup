import { Suspense } from "react";
import ApplicationsList from "@/components/admin/jobs/ApplicationsList";

/**
 * `/dashboard/admin/jobs/applications`: everyone who applied, as a board or a list.
 * Suspense: it reads `?job=`, `?status=` and `?open=` with `useSearchParams`.
 */
export default function AdminApplicationsPage() {
    return (
        <Suspense fallback={null}>
            <ApplicationsList />
        </Suspense>
    );
}
