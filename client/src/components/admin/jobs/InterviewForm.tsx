"use client";

import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { useScheduleInterviewMutation, type Interview, type InterviewInput, type Stage } from '@/redux/api/jobApi';
import { Btn, Modal, cx } from '@/components/admin/ui';
import { AREA, BOX, FOCUS, MODES, SQ, errorText, fmtTime, fmtWeekday, stageOf, timeOf, todayYmd, ymdOf } from './careerUi';

/** Book an interview, or change one (`interview`). Booking also moves the person to the Interview stage. */
export default function InterviewForm({ person, interview, onClose }: {
    person: { _id: string; fullName: string; status: Stage }; interview?: Interview; onClose: () => void;
}) {
    const [f, setF] = useState<InterviewInput>(() => (interview
        ? { date: ymdOf(interview.at), time: timeOf(interview.at), mode: interview.mode, place: interview.place || '', interviewer: interview.interviewer || '', note: interview.note || '' }
        : { date: ymdOf(Date.now() + 864e5), time: '11:00', mode: 'in_person', place: '', interviewer: '', note: '' }));
    const [save, { isLoading }] = useScheduleInterviewMutation();
    const [error, setError] = useState('');
    const set = (patch: Partial<InterviewInput>) => { setF((x) => ({ ...x, ...patch })); setError(''); };
    const missing = !f.date || !f.time || (f.mode === 'in_person' && !f.place.trim());

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        // The panel behind this box must not see the submit.
        e.stopPropagation();
        if (missing || isLoading) return;
        try {
            await save({ id: person._id, interviewId: interview?._id, data: f }).unwrap();
            const at = `${f.date}T${f.time}:00+06:00`;
            toast.success(`Interview ${interview ? 'changed' : 'booked'}: ${fmtWeekday(at)}, ${fmtTime(at)}.`);
            onClose();
        } catch (x) { setError(errorText(x, 'Could not save the interview.')); }
    };

    const L = 'mb-1 block text-xs font-medium text-gray-600';
    const place = f.mode === 'in_person' ? { label: 'Where *', hint: 'Head office, 3rd floor' } : f.mode === 'online' ? { label: 'Meeting link', hint: 'https://meet.google.com/…' } : { label: 'Number to call', hint: 'Empty: the number in the application' };
    return (
        <Modal open onClose={onClose} width="max-w-md !rounded-md" title={interview ? 'Change the interview' : 'Schedule an interview'} subtitle={person.fullName}
            footer={<>
                <Btn className={SQ} onClick={onClose} disabled={isLoading}>Cancel</Btn>
                <Btn className={SQ} variant="primary" type="submit" form="interview-form" disabled={missing || isLoading}>{isLoading ? 'Saving…' : interview ? 'Save' : 'Schedule'}</Btn>
            </>}>
            <form id="interview-form" onSubmit={submit} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                    <label><span className={L}>Date *</span><input type="date" required autoFocus min={interview ? undefined : todayYmd()} value={f.date} onChange={(e) => set({ date: e.target.value })} className={cx(BOX, 'w-full')} /></label>
                    <label><span className={L}>Time * (Bangladesh)</span><input type="time" required value={f.time} onChange={(e) => set({ time: e.target.value })} className={cx(BOX, 'w-full')} /></label>
                </div>
                <fieldset>
                    <legend className={L}>How</legend>
                    <div className="grid grid-cols-3 gap-2">
                        {MODES.map((m) => (
                            <button key={m.value} type="button" aria-pressed={f.mode === m.value} onClick={() => set({ mode: m.value })}
                                className={cx('h-9 rounded-md border text-sm font-medium transition', FOCUS, f.mode === m.value ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50')}>{m.label}</button>
                        ))}
                    </div>
                </fieldset>
                <label className="block"><span className={L}>{place.label}</span><input value={f.place} maxLength={500} placeholder={place.hint} onChange={(e) => set({ place: e.target.value })} className={cx(BOX, 'w-full')} /></label>
                <label className="block"><span className={L}>Interviewer</span><input value={f.interviewer} maxLength={160} placeholder="Who takes the interview" onChange={(e) => set({ interviewer: e.target.value })} className={cx(BOX, 'w-full')} /></label>
                <label className="block"><span className={L}>Note for staff</span><textarea rows={2} value={f.note} maxLength={1000} onChange={(e) => set({ note: e.target.value })} className={AREA} /></label>
                {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
                <p className="text-xs text-gray-500">
                    {!interview && person.status !== 'interview' && `Moves ${person.fullName} from ${stageOf(person.status).label} to Interview. `}No message is sent: call or write to them yourself.
                </p>
            </form>
        </Modal>
    );
}
