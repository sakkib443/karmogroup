import { NextFunction, Request, Response } from 'express';
import { gzip } from 'zlib';

/** Smaller than this, packing saves nothing. */
const MIN_BYTES = 1400;

/**
 * Sends big JSON answers packed (about a fifth of the size). Done off the main thread, so other
 * requests do not wait for it. Files, pictures and streams are left as they are.
 */
export default function gzipJson(req: Request, res: Response, next: NextFunction): void {
    const takes = String(req.headers['accept-encoding'] || '');
    if (!/\bgzip\b/.test(takes) || /\bgzip\s*;\s*q=0(\.0*)?\s*(,|$)/.test(takes)) { next(); return; }
    const plain = res.json.bind(res);
    res.json = ((data: unknown) => {
        const text = JSON.stringify(data);
        if (text === undefined || text.length < MIN_BYTES || res.headersSent || res.getHeader('Content-Encoding')) return plain(data);
        gzip(text, { level: 5 }, (err, packed) => {
            if (res.headersSent || res.destroyed) return;
            if (err) { plain(data); return; }
            res.vary('Accept-Encoding');
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Content-Encoding', 'gzip');
            res.send(packed);
        });
        return res;
    }) as Response['json'];
    next();
}
