import { redirect } from 'next/navigation';

/** Old address. There is no Roles page: a person's role is chosen on the Staff list. */
export default function RolesMoved() {
    redirect('/dashboard/admin/staff');
}
