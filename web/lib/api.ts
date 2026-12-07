// Thin client for the QlickStarter API. The access token lives in sessionStorage for the MVP;
// move to an httpOnly cookie set by a same-site API gateway before scaling up.
export const API = process.env.NEXT_PUBLIC_API_URL || "/api";
export const TENANT = process.env.NEXT_PUBLIC_TENANT || "iift";

/** The partner hub you are browsing. Defaults to the first community; switch on the Hubs page. */
export function currentHub(): string {
  if (typeof window === "undefined") return TENANT;
  try { return localStorage.getItem("qs_hub") || TENANT; } catch { return TENANT; }
}
export function setHub(slug: string) {
  try { slug === TENANT ? localStorage.removeItem("qs_hub") : localStorage.setItem("qs_hub", slug); } catch {}
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try { return sessionStorage.getItem("qs_token"); } catch { return null; }
}
export function setToken(t: string | null) {
  try { t ? sessionStorage.setItem("qs_token", t) : sessionStorage.removeItem("qs_token"); } catch {}
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown; raw?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { "X-Tenant": currentHub() };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(API + path, { method: opts.method || "GET", headers, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = await res.json();
      msg = typeof j.detail === "string" ? j.detail : Array.isArray(j.detail) ? j.detail.map((d: any) => d.msg).join("; ") : msg;
    } catch {}
    if (res.status === 401 && token) setToken(null);
    throw new ApiError(res.status, msg);
  }
  if (opts.raw) return (await res.text()) as T;
  return res.json();
}

export const list = (s: string) => s.split(",").map(x => x.trim()).filter(Boolean);
export const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** Dates and times for sessions are shown in India time unless stated otherwise. */
export const fmtIST = (d: string) => new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) + " IST";
