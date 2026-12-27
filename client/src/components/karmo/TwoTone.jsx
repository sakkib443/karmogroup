import { Children, cloneElement, isValidElement } from "react";

/**
 * The heading over a section, in the two colours of the logo (owner, 28 Dec 2026): the first part red, the
 * rest black. Not for words on a banner or a picture: the owner wants those white, so do not use it there
 * (`off` leaves the words as they are, for a heading that can sit on either).
 *
 *   <h2 className="text-ink"><TwoTone>{title}</TwoTone></h2>
 *
 * A heading written in parts ("Hot offer" + "for you") turns red on its first part. One written as a single
 * line turns red on about the first half of its words, three at most. A colour set on an inner part is dropped.
 */
const RED = "text-brand";
const COLOUR = /(^|\s)!?text-(?:brand|white|black|ink|\[#[0-9a-fA-F]+\])(?:\/\d+)?!?(?=\s|$)/g;
/* Words the red part should not stop on. */
const SMALL = new Set(["a", "an", "the", "and", "&", "of", "to", "for", "in", "on", "by", "at", "is", "with", "your", "our", "you", "we", "that", "every", "—", "-"]);
const isSmall = (word) => SMALL.has(word.toLowerCase());

const isText = (node) => (typeof node === "string" || typeof node === "number") && String(node).trim() !== "";
const isHidden = (node) => node.props["aria-hidden"] === true || node.props["aria-hidden"] === "true";

/** The pieces of text in reading order. CmsText carries its words in `value`. */
function textsOf(children, out = []) {
  Children.toArray(children).forEach((node) => {
    if (isText(node)) out.push(String(node));
    else if (isValidElement(node) && !isHidden(node)) {
      if (isText(node.props.value)) out.push(String(node.props.value));
      else textsOf(node.props.children, out);
    }
  });
  return out;
}

/** How many words of a one-piece heading are red. */
function redWords(text) {
  const words = text.trim().split(/\s+/);
  const number = words.length > 1 && /^[\d০-৯]+[.)]$/.test(words[0]) ? 1 : 0; // "1. Cookies"
  const total = words.length - number;
  if (total < 2) return words.length;
  let count = Math.min(3, Math.floor(total / 2));
  const bracket = words.findIndex((word, i) => i > number && word.startsWith("(")); // "Side Pillow (32″ × 27″)"
  if (bracket > 0 && bracket <= number + 3) return bracket;
  while (count > 1 && isSmall(words[number + count - 1])) count -= 1;
  while (count < total - 1 && isSmall(words[number + count - 1])) count += 1;
  return number + count;
}

function paint(text, count) {
  const [, red, rest] = text.match(new RegExp(`^(\\s*(?:\\S+\\s+){${count - 1}}\\S+)([\\s\\S]*)$`));
  // One wrapper, so a heading laid out with flex keeps the space between the two colours.
  return (
    <span key="first">
      <span className={RED}>{red}</span>
      {rest}
    </span>
  );
}

export default function TwoTone({ children, off = false }) {
  if (off) return children;
  const texts = textsOf(children);
  if (!texts.length) return children;
  const count = texts.length > 1 ? texts[0].trim().split(/\s+/).length : redWords(texts[0]);
  let seen = 0;

  const colour = (text) => {
    seen += 1;
    return seen === 1 ? paint(text, count) : text;
  };
  const walk = (nodes) =>
    Children.toArray(nodes).map((node) => {
      if (isText(node)) return colour(String(node));
      if (!isValidElement(node) || isHidden(node)) return node;
      const { className, value, children: inner } = node.props;
      const props = typeof className === "string" ? { className: className.replace(COLOUR, "$1").trim() } : {};
      if (isText(value)) return cloneElement(node, { ...props, value: colour(String(value)) });
      return inner == null ? node : cloneElement(node, props, walk(inner));
    });

  return walk(children);
}
