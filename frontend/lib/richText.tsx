import { Fragment, type ReactNode } from "react";
import { parseInlineStyle } from "./format";

/**
 * Renders admin-written text that may contain a few simple formatting tags.
 *
 * <p>Supported: {@code <b>}/{@code <strong>}, {@code <i>}/{@code <em>}, {@code <u>},
 * {@code <br>}, and {@code <span style="...">} for anything else (colour, size, weight).
 *
 * <p>WHY NOT innerHTML. The obvious implementation is dangerouslySetInnerHTML, and it would be a
 * stored-XSS hole: menu descriptions and the About text are written in the admin panel and shown
 * to every customer, so one compromised admin session turns into script running in every
 * visitor's browser. This parses the text and builds React elements instead, so:
 *
 * <ul>
 *   <li>only the tags above are understood, and only a style attribute on span;
 *   <li>style strings go through {@link parseInlineStyle}, which yields a React style object -
 *       a style attribute cannot execute script, unlike an element or a URL;
 *   <li>anything else, {@code <script>} and {@code <img onerror>} included, is returned as a
 *       plain string, so React escapes it and it is VISIBLE as text rather than executed.
 * </ul>
 *
 * <p>Tags may be nested one level (bold inside a coloured span, say); deeper nesting renders the
 * inner tags as literal text rather than guessing.
 */

/** Tag name -> how to wrap its contents. Anything absent here is not markup to us. */
const SIMPLE_TAGS: Record<string, (children: ReactNode, key: number) => ReactNode> = {
  b: (c, k) => <strong key={k}>{c}</strong>,
  strong: (c, k) => <strong key={k}>{c}</strong>,
  i: (c, k) => <em key={k}>{c}</em>,
  em: (c, k) => <em key={k}>{c}</em>,
  u: (c, k) => (
    <span key={k} className="underline">
      {c}
    </span>
  ),
};

// One pattern for all of it: a <br>, a styled span, or one of the simple tags with its contents.
// [\s\S] rather than . with the s flag, which this tsconfig's target predates.
const TOKEN_SOURCE =
  "<br\\s*/?>|<span\\s+style\\s*=\\s*[\"']([^\"']*)[\"']\\s*>([\\s\\S]*?)</span>|<(b|strong|i|em|u)\\s*>([\\s\\S]*?)</\\3>";

/**
 * Renders one level of markup; `depth` stops nested tags recursing forever.
 *
 * <p>The regex is built fresh on every call, NOT shared at module level. A /g regex carries
 * lastIndex between calls, and this function recurses for nested tags - a shared instance meant
 * the inner call reset lastIndex mid-iteration, so the outer loop restarted from the beginning
 * and never terminated. That showed up as the build running out of heap rather than as a
 * visible error.
 */
function render(text: string, depth: number): ReactNode[] {
  const token = new RegExp(TOKEN_SOURCE, "gi");
  const out: ReactNode[] = [];
  let cursor = 0;
  let key = 0;

  let match: RegExpExecArray | null;
  while ((match = token.exec(text)) !== null) {
    if (match.index > cursor) {
      out.push(text.slice(cursor, match.index));
    }
    const [whole, spanStyle, spanBody, simpleTag, simpleBody] = match;

    if (whole.toLowerCase().startsWith("<br")) {
      out.push(<br key={key++} />);
    } else if (spanStyle !== undefined) {
      out.push(
        <span key={key++} style={parseInlineStyle(spanStyle)}>
          {depth > 0 ? render(spanBody, depth - 1) : spanBody}
        </span>,
      );
    } else if (simpleTag) {
      const wrap = SIMPLE_TAGS[simpleTag.toLowerCase()];
      out.push(wrap(depth > 0 ? render(simpleBody, depth - 1) : simpleBody, key++));
    }
    cursor = match.index + whole.length;
  }
  if (cursor < text.length) {
    out.push(text.slice(cursor));
  }
  return out;
}

/** Text with its formatting applied. Returns the string untouched when there is no markup. */
export function renderRichText(text: string | null | undefined): ReactNode {
  if (!text) return null;
  if (!text.includes("<")) return text; // the common case: no markup at all
  return (
    <>
      {render(text, 1).map((node, i) => (
        <Fragment key={i}>{node}</Fragment>
      ))}
    </>
  );
}

/**
 * The same text with the markup stripped, for places that cannot hold elements - an image's alt
 * attribute, the browser tab title, an email body. Without it the customer would see a literal
 * "&lt;b&gt;" there.
 */
export function plainRichText(text: string | null | undefined): string {
  if (!text) return "";
  return text
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/?(?:b|strong|i|em|u)\s*>/gi, "")
    .replace(/<span\s+style\s*=\s*["'][^"']*["']\s*>([\s\S]*?)<\/span>/gi, "$1")
    .trim();
}
