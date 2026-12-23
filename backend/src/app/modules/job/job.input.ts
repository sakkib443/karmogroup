import AppError from '../../utils/AppError';

/**
 * What HR may save on a job post, checked field by field so the form can say exactly what
 * is wrong. Anything else in the request (views, applicationCount, slug, _id…) is ignored:
 * the form posts the whole document back, and an old copy must not reset the counters.
 */

export const JOB_STATUSES = ['draft', 'published', 'closed'] as const;

const ENUMS: Record<string, { values: readonly string[]; label: string }> = {
    division: { values: ['foam', 'mattress', 'hometex', 'chemicals', 'corporate', 'other'], label: 'division' },
    employmentType: { values: ['full-time', 'part-time', 'contract', 'internship', 'temporary'], label: 'employment type' },
    workplaceType: { values: ['on-site', 'hybrid', 'remote'], label: 'workplace' },
    experienceLevel: { values: ['entry', 'mid', 'senior', 'lead', 'executive', 'any'], label: 'experience level' },
    salaryPeriod: { values: ['monthly', 'yearly', 'hourly'], label: 'salary period' },
    status: { values: JOB_STATUSES, label: 'status' },
};
const TEXT: Record<string, { max: number; label: string }> = {
    title: { max: 160, label: 'The job title' },
    department: { max: 120, label: 'The department' },
    location: { max: 160, label: 'The location' },
    summary: { max: 600, label: 'The short summary' },
    contactEmail: { max: 160, label: 'The contact email' },
    contactPhone: { max: 60, label: 'The contact phone' },
    metaTitle: { max: 200, label: 'The Google title' },
    metaDescription: { max: 400, label: 'The Google description' },
    salaryCurrency: { max: 10, label: 'The currency' },
    bannerImage: { max: 1000, label: 'The banner link' },
    jdFile: { max: 1000, label: 'The file link' },
    jdFileName: { max: 300, label: 'The file name' },
};
const HTML = ['description', 'responsibilities', 'requirements', 'education', 'benefits'];
const NUMBERS: Record<string, string> = {
    vacancies: 'Vacancies', experienceMin: 'Minimum experience', experienceMax: 'Maximum experience',
    salaryMin: 'Salary from', salaryMax: 'Salary to',
};
const FLAGS = ['salaryNegotiable', 'isUrgent', 'isFeatured', 'acceptingApplications'];

/**
 * The website prints these boxes as HTML and HR can write them, so only plain formatting is
 * kept: every tag is rebuilt from this list and every attribute is dropped, except a web,
 * mail or phone address on a link and the bullet type the editor puts on list items.
 */
const TAGS = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'a', 'span', 'div', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'sub', 'sup']);
export const safeHtml = (input: string) => input
    .replace(/<!--[\s\S]*?(-->|$)/g, '')
    .replace(/<(script|style|iframe|object|svg|math|template|noscript|textarea|title)\b[\s\S]*?(<\/\1\s*>|$)/gi, '')
    // Anything left that opens like a tag is either rebuilt below or shown as a plain "<".
    .replace(/<(\/?)([a-z][a-z0-9]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>|</gi, (all, close, name, attrs) => {
        if (!name) return '&lt;';
        const tag = String(name).toLowerCase();
        if (!TAGS.has(tag)) return '';
        if (close) return `</${tag}>`;
        if (tag === 'a') {
            const href = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
            const url = (href?.[1] ?? href?.[2] ?? '').trim();
            return /^(https?:\/\/|mailto:|tel:)/i.test(url) ? `<a href="${url.replace(/"/g, '&quot;').replace(/</g, '&lt;')}" target="_blank" rel="noopener noreferrer">` : '<a>';
        }
        if (tag === 'li') {
            const kind = /\bdata-list\s*=\s*["'](bullet|ordered)["']/i.exec(attrs);
            return kind ? `<li data-list="${kind[1].toLowerCase()}">` : '<li>';
        }
        return `<${tag}>`;
    });

/** An empty rich-text box saves as "<p><br></p>"; the public page would print its heading over nothing. */
const cleanHtml = (v: unknown) => {
    const html = safeHtml(String(v ?? ''));
    return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() ? html : '';
};

export function cleanJob(data: any): Record<string, any> {
    const out: Record<string, any> = {};
    const src = data || {};
    for (const [k, { max, label }] of Object.entries(TEXT)) {
        if (src[k] === undefined) continue;
        const v = String(src[k] ?? '').trim();
        if (v.length > max) throw new AppError(400, `${label} is too long (${max} characters at most).`);
        out[k] = v;
    }
    if ('title' in out && !out.title) throw new AppError(400, 'A job title is required.');
    if (out.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.contactEmail)) throw new AppError(400, 'The contact email does not look right.');
    for (const [k, { values, label }] of Object.entries(ENUMS)) {
        if (src[k] === undefined) continue;
        if (!values.includes(String(src[k]))) throw new AppError(400, `Pick a valid ${label}.`);
        out[k] = String(src[k]);
    }
    for (const k of HTML) if (src[k] !== undefined) out[k] = cleanHtml(src[k]);
    for (const [k, label] of Object.entries(NUMBERS)) {
        if (src[k] === undefined) continue;
        if (src[k] === null || src[k] === '') { out[k] = k === 'vacancies' ? 1 : null; continue; }
        const v = Number(src[k]);
        if (!Number.isFinite(v) || v < 0) throw new AppError(400, `${label} must be 0 or more.`);
        out[k] = v;
    }
    for (const k of FLAGS) if (src[k] !== undefined) out[k] = src[k] === true || src[k] === 'true';
    if (src.skills !== undefined) {
        const list = Array.isArray(src.skills) ? src.skills : String(src.skills || '').split(',');
        out.skills = [...new Set(list.map((s: unknown) => String(s ?? '').trim()).filter(Boolean))].slice(0, 40);
    }
    if (src.deadline !== undefined) {
        if (!src.deadline) out.deadline = null;
        else {
            const d = new Date(String(src.deadline));
            if (Number.isNaN(d.getTime())) throw new AppError(400, 'The deadline is not a valid date.');
            out.deadline = d;
        }
    }
    return out;
}

/** Rules that need the whole post (what is saved plus what is changing). */
export function checkRanges(job: any) {
    if (job.experienceMin != null && job.experienceMax != null && job.experienceMin > job.experienceMax) {
        throw new AppError(400, 'Minimum experience is more than the maximum.');
    }
    if (!job.salaryNegotiable && job.salaryMin != null && job.salaryMax != null && job.salaryMin > job.salaryMax) {
        throw new AppError(400, 'Salary from is more than salary to.');
    }
}

/* ─── Bangladesh days ───────────────────────────────────── */

export const DAY = 24 * 3600e3;
const DHAKA = 6 * 3600e3;
/** "2026-12-22" in Bangladesh. */
export const dhakaYmd = (t: number | Date) => new Date(new Date(t).getTime() + DHAKA).toISOString().slice(0, 10);
/** Midnight in Bangladesh at the start of that day. */
export const dhakaStart = (ymd: string) => new Date(`${ymd}T00:00:00+06:00`);

/** A post stays open through its whole deadline day in Bangladesh. */
export const deadlinePassed = (deadline: Date | string | null | undefined) =>
    !!deadline && dhakaYmd(new Date(deadline)) < dhakaYmd(Date.now());

/** Not a date in the past when a post goes live. */
export function checkPublish(job: any) {
    if (deadlinePassed(job.deadline)) throw new AppError(400, 'The deadline has already passed. Set a later date, or clear it, before publishing.');
}

export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
