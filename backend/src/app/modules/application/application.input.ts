import AppError from '../../utils/AppError';
import { dhakaYmd } from '../job/job.input';

/** Who on the staff did something, as kept in history. */
export type By = { id: string | null; name: string };

/** The hiring stages, in order. */
export const STAGES = ['new', 'shortlisted', 'interview', 'offered', 'hired', 'rejected'] as const;
export const STAGE_LABEL: Record<string, string> = { new: 'New', shortlisted: 'Shortlisted', interview: 'Interview', offered: 'Offered', hired: 'Hired', rejected: 'Rejected' };

export const OUTCOME_LABEL: Record<string, string> = { passed: 'Passed', not_passed: 'Not passed', no_show: 'Did not come', '': 'result cleared' };
const MODE_LABEL: Record<string, string> = { in_person: 'in person', phone: 'by phone', online: 'online' };

/** An interview's day in Bangladesh, "2026-12-24". */
export const interviewDate = (d: Date | string) => dhakaYmd(new Date(d));

/** The schedule form: a Bangladesh date and time, how, where, with whom. */
export function readInterview(data: any) {
    const date = String(data?.date || '').trim();
    const time = String(data?.time || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new AppError(400, 'Pick the interview date.');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new AppError(400, 'Pick the interview time.');
    const at = new Date(`${date}T${time}:00+06:00`);
    // 31 Feb rolls over to March in Date: compare back.
    if (Number.isNaN(at.getTime()) || dhakaYmd(at) !== date) throw new AppError(400, 'That is not a valid date.');
    if (!MODE_LABEL[data?.mode]) throw new AppError(400, 'Pick how the interview happens: in person, by phone or online.');
    const text = (v: unknown, max: number, label: string) => {
        const s = String(v ?? '').trim();
        if (s.length > max) throw new AppError(400, `${label} is too long (${max} characters at most).`);
        return s;
    };
    const place = text(data.place, 500, 'The place or link');
    if (data.mode === 'in_person' && !place) throw new AppError(400, 'Write where the interview is.');
    return { at, mode: data.mode as string, place, interviewer: text(data.interviewer, 160, 'The interviewer'), note: text(data.note, 1000, 'The note') };
}

/** "24 Dec 2026, 3:00 pm, in person" for the activity log. */
export const interviewLine = (iv: any) =>
    `${new Date(iv.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' })}, ${MODE_LABEL[iv.mode] || iv.mode}`;
