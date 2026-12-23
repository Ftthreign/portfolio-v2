import { http } from "../httpClient";
import type { ApiResult, Profile } from "../types";
import { buildAuthOptions, parseApiError } from "./helpers";

export const FALLBACK_PROFILE: Profile = {
  name: "Fadhil Abdul Fattah",
  tagline: "Fullstack Engineer & Systems Builder",
  bio: "Building resilient backend services and responsive web interfaces with Go, TypeScript, Astro, and PostgreSQL.",
  resume_url: "",
  email: "fadhilfattah4393@gmail.com",
  location: "Indonesia",
};

export async function fetchProfileSafe(): Promise<ApiResult<Profile>> {
  try {
    const data = await http.get<Profile>("/api/v1/profile");
    if (data && data.name) {
      return { data: { ...FALLBACK_PROFILE, ...data }, error: null };
    }
    return { data: FALLBACK_PROFILE, error: null };
  } catch (err) {
    const { error, status } = parseApiError(
      err,
      "Unable to load profile information from the server.",
    );
    return { data: FALLBACK_PROFILE, error, status };
  }
}

export async function fetchProfile(): Promise<Profile> {
  const result = await fetchProfileSafe();
  return result.data;
}

export async function fetchAdminProfileSafe(
  token?: string,
): Promise<ApiResult<Profile>> {
  try {
    const data = await http.get<Profile>(
      "/api/v1/admin/profile",
      buildAuthOptions(token),
    );
    return {
      data:
        data && data.name ? { ...FALLBACK_PROFILE, ...data } : FALLBACK_PROFILE,
      error: null,
    };
  } catch (err) {
    const { error, status } = parseApiError(
      err,
      "Gagal memuat profil dari server backend.",
    );
    return { data: FALLBACK_PROFILE, error, status };
  }
}

export async function updateProfile(
  payload: Partial<Profile>,
  token?: string,
): Promise<Profile> {
  return http.put<Profile>(
    "/api/v1/admin/profile",
    payload,
    buildAuthOptions(token),
  );
}
