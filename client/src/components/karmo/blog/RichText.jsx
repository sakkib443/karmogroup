import { Fragment } from "react";
import Link from "next/link";

/** Plain text in which [words](/path) is a link to another page of this site. */
export default function RichText({ children }) {
  return String(children)
    .split(/(\[[^\]]+\]\(\/[^)]*\))/)
    .map((part, i) => {
      const m = part.match(/^\[([^\]]+)\]\((\/[^)]*)\)$/);
      return m ? (
        <Link key={i} href={m[2]} className="font-semibold text-brand underline decoration-brand/30 underline-offset-4 transition-colors hover:text-ink">{m[1]}</Link>
      ) : (
        <Fragment key={i}>{part}</Fragment>
      );
    });
}

/** The same text without the link marks, for the FAQ schema. */
export const plainText = (s) => String(s).replace(/\[([^\]]+)\]\(\/[^)]*\)/g, "$1");
