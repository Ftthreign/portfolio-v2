export function sanitizeHtml(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== "string") {
    return "";
  }

  return (
    rawHtml
      // Strip <script> tags and any contents within
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
      // Strip dangerous tags that can trigger execution or framing
      .replace(
        /<\/?(?:iframe|object|embed|form|meta|link|base|applet)[^>]*>/gi,
        "",
      )
      // Strip inline event handlers (on* attributes like onclick, onerror, onload)
      .replace(/\s+on\w+\s*=\s*(?:'[^']*'|"[^"]*"|[^\s>]+)/gi, "")
      // Strip javascript: or data: pseudo-protocol in href or src
      .replace(
        /(href|src)\s*=\s*['"]\s*(?:javascript|data):[^'"]*['"]/gi,
        '$1="#"',
      )
  );
}
