/** Each admin count card's colour: the two shades of its icon, its light ground and its edge. Keyed by the `tone` the pages pass. */
export const TONES: Record<string, [from: string, to: string, ground: string, edge: string]> = {
    'bg-[#d44348]': ['#e8575c', '#c22f3d', '#fffafa', '#f8e8e8'],
    'bg-amber-500': ['#fbb034', '#ea7c0c', '#fffcf6', '#f7ecd9'],
    'bg-violet-500': ['#9b7bff', '#6d3fe0', '#fbfaff', '#ece8f8'],
    'bg-emerald-500': ['#2fce94', '#059467', '#f7fdfa', '#def0e7'],
    'bg-sky-500': ['#45bdf7', '#0a7fd0', '#f8fcff', '#dfecf6'],
    'bg-gray-500': ['#94a3b8', '#56657a', '#fafbfc', '#e7eaef'],
};
/** The page's own red is every red. */
TONES['bg-red-500'] = TONES['bg-[#d44348]'];
TONES['bg-rose-500'] = TONES['bg-[#d44348]'];

export const toneOf = (tone: string) => TONES[tone] || TONES['bg-gray-500'];

/** One colour for each place a parcel can be, the same on every courier page. */
export const PARCEL_COLOR: Record<string, string> = {
    all: '#374151', new: '#64748b', ready: '#ea7c0c', sent: '#6d3fe0', in_transit: '#0a7fd0', on_hold: '#c2410c',
    delivered: '#059467', returned: '#d43c48', cancelled: '#6b7280',
};
