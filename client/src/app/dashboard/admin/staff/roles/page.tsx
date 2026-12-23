import { redirect } from 'next/navigation';

/** The Roles page was removed (owner, 22 Dec 2026): a person's role is chosen on the Staff list. */
export default function RolesRemoved() {
    redirect('/dashboard/admin/staff');
}
