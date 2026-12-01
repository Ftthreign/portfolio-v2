export type JwtTokenState = "missing" | "malformed" | "expired" | "valid";

export function inspectJwtToken(token?: string): JwtTokenState {
  if (!token || typeof token !== "string") {
    return "missing";
  }

  const parts = token.split(".");
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    return "malformed";
  }

  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "=",
    );
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const payload = JSON.parse(json) as { exp?: unknown };

    if (!payload || typeof payload !== "object") {
      return "malformed";
    }

    if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) {
      return "expired";
    }

    return "valid";
  } catch {
    return "malformed";
  }
}
