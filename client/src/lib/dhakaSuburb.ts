/**
 * Pathao's "Dhaka Suburbs": Gazipur and Narayanganj, and the outer thanas of Dhaka district.
 * They are charged as outside Dhaka. Kept in step with isDhakaSuburb in
 * backend/src/app/modules/shipping/shipping.service.ts, which decides the order's charge.
 */
const SUBURB_DISTRICTS = ['gazipur', 'narayanganj', 'গাজীপুর', 'নারায়ণগঞ্জ'];
const SUBURB_THANAS = ['savar', 'ashulia', 'keraniganj', 'dhamrai', 'nawabganj', 'dohar', 'tongi', 'fatullah', 'siddhirganj', 'rupganj', 'sonargaon', 'kaliakair', 'kaliganj', 'kapasia', 'sreepur', 'araihazar', 'bandar'];

/** The district box or the thana / address names a Dhaka suburb. */
export function isDhakaSuburb(city?: string, place?: string): boolean {
    const word = (text: string, w: string) => new RegExp(`(^|[^a-z\u0980-\u09ff])${w}($|[^a-z\u0980-\u09ff])`, 'i').test(text);
    const c = String(city || '').toLowerCase();
    const p = String(place || '').toLowerCase();
    if (SUBURB_DISTRICTS.some((d) => word(c, d) || word(p, d))) return true;
    return SUBURB_THANAS.some((t) => word(p, t) || word(c, t));
}
