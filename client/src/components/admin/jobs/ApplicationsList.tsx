"use client";

/**
 * Applications: a board by stage or a list, with the same filters for both and for the CSV.
 * Links in: ?job= (a post's applicants), ?status=, ?unread=true, ?view=list|board, ?open= (one
 * person, also what the notification bell uses). The open person lives in the address, so a
 * link to them can be shared inside the team.
 */
import React, { useCallback, useState, useSyncExternalStore } from 'react';
import { useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { LuColumns3, LuDownload, LuList, LuSlidersHorizontal, LuStar, LuUsers } from 'react-icons/lu';
import { useBulkUpdateApplicationsMutation, useGetApplicationBoardQuery, useGetApplicationsQuery, useGetJobOptionsQuery, useUpdateApplicationStatusMutation, type Stage } from '@/redux/api/jobApi';
import { API_URL } from '@/config/api';
import { store } from '@/redux/store';
import { Btn, Pager, SearchInput, SelectPill, cx } from '@/components/admin/ui';
import ApplicantPanel from './ApplicantPanel';
import ApplicationsBoard from './ApplicationsBoard';
import ApplicationsTable from './ApplicationsTable';
import { BOX, Bones, Confirm, Empty, FOCUS, Failed, Head, PANEL, SQ, STAGES, STAGE_OPTIONS, errorText, plural, stageOf, todayYmd, useDebounced, type Ask } from './careerUi';

type View = 'board' | 'list';
const START = { job: 'all', status: 'all', rating: '', experience: '', starred: false, unread: false, from: '', to: '', sort: 'newest' };
type Filters = typeof START;
const EXPERIENCE = [{ value: '', label: 'Any experience' }, { value: '0-1', label: 'Up to 1 year' }, { value: '1-3', label: '1 to 3 years' }, { value: '3-5', label: '3 to 5 years' }, { value: '5-10', label: '5 to 10 years' }, { value: '10-', label: '10 years or more' }];
const SIZE = 25;

/* Board or list: remembered on this computer. */
const KEY = 'karmo-career-view';
const EVENT = 'karmo-career-view';
const readView = (): View => { try { return localStorage.getItem(KEY) === 'list' ? 'list' : 'board'; } catch { return 'board'; } };
const watchView = (fn: () => void) => { window.addEventListener(EVENT, fn); return () => window.removeEventListener(EVENT, fn); };

/** The open person, in the address bar without loading the page again. */
const setOpenInUrl = (id: string | null) => {
    const q = new URLSearchParams(window.location.search);
    if (id) q.set('open', id); else q.delete('open');
    window.history.replaceState(null, '', `${window.location.pathname}${q.size ? `?${q}` : ''}`);
};

function toQuery(f: Filters, search: string, view: View): Record<string, string> {
    const [min, max] = f.experience.split('-');
    const q: Record<string, string> = {
        search, job: f.job, status: view === 'list' ? f.status : 'all', rating: f.rating, minExperience: min || '', maxExperience: max || '',
        starred: f.starred ? 'true' : '', unread: f.unread ? 'true' : '', from: f.from, to: f.to, sort: f.sort,
    };
    return Object.fromEntries(Object.entries(q).filter(([, v]) => v && v !== 'all'));
}

function Applications({ first, forced, openId }: { first: Partial<Filters>; forced: View | null; openId: string | null }) {
    const kept = useSyncExternalStore(watchView, readView, () => 'board' as View);
    const [override, setOverride] = useState<View | null>(forced);
    const view = override || kept;
    const pickView = (v: View) => {
        setOverride(v); setSelected([]);
        try { localStorage.setItem(KEY, v); } catch { /* private window */ }
        window.dispatchEvent(new Event(EVENT));
    };

    const [f, setF] = useState<Filters>({ ...START, ...first });
    const [text, setText] = useState('');
    const [page, setPage] = useState(1);
    const [perColumn, setPerColumn] = useState(30);
    const [selected, setSelected] = useState<string[]>([]);
    const [more, setMore] = useState(false);
    const [ask, setAsk] = useState<Ask | null>(null);
    const [order, setOrder] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const search = useDebounced(text.trim());
    const set = (patch: Partial<Filters>) => { setF((x) => ({ ...x, ...patch })); setPage(1); setSelected([]); };

    const query = toQuery(f, search, view);
    const board = useGetApplicationBoardQuery({ ...query, perColumn }, { skip: view !== 'board', refetchOnMountOrArgChange: 30 });
    const list = useGetApplicationsQuery({ ...query, page, limit: SIZE }, { skip: view !== 'list', refetchOnMountOrArgChange: 30 });
    const { data: jobs } = useGetJobOptionsQuery();
    const [move] = useUpdateApplicationStatusMutation();
    const [bulk] = useBulkUpdateApplicationsMutation();

    const columns = board.data?.data.columns || [];
    const rows = list.data?.data || [];
    const now = view === 'board' ? board : list;
    const total = view === 'board' ? columns.reduce((s, c) => s + c.total, 0) : list.data?.meta.total || 0;
    const visible = view === 'board' ? columns.flatMap((c) => c.items.map((a) => a._id)) : rows.map((a) => a._id);
    const onList = [f.rating, f.experience, f.from, f.to, f.starred, f.unread].filter(Boolean).length;
    const filtered = !!search || f.job !== 'all' || (view === 'list' && f.status !== 'all') || onList > 0;

    const open = (id: string) => { setOrder(visible); setOpenInUrl(id); };
    const close = useCallback(() => setOpenInUrl(null), []);
    const moveOne = async (id: string, status: Stage, name: string) => {
        try { await move({ id, status }).unwrap(); toast.success(`${name}: ${stageOf(status).label}.`); } catch (e) { toast.error(errorText(e, `Could not move ${name}.`)); }
    };
    const askBulk = (status: Stage) => setAsk({
        title: `Move ${plural(selected.length, 'person', 'people')} to ${stageOf(status).label}?`, yes: `Move to ${stageOf(status).label}`,
        text: <p>Each of them sees the new stage when they track their application. No message is sent.</p>,
        run: async () => {
            try { const r = await bulk({ ids: selected, status }).unwrap(); toast.success(`${plural(r.data.modified, 'person', 'people')} moved.`); setSelected([]); } catch (e) { toast.error(errorText(e, 'Could not move them.')); }
        },
    });
    const download = async () => {
        setSaving(true);
        try {
            const token = store.getState().auth.token || localStorage.getItem('token');
            const res = await fetch(`${API_URL}/applications/export?${new URLSearchParams(query)}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
            if (!res.ok) throw new Error();
            const url = URL.createObjectURL(await res.blob());
            const a = document.createElement('a');
            a.href = url; a.download = `karmo-applications-${todayYmd()}.csv`;
            document.body.appendChild(a); a.click(); a.remove();
            URL.revokeObjectURL(url);
        } catch { toast.error('Could not make the CSV. Try again.'); } finally { setSaving(false); }
    };
    const reset = () => { setText(''); set(START); };
    const chip = (on: boolean) => cx('inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition', FOCUS, on ? 'border-[rgba(var(--color-primary-rgb),0.35)] bg-[rgba(var(--color-primary-rgb),0.05)] text-gray-900' : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50');

    return (
        <div>
            <Head title="Applications" subtitle={now.data ? `${plural(total, 'person', 'people')}${filtered ? ' match' : ''}` : 'Everyone who applied on the website.'}
                actions={<>
                    <div role="group" aria-label="View" className="inline-flex rounded-md bg-gray-100 p-1">
                        {([['board', 'Board', LuColumns3], ['list', 'List', LuList]] as const).map(([v, label, Icon]) => (
                            <button key={v} type="button" aria-pressed={view === v} onClick={() => pickView(v)} className={cx('inline-flex h-7 items-center gap-1.5 rounded px-3 text-sm font-medium transition', FOCUS, view === v ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900')}><Icon size={14} />{label}</button>
                        ))}
                    </div>
                    <Btn className={SQ} icon={<LuDownload size={14} />} onClick={download} disabled={saving || !total}>{saving ? 'Preparing…' : 'CSV'}</Btn>
                </>} />

            <div className="mb-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                    <SearchInput value={text} onChange={(v) => { setText(v); setPage(1); setSelected([]); }} placeholder="Name, phone, email, skill, ID" className="sm:!w-64" inputClassName={SQ} />
                    <SelectPill ariaLabel="Job" className="min-w-0 flex-1 sm:max-w-64" selectClassName={cx(SQ, 'truncate')} value={f.job} onChange={(job) => set({ job })}
                        options={[{ value: 'all', label: 'All jobs' }, ...(jobs?.data || []).filter((j) => j.applicants || j._id === f.job).map((j) => ({ value: j._id, label: `${j.title} (${j.applicants})${j.deleted ? ', deleted' : ''}` }))]} />
                    {view === 'list' && <SelectPill ariaLabel="Stage" selectClassName={SQ} value={f.status} onChange={(status) => set({ status, unread: false })} options={[{ value: 'all', label: 'All stages' }, ...STAGE_OPTIONS]} />}
                    <button type="button" aria-expanded={more} onClick={() => setMore((m) => !m)} className={chip(more || onList > 0)}><LuSlidersHorizontal size={14} /> Filters{onList > 0 && ` (${onList})`}</button>
                    {filtered && <button type="button" onClick={reset} className={cx('rounded px-1 text-sm text-gray-500 underline hover:text-gray-800', FOCUS)}>Clear</button>}
                </div>
                {more && (
                    <div className="flex flex-wrap items-end gap-2 rounded-md border border-gray-200 bg-gray-50/60 p-3">
                        <button type="button" aria-pressed={f.starred} onClick={() => set({ starred: !f.starred })} className={chip(f.starred)}><LuStar size={14} /> Starred</button>
                        <button type="button" aria-pressed={f.unread} onClick={() => set({ unread: !f.unread, status: 'all' })} className={chip(f.unread)}>Unread</button>
                        <select aria-label="Rating" value={f.rating} onChange={(e) => set({ rating: e.target.value })} className={BOX}><option value="">Any rating</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n === 5 ? '5 stars' : `${n} star${n > 1 ? 's' : ''} or more`}</option>)}</select>
                        <select aria-label="Experience" value={f.experience} onChange={(e) => set({ experience: e.target.value })} className={BOX}>{EXPERIENCE.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</select>
                        <select aria-label="Order" value={f.sort} onChange={(e) => set({ sort: e.target.value })} className={BOX}>
                            <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="rating">Best rated</option><option value="experience">Most experienced</option><option value="salary">Lowest expected salary</option><option value="name">By name</option>
                        </select>
                        <label className="text-xs text-gray-500"><span className="mb-1 block">Applied from</span><input type="date" value={f.from} max={f.to || undefined} onChange={(e) => set({ from: e.target.value })} className={BOX} /></label>
                        <label className="text-xs text-gray-500"><span className="mb-1 block">to</span><input type="date" value={f.to} min={f.from || undefined} onChange={(e) => set({ to: e.target.value })} className={BOX} /></label>
                    </div>
                )}
            </div>

            {selected.length > 0 && view === 'list' && (
                <div className="sticky top-16 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 shadow-sm">
                    <span className="mr-1 text-sm font-medium text-gray-800">{selected.length} selected</span>
                    <select aria-label="Move the selected people" value="" onChange={(e) => askBulk(e.target.value as Stage)} className={cx(BOX, '!h-8 cursor-pointer')}><option value="" disabled>Move to…</option>{STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
                    <Btn className={cx(SQ, '!h-8')} variant="ghost" onClick={() => setSelected([])}>Clear</Btn>
                </div>
            )}

            {now.isError && !now.data ? <Failed onRetry={now.refetch} what="the applications" /> : !now.data ? (view === 'board'
                ? <div className="flex gap-3 overflow-hidden" aria-busy="true" aria-label="Loading">{STAGES.map((s) => <div key={s.value} className="h-80 w-56 shrink-0 animate-pulse rounded-md bg-gray-100 xl:w-auto xl:flex-1" />)}</div>
                : <Bones rows={8} h="h-14" />)
                : !total ? <div className={PANEL}><Empty icon={<LuUsers size={24} />} title={filtered ? 'Nobody matches' : 'No applications yet'} action={filtered ? <Btn className={SQ} onClick={reset}>Clear the filters</Btn> : undefined}>{filtered ? 'Take a filter off or try another word.' : 'They appear here as soon as someone applies on the website.'}</Empty></div>
                    : view === 'board' ? <ApplicationsBoard columns={columns} showJob={f.job === 'all'} busy={board.isFetching} onOpen={open} onMove={moveOne} onMore={perColumn < 200 ? () => setPerColumn((n) => Math.min(200, n + 50)) : undefined} />
                        : <>
                            <ApplicationsTable rows={rows} selected={selected} onSelect={setSelected} busy={list.isFetching} onOpen={open} onMove={moveOne} />
                            {list.data && list.data.meta.totalPages > 1 && <Pager page={page} totalPages={list.data.meta.totalPages} total={total} pageSize={SIZE} count={rows.length} onPage={(p) => { setPage(p); setSelected([]); }} noun="people" />}
                        </>}

            {openId && <ApplicantPanel id={openId} ids={order.includes(openId) ? order : visible} onOpen={setOpenInUrl} onClose={close} />}
            <Confirm ask={ask} onClose={() => setAsk(null)} />
        </div>
    );
}

export default function ApplicationsList() {
    const params = useSearchParams();
    const get = (k: string) => params.get(k) || '';
    const status = STAGES.some((s) => s.value === get('status')) ? get('status') : 'all';
    const unread = get('unread') === 'true';
    const view = get('view') === 'list' || get('view') === 'board' ? get('view') as View : status !== 'all' ? 'list' : null;
    // A new link starts the page fresh; opening a person (?open=) does not.
    return <Applications key={[get('job'), status, unread, view].join('|')} first={{ job: get('job') || 'all', status, unread }} forced={view} openId={params.get('open')} />;
}
