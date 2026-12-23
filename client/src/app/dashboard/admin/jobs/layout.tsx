import { CareerTabs } from "@/components/admin/jobs/careerUi";

/** Career: the same tabs above every hiring page. */
export default function CareerLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <CareerTabs />
            {children}
        </>
    );
}
