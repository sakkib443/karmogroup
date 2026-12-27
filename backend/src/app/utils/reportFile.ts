import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { FONT_BOLD, FONT_REGULAR, LOGO } from '../assets/brand';

/**
 * The one look of every downloaded report: Excel (reportXlsx) and PDF (reportPdf) from the same
 * description, so the two always hold the same figures. The figures come ready made; nothing is
 * worked out here.
 */

export type CellType = 'text' | 'num' | 'money' | 'date' | 'pct';
export type Cell = string | number | null;
export type ReportColumn = {
    label: string;
    type?: CellType;
    /** Left out of the PDF (a page is narrow; Excel has every column). */
    excelOnly?: boolean;
};
export type ReportSection = { title: string; note?: string; columns: ReportColumn[]; rows: Cell[][]; total?: Cell[] };
export type ReportSpec = {
    title: string;
    /** The dates in words, e.g. "1 – 26 Dec 2026". */
    period: string;
    /** Plain-language filters, e.g. ["Vendor: Othoba"]. */
    filters?: string[];
    cards?: { label: string; value: Cell; type?: CellType }[];
    sections: ReportSection[];
    /** Small print at the end. */
    notes?: string[];
};

export const BRAND_RED = '#D44348';
export const COMPANY = {
    name: 'Karmo Group',
    address: '95, Motijheel C/A (4th Floor), Ibrahim Chamber, Dhaka-1000',
    phone: '01713-483284',
};
/** A PDF is for reading and printing; a longer list belongs in Excel. */
const PDF_ROWS = 2000;

const right = (t?: CellType) => t === 'num' || t === 'money' || t === 'pct';
// eslint-disable-next-line no-control-regex
const clean = (v: unknown) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const dayText = (s: string) => new Date(`${s}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' });
/** 15,19,890 — with paisa only when there are any. */
const paisa = (n: number) => Math.round(Math.abs(n) * 100) % 100 !== 0;
const grouped = (n: number) => n.toLocaleString('en-IN', paisa(n) ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 });

/** A cell as people read it. Lists show bare numbers (the heading says BDT); cards carry the ৳. */
function shown(v: Cell, type: CellType = 'text', sign = false): string {
    if (v === null || v === undefined || v === '') return '';
    if (typeof v === 'number') {
        if (type === 'pct') return `${v}%`;
        return type === 'money' && sign ? `${v < 0 ? '−' : ''}৳${grouped(Math.abs(v))}` : `${v < 0 ? '−' : ''}${grouped(Math.abs(v))}`;
    }
    return type === 'date' && DAY.test(v) ? dayText(v) : clean(v);
}

const headOf = (c: ReportColumn) => (c.type === 'money' ? `${c.label} (BDT)` : c.label);
export const madeAt = () => new Date().toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });

/* ─── Excel ─────────────────────────────────────────────────────────────── */

// Lakh and crore commas, like the admin pages.
const TAKA = '[>=10000000]##\\,##\\,##\\,##0;[>=100000]##\\,##\\,##0;#,##0';
const FMT: Partial<Record<CellType, string>> = { num: TAKA, money: TAKA, date: 'dd mmm yyyy', pct: '0.##"%"' };
const formatOf = (type: CellType | undefined, v: unknown) => {
    const f = FMT[type || 'text'];
    return f && type !== 'pct' && typeof v === 'number' && paisa(v) ? f.replace(/##0/g, '##0.00') : f;
};
const solid = (argb: string): ExcelJS.Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const line = (argb: string) => ({ style: 'thin' as const, color: { argb } });

function sheetName(wb: ExcelJS.Workbook, title: string) {
    const base = title.replace(/[\\/?*[\]:]/g, ' ').replace(/^'+|'+$/g, '').slice(0, 28).trim() || 'Report';
    let name = base;
    for (let i = 2; wb.worksheets.some((w) => w.name.toLowerCase() === name.toLowerCase()); i++) name = `${base} ${i}`;
    return name;
}

export async function reportXlsx(spec: ReportSpec, by: string): Promise<Buffer> {
    const wb = new ExcelJS.Workbook();
    wb.creator = COMPANY.name;
    wb.created = new Date();
    const logo = wb.addImage({ buffer: LOGO.png as any, extension: 'png' });
    const made = `Made ${madeAt()} (Dhaka)${by ? ` by ${by}` : ''}`;

    /** Logo, what the file is, its dates and filters: the first five rows of every sheet. */
    const top = (ws: ExcelJS.Worksheet, title: string) => {
        ws.getRow(1).height = 40;
        ws.addImage(logo, { tl: { col: 0.05, row: 0.1 } as any, ext: { width: Math.round((44 * LOGO.width) / LOGO.height), height: 44 } });
        const put = (r: number, text: string, font: Partial<ExcelJS.Font>) => { const c = ws.getCell(r, 1); c.value = clean(text); c.font = font; };
        put(2, title, { bold: true, size: 14, color: { argb: 'FF111827' } });
        put(3, spec.period, { bold: true, size: 11, color: { argb: 'FFD44348' } });
        put(4, `Filters: ${spec.filters?.length ? spec.filters.join('  ·  ') : 'none'}`, { size: 10, color: { argb: 'FF4B5563' } });
        put(5, made, { size: 9, color: { argb: 'FF9CA3AF' } });
    };
    const head = (row: ExcelJS.Row, types: (CellType | undefined)[]) => {
        row.height = 24;
        types.forEach((t, i) => {
            const c = row.getCell(i + 1);
            c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            c.fill = solid('FFD44348');
            c.alignment = { vertical: 'middle', horizontal: right(t) ? 'right' : 'left', wrapText: true };
        });
    };
    const page = (ws: ExcelJS.Worksheet, wide: boolean, titles?: string) => {
        ws.pageSetup = { paperSize: 9, orientation: wide ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: titles, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.2, footer: 0.3 } };
        ws.headerFooter.oddFooter = `&L${COMPANY.name} · ${clean(spec.title).replace(/&/g, '&&')}&RPage &P of &N`;
    };

    if (spec.cards?.length) {
        const ws = wb.addWorksheet('Summary', { views: [{ showGridLines: false }] });
        ws.columns = [{ width: 38 }, { width: 22 }];
        top(ws, spec.title);
        const h = ws.getRow(7);
        h.values = ['', ''];
        h.getCell(1).value = 'Figure';
        h.getCell(2).value = 'Value';
        head(h, ['text', 'num']);
        spec.cards.forEach((c, i) => {
            const r = ws.getRow(8 + i);
            r.getCell(1).value = clean(c.type === 'money' ? `${c.label} (BDT)` : c.label);
            r.getCell(2).value = typeof c.value === 'string' ? clean(c.value) : c.value;
            r.getCell(2).alignment = { horizontal: 'right' };
            r.getCell(2).font = { bold: true };
            const f = formatOf(c.type, c.value);
            if (f) r.getCell(2).numFmt = f;
            r.eachCell((x) => { x.border = { bottom: line('FFE5E7EB') }; });
        });
        (spec.notes || []).forEach((n, i) => { const c = ws.getCell(9 + spec.cards!.length + i, 1); c.value = clean(n); c.font = { italic: true, size: 9, color: { argb: 'FF6B7280' } }; });
        page(ws, false);
    }

    const HEAD = 7;
    for (const s of spec.sections) {
        const ws = wb.addWorksheet(sheetName(wb, s.title), { views: [{ state: 'frozen', ySplit: HEAD, showGridLines: false }] });
        top(ws, spec.title.startsWith(s.title) ? spec.title : `${spec.title} — ${s.title}`);
        if (s.note) { const c = ws.getCell(6, 1); c.value = clean(s.note); c.font = { italic: true, size: 9, color: { argb: 'FF6B7280' } }; }
        const cols = s.columns;
        const h = ws.getRow(HEAD);
        cols.forEach((c, i) => { h.getCell(i + 1).value = clean(headOf(c)); });
        head(h, cols.map((c) => c.type));

        const width = cols.map((c) => Math.min(20, headOf(c).length + 3));
        s.rows.forEach((row, n) => {
            const r = ws.getRow(HEAD + 1 + n);
            cols.forEach((c, i) => {
                const v = row[i] ?? null;
                const cell = r.getCell(i + 1);
                cell.value = c.type === 'date' && typeof v === 'string' && DAY.test(v) ? new Date(`${v}T00:00:00Z`) : typeof v === 'string' ? clean(v) : v;
                const f = formatOf(c.type, v);
                if (f) cell.numFmt = f;
                cell.alignment = { vertical: 'top', horizontal: right(c.type) ? 'right' : 'left', wrapText: !right(c.type) && c.type !== 'date' };
                cell.border = { bottom: line('FFEEF0F3') };
                if (n % 2) cell.fill = solid('FFFAFAFB');
                const longest = Math.max(...shown(v, c.type).split('\n').map((x) => x.length));
                width[i] = Math.max(width[i], Math.min(46, longest + 3));
            });
        });
        const last = HEAD + s.rows.length;
        if (s.total && s.rows.length) {
            const r = ws.getRow(last + 1);
            cols.forEach((c, i) => {
                const v = s.total![i] ?? null;
                const cell = r.getCell(i + 1);
                // A total that is the plain sum of its column follows Excel's own filter.
                // (0 is written as it is: the library saves no result for a formula that gives 0.)
                const sum = typeof v === 'number' && v !== 0 && c.type !== 'pct' && Math.abs(s.rows.reduce((a, x) => a + (Number(x[i]) || 0), 0) - v) < 0.5;
                const L = ws.getColumn(i + 1).letter;
                cell.value = sum ? { formula: `SUBTOTAL(109,${L}${HEAD + 1}:${L}${last})`, result: v as number } : typeof v === 'string' ? clean(v) : v;
                const f = formatOf(c.type, v);
                if (f && typeof v === 'number') cell.numFmt = f;
                cell.font = { bold: true };
                cell.fill = solid('FFF3F4F6');
                cell.alignment = { horizontal: right(c.type) ? 'right' : 'left' };
                cell.border = { top: line('FF9CA3AF') };
                width[i] = Math.max(width[i], shown(v, c.type).length + 3);
            });
        }
        if (s.rows.length) ws.autoFilter = { from: { row: HEAD, column: 1 }, to: { row: last, column: cols.length } };
        else ws.getCell(HEAD + 1, 1).value = 'Nothing with these dates and filters.';
        width.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
        page(ws, cols.length > 7, `${HEAD}:${HEAD}`);
    }
    return Buffer.from((await wb.xlsx.writeBuffer()) as ArrayBuffer);
}

/* ─── PDF ───────────────────────────────────────────────────────────────── */

export function newPdf(layout: 'portrait' | 'landscape' = 'portrait') {
    const doc = new PDFDocument({ size: 'A4', layout, margins: { top: 36, bottom: 30, left: 36, right: 36 }, bufferPages: true, info: { Author: COMPANY.name } });
    doc.registerFont('regular', FONT_REGULAR);
    doc.registerFont('bold', FONT_BOLD);
    doc.font('regular');
    return doc;
}

export function pdfBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
    return new Promise((resolve, reject) => {
        const parts: Buffer[] = [];
        doc.on('data', (b: Buffer) => parts.push(b));
        doc.on('end', () => resolve(Buffer.concat(parts)));
        doc.on('error', reject);
        doc.end();
    });
}

/** "Page 2 of 5" and a line of text at the foot of every page. */
export function pdfFooter(doc: PDFKit.PDFDocument, text: string) {
    const { start, count } = doc.bufferedPageRange();
    for (let i = start; i < start + count; i++) {
        doc.switchToPage(i);
        const w = doc.page.width - 72;
        const y = doc.page.height - 26;
        const keep = doc.page.margins.bottom;
        doc.page.margins.bottom = 0; // else writing this low starts a new page
        doc.moveTo(36, y - 5).lineTo(36 + w, y - 5).lineWidth(0.5).strokeColor('#E5E7EB').stroke();
        doc.font('regular').fontSize(7.5).fillColor('#9CA3AF');
        doc.text(text, 36, y, { width: w - 80, height: 11, ellipsis: true });
        doc.text(`Page ${i - start + 1} of ${count}`, 36 + w - 80, y, { width: 80, align: 'right', lineBreak: false });
        doc.page.margins.bottom = keep;
    }
}

export async function reportPdf(spec: ReportSpec, by: string): Promise<Buffer> {
    const widest = Math.max(1, ...spec.sections.map((s) => s.columns.filter((c) => !c.excelOnly).length));
    const doc = newPdf(widest > 7 ? 'landscape' : 'portrait');
    doc.info.Title = clean(spec.title);
    const L = 36;
    const W = doc.page.width - L * 2;
    const end = () => doc.page.height - 40;
    let y = 34;

    /* ── Top of the first page ── */
    doc.image(LOGO.png, L, y, { height: 34 });
    doc.font('bold').fontSize(16).fillColor('#111827').text(clean(spec.title), L + 190, y - 2, { width: W - 190, align: 'right', height: 22, ellipsis: true });
    doc.font('bold').fontSize(10).fillColor(BRAND_RED).text(clean(spec.period), L + 190, y + 20, { width: W - 190, align: 'right', height: 14, ellipsis: true });
    y += 42;
    doc.moveTo(L, y).lineTo(L + W, y).lineWidth(1.2).strokeColor(BRAND_RED).stroke();
    y += 7;
    const filters = `Filters: ${spec.filters?.length ? clean(spec.filters.join('  ·  ')) : 'none'}`;
    doc.font('regular').fontSize(8.5).fillColor('#4B5563').text(filters, L, y, { width: W });
    y = doc.y + 8;

    /* ── The main figures ── */
    if (spec.cards?.length) {
        const per = Math.min(widest > 7 ? 6 : 4, spec.cards.length);
        const gap = 8;
        const w = (W - gap * (per - 1)) / per;
        spec.cards.forEach((c, i) => {
            const x = L + (i % per) * (w + gap);
            const cy = y + Math.floor(i / per) * 46;
            doc.roundedRect(x, cy, w, 39, 3).lineWidth(0.6).fillAndStroke('#FAFAFB', '#E5E7EB');
            doc.font('regular').fontSize(7.5).fillColor('#6B7280').text(clean(c.label), x + 8, cy + 5, { width: w - 16, height: 11, ellipsis: true });
            doc.font('bold').fontSize(12).fillColor('#111827').text(shown(c.value, c.type, true), x + 8, cy + 17, { width: w - 16, height: 18, ellipsis: true });
        });
        y += Math.ceil(spec.cards.length / per) * 46 + 6;
    }

    /* ── The lists ── */
    const FS = widest > 10 ? 7 : 8;
    const PAD = 5;
    for (const s of spec.sections) {
        const at = s.columns.map((c, i) => ({ c, i })).filter((x) => !x.c.excelOnly);
        const rows = s.rows.slice(0, PDF_ROWS);
        // Each column asks for what its longest text needs; long text gives way first and wraps.
        doc.fontSize(FS);
        const want = at.map(({ c, i }) => {
            doc.font('bold');
            let w = Math.max(...headOf(c).split(' ').map((x) => doc.widthOfString(clean(x))), doc.widthOfString(shown(s.total?.[i] ?? null, c.type)));
            const least = w;
            doc.font('regular');
            for (const r of rows.slice(0, 300)) for (const t of shown(r[i] ?? null, c.type).split('\n')) w = Math.max(w, doc.widthOfString(t));
            const firm = right(c.type) || c.type === 'date';
            return { w: Math.min(w, 230) + PAD * 2 + 1, least: firm ? w + PAD * 2 + 1 : Math.max(least + PAD * 2, Math.min(w + PAD * 2, 52)), firm };
        });
        let widths = want.map((x) => x.w);
        const sum = widths.reduce((a, b) => a + b, 0);
        if (sum > W) {
            const slack = want.reduce((a, x) => a + (x.w - x.least), 0);
            const cut = Math.min(1, (sum - W) / (slack || 1));
            widths = want.map((x) => x.w - (x.w - x.least) * cut);
            const now = widths.reduce((a, b) => a + b, 0);
            if (now > W) widths = widths.map((w) => (w * W) / now);
        } else {
            const soft = want.map((x) => (x.firm ? 0.4 : 1) * x.w);
            const all = soft.reduce((a, b) => a + b, 0);
            widths = widths.map((w, i) => w + ((W - sum) * soft[i]) / all);
        }

        const heightOf = (cells: string[], font: string) => {
            doc.font(font).fontSize(FS);
            return Math.max(...cells.map((t, i) => (t ? doc.heightOfString(t, { width: widths[i] - PAD * 2 }) : FS))) + 6;
        };
        const draw = (cells: string[], font: string, ink: string, back: string | null, h: number) => {
            if (back) doc.rect(L, y, W, h).fill(back);
            doc.font(font).fontSize(FS).fillColor(ink);
            let x = L;
            cells.forEach((t, i) => {
                if (t) doc.text(t, x + PAD, y + 3, { width: widths[i] - PAD * 2, align: right(at[i].c.type) ? 'right' : 'left' });
                x += widths[i];
            });
            y += h;
        };
        const heads = at.map(({ c }) => clean(headOf(c)));
        const headH = heightOf(heads, 'bold');
        const drawHead = () => draw(heads, 'bold', '#FFFFFF', BRAND_RED, headH);

        if (y + 22 + headH + 40 > end()) { doc.addPage(); y = 36; }
        if (spec.sections.length > 1 || s.title !== spec.title) {
            doc.font('bold').fontSize(10.5).fillColor('#111827').text(clean(s.title), L, y, { width: W });
            y = doc.y + 2;
        }
        if (s.note) { doc.font('regular').fontSize(7.5).fillColor('#6B7280').text(clean(s.note), L, y, { width: W }); y = doc.y + 3; }
        drawHead();
        if (!rows.length) draw(at.map((_, i) => (i ? '' : 'Nothing')), 'regular', '#6B7280', null, 18);
        rows.forEach((r, n) => {
            const cells = at.map(({ c, i }) => shown(r[i] ?? null, c.type));
            const h = Math.min(heightOf(cells, 'regular'), end() - 36 - headH);
            if (y + h > end()) { doc.addPage(); y = 36; drawHead(); }
            draw(cells, 'regular', '#1F2937', n % 2 ? '#FAFAFB' : null, h);
            doc.moveTo(L, y).lineTo(L + W, y).lineWidth(0.4).strokeColor('#E5E7EB').stroke();
        });
        if (s.total && rows.length) {
            const cells = at.map(({ c, i }) => shown(s.total![i] ?? null, c.type));
            const h = heightOf(cells, 'bold') + 1;
            if (y + h > end()) { doc.addPage(); y = 36; drawHead(); }
            draw(cells, 'bold', '#111827', '#F3F4F6', h);
        }
        if (s.rows.length > rows.length) {
            doc.font('regular').fontSize(8).fillColor('#B45309').text(`The first ${grouped(rows.length)} of ${grouped(s.rows.length)} lines (the total is for all). Download Excel for the whole list.`, L, y + 4, { width: W });
            y = doc.y;
        }
        y += 14;
    }
    if (spec.notes?.length) {
        doc.font('regular').fontSize(7.5);
        const text = clean(spec.notes.join('\n'));
        if (y + doc.heightOfString(text, { width: W }) > end()) { doc.addPage(); y = 36; }
        doc.fillColor('#6B7280').text(text, L, y, { width: W });
    }
    pdfFooter(doc, `${COMPANY.name}  ·  ${clean(spec.title)}  ·  Made ${madeAt()} (Dhaka)${by ? ` by ${clean(by)}` : ''}`);
    return pdfBuffer(doc);
}

/** Excel or PDF, with the headers a browser needs. */
export async function sendReport(res: import('express').Response, spec: ReportSpec, format: unknown, by: string, name: string) {
    const pdf = format === 'pdf';
    const buf = pdf ? await reportPdf(spec, by) : await reportXlsx(spec, by);
    res.setHeader('Content-Type', pdf ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${name.replace(/[^\w.-]+/g, '-')}.${pdf ? 'pdf' : 'xlsx'}"`);
    res.setHeader('Content-Length', String(buf.length));
    res.status(200).send(buf);
}
