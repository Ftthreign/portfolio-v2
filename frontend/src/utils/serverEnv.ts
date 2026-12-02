import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

let dotEnvCache: Record<string, string> | null = null;

function loadRootDotEnv(): Record<string, string> {
  if (dotEnvCache) return dotEnvCache;
  const parsed: Record<string, string> = {};
  const candidates = [
    resolve(process.cwd(), '.env'),
    resolve(process.cwd(), '../.env'),
    resolve(process.cwd(), '../../.env'),
  ];

  for (const filePath of candidates) {
    try {
      if (!existsSync(filePath)) continue;
      const content = readFileSync(filePath, 'utf-8');
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eqIdx = line.indexOf('=');
        if (eqIdx <= 0) continue;
        const key = line.slice(0, eqIdx).trim();
        let val = line.slice(eqIdx + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        if (!(key in parsed) && val !== '') {
          parsed[key] = val;
        }
      }
    } catch {
      // ignore unreadable candidate
    }
  }

  dotEnvCache = parsed;
  return parsed;
}

/**
 * Reads a server-only environment variable from import.meta.env, process.env,
 * or fallback root .env files (for local Astro dev where .env lives at repo root).
 */
export function getServerEnv(key: string): string | undefined {
  const metaEnv =
    typeof import.meta !== 'undefined'
      ? (import.meta.env as Record<string, string | undefined>)
      : undefined;
  const direct = metaEnv?.[key] || process.env?.[key];
  if (direct && direct.trim() !== '') return direct.trim();

  const fromFile = loadRootDotEnv()[key];
  return fromFile && fromFile.trim() !== '' ? fromFile.trim() : undefined;
}
