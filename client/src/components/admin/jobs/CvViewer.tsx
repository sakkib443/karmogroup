"use client";

import React, { useEffect, useState } from 'react';
import { LuDownload, LuExternalLink, LuFileText } from 'react-icons/lu';
import { cx } from '@/components/admin/ui';
import { Empty, FOCUS, webUrl } from './careerUi';

/**
 * The CV inside the panel. A PDF is fetched and shown from memory as a PDF (so it opens even
 * when the file host would only offer it as a download); a picture is shown as it is; Word
 * files cannot be shown by a browser, so they get the download button.
 */
export default function CvViewer({ url: raw, fileName, person }: { url: string; fileName?: string; person: string }) {
    const url = webUrl(raw);
    const kind = /\.pdf($|\?)/i.test(url) || /\.pdf$/i.test(fileName || '') ? 'pdf' : /\.(jpe?g|png|webp)($|\?)/i.test(url) ? 'image' : 'other';
    const [blob, setBlob] = useState('');
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (kind !== 'pdf' || !url) return undefined;
        const stop = new AbortController();
        let made = '';
        fetch(url, { signal: stop.signal, credentials: 'omit' })
            .then((r) => { if (!r.ok) throw new Error(); return r.arrayBuffer(); })
            .then((b) => { made = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })); setBlob(made); })
            .catch(() => { if (!stop.signal.aborted) setFailed(true); });
        return () => { stop.abort(); if (made) URL.revokeObjectURL(made); };
    }, [url, kind]);

    if (!url) return <Empty title="No CV to open">The file link in this application is not a web address.</Empty>;
    const btn = cx('inline-flex h-8 items-center gap-1.5 rounded-md border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-800 hover:bg-gray-50', FOCUS);
    return (
        <div className="flex h-full min-h-[60vh] flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
                <p className="mr-auto min-w-0 truncate text-sm text-gray-600">{fileName || 'CV'}</p>
                <a href={blob || url} download={fileName || `${person} CV`} target="_blank" rel="noopener noreferrer" className={btn}><LuDownload size={13} /> Download</a>
                <a href={url} target="_blank" rel="noopener noreferrer" className={btn}><LuExternalLink size={13} /> Open in a new tab</a>
            </div>
            {kind === 'pdf' && !failed ? (blob
                ? <iframe src={blob} title={`CV of ${person}`} className="min-h-[60vh] w-full flex-1 rounded-md border border-gray-200 bg-gray-50" />
                : <div className="min-h-[60vh] flex-1 animate-pulse rounded-md bg-gray-100" aria-busy="true" aria-label="Loading the CV" />)
                // eslint-disable-next-line @next/next/no-img-element
                : kind === 'image' ? <img src={url} alt={`CV of ${person}`} className="w-full rounded-md border border-gray-200" />
                    : <div className="rounded-md border border-gray-200"><Empty icon={<LuFileText size={24} />} title={failed ? 'The CV could not be shown here' : 'This CV is a Word file'}>{failed ? 'Open it in a new tab, or download it.' : 'A browser cannot show Word files. Download it to read it.'}</Empty></div>}
        </div>
    );
}
