import { Suspense } from "react";
import JobsList from "@/components/admin/jobs/JobsList";

/** `/dashboard/admin/jobs`: every posting, live or not. Suspense: the list reads `?sort=`. */
export default function AdminJobsPage() {
    return (
        <Suspense fallback={null}>
            <JobsList />
        </Suspense>
    );
}
