export interface HttpErrorResponse {
  error?: string;
  code?: number;
  status?: string;
  details?: string;
}

export class HttpError extends Error {
  readonly status: number;
  readonly statusText: string;
  readonly url: string;
  readonly data?: HttpErrorResponse | unknown;
  readonly friendlyMessage: string;

  constructor(status: number, statusText: string, url: string, data?: unknown) {
    const friendlyMessage = getFriendlyErrorMessage(status, data);
    super(friendlyMessage);
    this.name = "HttpError";
    this.status = status;
    this.statusText = statusText;
    this.url = url;
    this.data = data;
    this.friendlyMessage = friendlyMessage;
  }
}

export function getFriendlyErrorMessage(
  status: number,
  serverData?: unknown,
): string {
  if (serverData && typeof serverData === "object" && "error" in serverData) {
    const serverMsg = (serverData as HttpErrorResponse).error;
    if (typeof serverMsg === "string" && serverMsg.trim() !== "") {
      return serverMsg;
    }
  }

  switch (status) {
    case 400:
      return "Permintaan tidak valid (Bad Request). Silakan periksa kembali data input Anda.";
    case 401:
      return "Sesi login telah berakhir atau Anda belum terautentikasi (Unauthorized).";
    case 403:
      return "Anda tidak memiliki hak akses untuk tindakan ini (Forbidden).";
    case 404:
      return "Data atau resource yang diminta tidak ditemukan (Not Found).";
    case 405:
      return "Metode request HTTP tidak diizinkan untuk resource ini (Method Not Allowed).";
    case 409:
      return "Terjadi konflik data pada sistem (Conflict).";
    case 422:
      return "Data yang dikirim tidak dapat diproses oleh server (Unprocessable Entity).";
    case 429:
      return "Terlalu banyak permintaan dalam waktu singkat. Silakan coba beberapa saat lagi (Too Many Requests).";
    case 500:
      return "Terjadi gangguan internal pada server (Internal Server Error).";
    case 502:
      return "Server backend sedang tidak dapat dihubungi (Bad Gateway).";
    case 503:
      return "Layanan sedang dalam pemeliharaan sementara (Service Unavailable).";
    case 504:
      return "Koneksi ke backend melebihi batas waktu tunggu (Gateway Timeout).";
    default:
      if (status >= 400 && status < 500) {
        return `Gagal memproses permintaan (Error ${status}).`;
      }
      if (status >= 500) {
        return `Gangguan pada server backend (Error ${status}).`;
      }
      return `Permintaan gagal dengan status ${status}.`;
  }
}

export const getApiBase = (): string => {
  if (typeof window !== "undefined") {
    if (
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1"
    ) {
      const publicUrl = import.meta.env.PUBLIC_API_URL as string | undefined;
      if (
        publicUrl &&
        (publicUrl.includes("localhost") || publicUrl.includes("127.0.0.1"))
      ) {
        return publicUrl;
      }
      return "http://localhost:8080";
    }
    return (import.meta.env.PUBLIC_API_URL as string) || "";
  }
  if (import.meta.env.DEV) {
    return "http://localhost:8080";
  }
  const proc = (globalThis as any).process;
  const procEnv = (proc?.env || {}) as Record<string, string | undefined>;
  return (
    procEnv.INTERNAL_API_URL ||
    (import.meta.env.INTERNAL_API_URL as string) ||
    "http://backend:8080"
  );
};

export const getPublicApiBase = (): string => {
  if (typeof window !== "undefined") {
    return getApiBase().replace(/\/+$/, "");
  }
  if (import.meta.env.DEV) {
    return "http://localhost:8080";
  }
  const proc = (globalThis as any).process;
  const procEnv = (proc?.env || {}) as Record<string, string | undefined>;
  const publicUrl =
    procEnv.PUBLIC_API_URL || (import.meta.env.PUBLIC_API_URL as string) || "";
  return publicUrl.replace(/\/+$/, "");
};

function formatUrl(endpoint: string): string {
  if (endpoint.startsWith("http://") || endpoint.startsWith("https://")) {
    return endpoint;
  }
  const base = getApiBase().replace(/\/+$/, "");
  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  return `${base}${path}`;
}

export interface RequestOptions extends RequestInit {
  timeoutMs?: number;
}

interface CacheEntry {
  data: unknown;
  cachedAt: number;
}

const SSR_FRESH_TTL_MS = 10_000;
const SSR_STALE_TTL_MS = 24 * 60 * 60 * 1000;
const SSR_CIRCUIT_COOLDOWN_MS = 20_000;
const SSR_MAX_CACHE_ENTRIES = 200;

const ssrCache = new Map<string, CacheEntry>();
let ssrCircuitOpenUntil = 0;

function hasAuthOrCookie(headers?: HeadersInit): boolean {
  if (!headers) return false;
  if (headers instanceof Headers) {
    return headers.has("Authorization") || headers.has("Cookie");
  }
  if (Array.isArray(headers)) {
    return headers.some(([k]) => {
      const lower = k.toLowerCase();
      return lower === "authorization" || lower === "cookie";
    });
  }
  return Object.keys(headers).some((k) => {
    const lower = k.toLowerCase();
    return lower === "authorization" || lower === "cookie";
  });
}

function setSsrCache(key: string, data: unknown): void {
  if (ssrCache.size >= SSR_MAX_CACHE_ENTRIES) {
    const oldestKey = ssrCache.keys().next().value;
    if (oldestKey !== undefined) {
      ssrCache.delete(oldestKey);
    }
  }
  ssrCache.set(key, { data, cachedAt: Date.now() });
}

export async function request<T = unknown>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<T> {
  const fullUrl = formatUrl(endpoint);
  const isSSR = typeof window === "undefined";
  const method = (options.method || "GET").toUpperCase();
  const isCacheableSsrGet =
    isSSR &&
    method === "GET" &&
    !endpoint.includes("/admin") &&
    !hasAuthOrCookie(options.headers);

  const defaultTimeout = isSSR && method === "GET" ? 2000 : 15000;
  const { timeoutMs = defaultTimeout, headers, ...restOptions } = options;

  const now = Date.now();
  const cached = isCacheableSsrGet ? ssrCache.get(fullUrl) : undefined;

  if (cached && now - cached.cachedAt < SSR_FRESH_TTL_MS) {
    return cached.data as T;
  }

  if (isSSR && method === "GET" && now < ssrCircuitOpenUntil) {
    if (cached && now - cached.cachedAt < SSR_STALE_TTL_MS) {
      return cached.data as T;
    }
    throw new HttpError(503, "Service Unavailable", fullUrl, {
      error: "Backend sedang tidak tersedia (circuit breaker aktif).",
    });
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const isMutating = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
  let csrfHeader: Record<string, string> = {};
  if (!isSSR && isMutating && typeof document !== "undefined") {
    const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/);
    if (match?.[1]) {
      csrfHeader = { "X-CSRF-Token": decodeURIComponent(match[1]) };
    }
  }

  const mergedHeaders: HeadersInit = {
    Accept: "application/json",
    ...(options.body && !isFormData ? { "Content-Type": "application/json" } : {}),
    ...csrfHeader,
    ...headers,
  };

  try {
    const res = await fetch(fullUrl, {
      ...restOptions,
      headers: mergedHeaders,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const contentType = res.headers.get("content-type") || "";
    let body: any = null;
    if (contentType.includes("application/json")) {
      try {
        body = await res.json();
      } catch {
        body = null;
      }
    } else {
      try {
        const text = await res.text();
        body = text ? text : null;
      } catch {
        body = null;
      }
    }

    if (!res.ok) {
      throw new HttpError(res.status, res.statusText, fullUrl, body);
    }

    if (isCacheableSsrGet) {
      setSsrCache(fullUrl, body);
    }
    if (isSSR) {
      ssrCircuitOpenUntil = 0;
    }

    return body as T;
  } catch (err: unknown) {
    clearTimeout(timeoutId);

    const isBackendFailure =
      !(err instanceof HttpError) || err.status === 0 || err.status >= 500;

    if (isSSR && isBackendFailure) {
      ssrCircuitOpenUntil = Date.now() + SSR_CIRCUIT_COOLDOWN_MS;
      if (cached && Date.now() - cached.cachedAt < SSR_STALE_TTL_MS) {
        return cached.data as T;
      }
    }

    if (err instanceof HttpError) {
      throw err;
    }

    if ((err as Error)?.name === "AbortError") {
      throw new HttpError(504, "Gateway Timeout", fullUrl, {
        error: `Permintaan ke ${endpoint} melebihi batas waktu ${timeoutMs}ms.`,
      });
    }

    throw new HttpError(0, "Network Error", fullUrl, {
      error: `Gagal terhubung ke server backend (${(err as Error)?.message || "Koneksi terputus"}).`,
    });
  }
}

function serializeBody(data: unknown): BodyInit | undefined {
  if (data === undefined) return undefined;
  if (typeof FormData !== "undefined" && data instanceof FormData) return data;
  return JSON.stringify(data);
}

export const http = {
  get<T = unknown>(endpoint: string, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, { ...options, method: "GET" });
  },

  post<T = unknown>(
    endpoint: string,
    data?: unknown,
    options?: RequestOptions,
  ): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: "POST",
      body: serializeBody(data),
    });
  },

  put<T = unknown>(
    endpoint: string,
    data?: unknown,
    options?: RequestOptions,
  ): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: "PUT",
      body: serializeBody(data),
    });
  },

  patch<T = unknown>(
    endpoint: string,
    data?: unknown,
    options?: RequestOptions,
  ): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: "PATCH",
      body: serializeBody(data),
    });
  },

  delete<T = unknown>(endpoint: string, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, { ...options, method: "DELETE" });
  },
};
