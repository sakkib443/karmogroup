import { redirect } from 'next/navigation';

/** Old address: Staff activity now lives in the Staff section → Activity log. */
export default function StaffActivityMoved() {
    redirect('/dashboard/admin/staff/activity');
}
