import { marked } from "marked";
import { sanitizeHtml } from "./security";

marked.use({
  gfm: true,
  breaks: true,
});

export function renderSafeMarkdown(raw: string): string {
  if (!raw || typeof raw !== "string") {
    return "";
  }
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const html = marked.parse(trimmed, { async: false });
  const safeHtml = sanitizeHtml(typeof html === "string" ? html : "");
  return safeHtml.replace(/<table\b[^>]*>[\s\S]*?<\/table>/gi, (tableHtml) => {
    return `<div class="editorial-table-wrap">${tableHtml}</div>`;
  });
}
