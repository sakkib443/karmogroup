/** Orders' places as customers typed them, matched to zones, divisions, districts and thanas. */
import { BD_DISTRICTS, districtTerms, findDistrict, getDivision, zoneTerms } from '@/lib/bdGeo';

export type Zone = { _id: string; name: string; regions: string[] };

/**
 * Until zones are set up in Shipping → Zones, the courier's usual three: Dhaka city,
 * the two districts around it, and the rest of the country.
 */
export const DEFAULT_ZONES: Zone[] = [
    { _id: 'inside-dhaka', name: 'Inside Dhaka', regions: ['Dhaka'] },
    { _id: 'dhaka-suburbs', name: 'Dhaka suburbs', regions: ['Gazipur', 'Narayanganj'] },
    { _id: 'outside-dhaka', name: 'Outside Dhaka', regions: BD_DISTRICTS.map((x) => x.name).filter((x) => !['Dhaka', 'Gazipur', 'Narayanganj'].includes(x)) },
];

const norm = (s: string) => String(s || '').toLowerCase().replace(/[^a-zঀ-৿]/g, '');

/** The district of an address as typed — the whole city / area, or any comma-separated part ("Badda, Dhaka"). */
const placeDistrict = (city: string, area: string) => {
    for (const text of [city, area, ...`${city},${area}`.split(',')]) {
        const hit = findDistrict(text.trim());
        if (hit) return hit;
    }
    return undefined;
};

type PlaceCount = { city: string; area: string; n: number; value: number; sold?: number; delivered?: number; cancelled?: number; pieces?: number; commission?: number; karmoGets?: number };
const zero = () => ({ n: 0, value: 0, sold: 0, delivered: 0, cancelled: 0, pieces: 0, commission: 0, karmoGets: 0 });
type Sum = ReturnType<typeof zero>;
const add = (t: Sum, p: PlaceCount) => {
    t.n += p.n; t.value += p.value; t.sold += p.sold || 0; t.delivered += p.delivered || 0; t.cancelled += p.cancelled || 0;
    t.pieces += p.pieces || 0; t.commission += p.commission || 0; t.karmoGets += p.karmoGets || 0;
};

/** Places as typed (city + area) → zones, divisions, districts and thanas. */
export function groupPlaces(list: PlaceCount[], zones: Zone[]) {
    const byDivision = new Map<string, Sum>();
    const byDistrict = new Map<string, Sum & { name: string; division: string }>();
    const byArea = new Map<string, Sum & { area: string; district: string; districtKey: string }>();
    const byZone = new Map<string, Sum>();
    const zoneSets = zones.map((z) => ({ z, terms: new Set(zoneTerms(z).map(norm)) }));
    let unmatched = { n: 0, value: 0 };
    for (const p of list) {
        const dist = placeDistrict(p.city, p.area);
        // The first zone that names the district, or the city / area as written.
        const hit = zoneSets.find(({ terms }) =>
            (dist && districtTerms(dist).some((x) => terms.has(norm(x)))) || terms.has(norm(p.city)) || terms.has(norm(p.area)));
        const zk = hit?.z._id || 'none';
        const zv = byZone.get(zk) || zero();
        add(zv, p); byZone.set(zk, zv);
        if (dist) {
            const dv = byDivision.get(dist.division) || zero();
            add(dv, p); byDivision.set(dist.division, dv);
            const ds = byDistrict.get(dist.key) || { name: dist.name, division: dist.division, ...zero() };
            add(ds, p); byDistrict.set(dist.key, ds);
        } else {
            unmatched = { n: unmatched.n + p.n, value: unmatched.value + p.value };
        }
        // An area is kept unless it only repeats the district's own name ("Dhaka", "ঢাকা");
        // areas the matcher also knows (Mirpur, Agrabad…) are real areas and stay.
        const areaName = (p.area || '').trim();
        const sameAsDistrict = dist && [dist.name, dist.bn].some((x) => x.toLowerCase() === areaName.toLowerCase());
        if (areaName && !sameAsDistrict) {
            const k = `${areaName.toLowerCase()}|${dist?.key || ''}`;
            const a = byArea.get(k) || { area: areaName, district: dist?.name || p.city || '', districtKey: dist?.key || '', ...zero() };
            add(a, p); byArea.set(k, a);
        }
    }
    return {
        zones: [...byZone.entries()].map(([k, v]) => ({ key: k, name: zones.find((z) => z._id === k)?.name || 'No zone', ...v })),
        divisions: [...byDivision.entries()].map(([k, v]) => ({ key: k, name: getDivision(k)?.name || k, ...v })),
        districts: [...byDistrict.entries()].map(([k, v]) => ({ key: k, ...v })),
        areas: [...byArea.values()],
        unmatched,
    };
}
