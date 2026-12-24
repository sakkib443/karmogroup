/**
 * The text editor writes every space as a non-breaking one, so a paragraph could not wrap and was
 * cut off on a phone. Ordinary spaces instead; a run of them is left as it is.
 */
export const plainSpaces = (html?: string): string =>
    String(html || '').replace(/(^|[^;\s\u00a0])(?:&nbsp;|\u00a0)(?!&nbsp;|\u00a0|\s)/g, '$1 ');
