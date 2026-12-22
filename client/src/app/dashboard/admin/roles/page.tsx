import { redirect } from 'next/navigation';

/** Old address: Roles now lives in the Staff section (super admin only). */
export default function RolesMoved() {
    redirect('/dashboard/admin/staff/roles');
}
