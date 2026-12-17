/** One or more JSON-LD blocks for search engines. `<` is escaped so text can never close the script tag. */
export default function JsonLd({ data }) {
  return [data].flat().filter(Boolean).map((block, i) => (
    <script
      key={i}
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(block).replace(/</g, "\\u003c") }}
    />
  ));
}
