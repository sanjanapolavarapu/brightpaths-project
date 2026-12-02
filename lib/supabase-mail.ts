import { randomBytes } from "crypto";

export type ResetSend = "sent" | "unauthorized" | "rate" | "failed";

function projectUrl() {
  return (process.env.SUPABASE_URL || "").trim().replace(/\/$/, "");
}

export function supabaseAuthConfigured() {
  const url = projectUrl();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  return url.startsWith("https://") && key.length > 20;
}

function readCode(payload: string) {
  try {
    const parsed = JSON.parse(payload) as { error_code?: unknown; error?: unknown; code?: unknown };
    for (const value of [parsed.error_code, parsed.error, parsed.code]) {
      if (typeof value === "string" && value.length > 0 && value.length < 80) return value;
    }
  } catch {
    // The provider did not return JSON.
  }
  return "";
}

export function supabaseResetProblem(status: number, payload: string): ResetSend | null {
  if (status >= 200 && status < 300) return null;
  const code = readCode(payload);
  if (status === 429 || code === "over_email_send_rate_limit") return "rate";
  if (code === "email_address_not_authorized") return "unauthorized";
  return "failed";
}

export function authUserAlreadyExists(status: number, payload: string) {
  const code = readCode(payload);
  return code === "email_exists" || code === "user_already_exists";
}

async function authFetch(path: string, body: unknown, method = "POST") {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  const response = await fetch(`${projectUrl()}${path}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  return { status: response.status, payload: await response.text() };
}

export async function sendSupabasePasswordReset(email: string, redirectTo: string): Promise<ResetSend> {
  const created = await authFetch("/auth/v1/admin/users", {
    email,
    password: randomBytes(32).toString("base64url"),
    email_confirm: true,
  });
  if (supabaseResetProblem(created.status, created.payload) && !authUserAlreadyExists(created.status, created.payload)) {
    return supabaseResetProblem(created.status, created.payload) ?? "failed";
  }
  const sent = await authFetch("/auth/v1/recover", { email, redirect_to: redirectTo });
  return supabaseResetProblem(sent.status, sent.payload) ?? "sent";
}

export async function emailFromAccessToken(accessToken: string) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  const response = await fetch(`${projectUrl()}/auth/v1/user`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!response.ok) return null;
  try {
    const parsed = (await response.json()) as { email?: unknown; id?: unknown };
    const email = typeof parsed.email === "string" ? parsed.email.trim().toLowerCase() : "";
    const id = typeof parsed.id === "string" ? parsed.id : "";
    if (!email || !id) return null;
    return { email, id };
  } catch {
    return null;
  }
}

export async function emailFromRecoveryHash(tokenHash: string) {
  const verified = await authFetch("/auth/v1/verify", { type: "recovery", token_hash: tokenHash });
  if (verified.status < 200 || verified.status >= 300) return null;
  try {
    const parsed = JSON.parse(verified.payload) as { user?: { email?: unknown; id?: unknown } };
    const email = typeof parsed.user?.email === "string" ? parsed.user.email.trim().toLowerCase() : "";
    const id = typeof parsed.user?.id === "string" ? parsed.user.id : "";
    if (!email || !id) return null;
    return { email, id };
  } catch {
    return null;
  }
}

export async function syncAuthPassword(userId: string, password: string) {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return;
  await authFetch(`/auth/v1/admin/users/${userId}`, { password }, "PUT");
}
