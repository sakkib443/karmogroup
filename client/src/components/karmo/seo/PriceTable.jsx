import Link from "next/link";

/**
 * One price table from src/data/seo/pageGuides.js: dark header row, the middle columns hidden on
 * phones, name and price always shown, the old price crossed out. Used by PageGuide (the foot of each
 * landing page) and by /price-list. Plain server markup. `note` overrides the table's own note.
 * `compact`: for a narrow column — no minimum width, tighter cells, the old price under the new one.
 */
export default function PriceTable({ table, note = table?.note, compact = false }) {
  if (!table) return null;
  const pad = compact ? "px-4 py-3" : "px-4 py-3 sm:px-5";
  return (
    <>
      <div className="mt-6 overflow-x-auto border border-ink/10 bg-white">
        <table className={`w-full border-collapse text-left text-[14px] text-ink ${compact ? "" : "sm:min-w-[640px] sm:text-[15px]"}`}>
          <thead>
            <tr className="bg-ink text-white">
              {table.columns.map((c, i) => (
                <th
                  key={c}
                  scope="col"
                  className={`${pad} text-[11.5px] font-semibold uppercase tracking-[0.12em] ${i === table.columns.length - 1 ? "text-right" : i > 0 ? "hidden sm:table-cell" : ""}`}
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r) => (
              <tr key={r.href || r.name} className="border-t border-ink/10 even:bg-[#fbfaf8]">
                <th scope="row" className={`${pad} font-semibold`}>
                  {r.href ? (
                    <Link href={r.href} className="transition-colors hover:text-brand">{r.name}</Link>
                  ) : (
                    r.name
                  )}
                </th>
                {r.cells.map((c, i) => (
                  <td key={i} className={`body-copy hidden ${pad} text-ink/70 sm:table-cell`}>{c}</td>
                ))}
                <td className={`whitespace-nowrap ${pad} text-right`}>
                  <span className="font-semibold text-brand">{r.now}</span>
                  {r.was ? <s className={`block text-[12.5px] text-ink/50 ${compact ? "" : "sm:ml-2 sm:inline"}`}>{r.was}</s> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note ? <p className="body-copy mt-3 text-[13px] leading-relaxed text-ink/65">{note}</p> : null}
    </>
  );
}
