import sanitize from "sanitize-html";

const SANITIZE_OPTIONS: sanitize.IOptions = {
  allowedTags: [
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "p",
    "br",
    "hr",
    "ul",
    "ol",
    "li",
    "blockquote",
    "pre",
    "code",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "s",
    "a",
    "img",
    "figure",
    "figcaption",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "div",
    "span",
  ],
  allowedAttributes: {
    a: ["href", "name", "target", "rel", "title", "class"],
    img: ["src", "alt", "title", "width", "height", "loading", "decoding", "class"],
    code: ["class"],
    pre: ["class"],
    div: ["class"],
    span: ["class"],
    p: ["class"],
    h1: ["id", "class"],
    h2: ["id", "class"],
    h3: ["id", "class"],
    h4: ["id", "class"],
    th: ["colspan", "rowspan", "scope", "align", "class"],
    td: ["colspan", "rowspan", "align", "class"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: {
    img: ["http", "https"],
  },
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => {
      const nextAttribs = { ...attribs };
      if (nextAttribs.href && /^https?:\/\//i.test(nextAttribs.href)) {
        nextAttribs.target = "_blank";
        nextAttribs.rel = "noopener noreferrer";
      } else if (nextAttribs.target === "_blank") {
        nextAttribs.rel = "noopener noreferrer";
      }
      return { tagName, attribs: nextAttribs };
    },
    img: (tagName, attribs) => {
      const nextAttribs = {
        ...attribs,
        loading: attribs.loading || "lazy",
        decoding: attribs.decoding || "async",
      };
      return { tagName, attribs: nextAttribs };
    },
  },
};

export function sanitizeHtml(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== "string") {
    return "";
  }
  return sanitize(rawHtml, SANITIZE_OPTIONS);
}

export { inspectJwtToken, type JwtTokenState } from "./jwt";
