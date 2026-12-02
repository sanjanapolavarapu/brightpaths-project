"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  clearSessionCookie,
  createSession,
  homeFor,
  replacePassword,
  sampleLoginsOpen,
  setSessionCookie,
  verifyLogin,
} from "../auth";
import { getDb } from "../db";
import { isEmail, text } from "../form";
import { nowIso } from "../format";
import { mailConfigured, mailProblem, sendPasswordResetEmail } from "../mail";
import { hashResetToken, newResetToken, RESET_TTL_MS } from "../password-reset";
import { passwordIncludesBrightpaths } from "../password-word";
import { loginError } from "../rules";
import {
  emailFromAccessToken,
  emailFromRecoveryHash,
  sendSupabasePasswordReset,
  supabaseAuthConfigured,
  syncAuthPassword,
} from "../supabase-mail";

export async function loginAction(formData: FormData) {
  const email = text(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (loginError(email, sampleLoginsOpen(), true) === "sample") redirect("/login?error=sample");
  const user = await verifyLogin(email, password);
  if (loginError(email, sampleLoginsOpen(), Boolean(user)) || !user) redirect("/login?error=credentials");
  await setSessionCookie(createSession(user.email, user.sessionVersion));
  redirect(homeFor(user));
}

function publicUrl(path: string) {
  return headers().then((headerList) => {
    const host = (headerList.get("x-forwarded-host") || headerList.get("host") || "").split(",")[0].trim();
    if (!host || host.length > 200 || /[\s/\\]/.test(host)) return "";
    const forwarded = (headerList.get("x-forwarded-proto") || "").split(",")[0].trim().toLowerCase();
    const proto =
      forwarded === "http" || forwarded === "https"
        ? forwarded
        : host.startsWith("localhost") || host.startsWith("127.0.0.1")
          ? "http"
          : "https";
    return `${proto}://${host}${path}`;
  });
}

export async function requestPasswordResetAction(formData: FormData) {
  const email = text(formData, "email").toLowerCase();
  if (!isEmail(email)) redirect("/login/forgot?error=email");
  const canSend = mailConfigured() || supabaseAuthConfigured();
  if (!canSend) redirect("/login/forgot?error=mail");
  const db = await getDb();
  const person = (await db.prepare("SELECT id, name, email FROM users WHERE email = $1").get(email)) as
    | { id: number; name: string; email: string }
    | undefined;
  if (person && mailProblem(person.email) === null) {
    if (mailConfigured()) {
      const token = newResetToken();
      const expires = new Date(Date.now() + RESET_TTL_MS).toISOString();
      await db.prepare("DELETE FROM password_resets WHERE user_id = $1 AND used_at IS NULL").run(person.id);
      await db
        .prepare("INSERT INTO password_resets (user_id, token_hash, expires_at, created_at) VALUES ($1, $2, $3, $4)")
        .run(person.id, hashResetToken(token), expires, nowIso());
      const url = await publicUrl(`/login/reset?token=${encodeURIComponent(token)}`);
      if (url) await sendPasswordResetEmail({ to: person.email, name: person.name, resetUrl: url });
    } else {
      const url = await publicUrl("/login/reset");
      if (!url) redirect("/login/forgot?error=failed");
      await clearStaleRecovery(person.email);
      const result = await sendSupabasePasswordReset(person.email, url);
      if (result !== "sent") redirect(`/login/forgot?error=${result}`);
    }
  }
  redirect("/login/forgot?sent=1");
}

async function clearStaleRecovery(email: string) {
  const db = await getDb();
  const row = (await db.prepare("SELECT id FROM auth.users WHERE lower(email) = $1").get(email)) as
    | { id: string }
    | undefined;
  if (!row?.id) return;
  await db.prepare("DELETE FROM auth.one_time_tokens WHERE user_id = $1 AND token_type = 'recovery_token'").run(row.id);
  await db.prepare("UPDATE auth.users SET recovery_token = '', recovery_sent_at = NULL WHERE id = $1").run(row.id);
}

function resetBack(token: string, tokenHash: string, accessToken: string) {
  if (tokenHash) return `/login/reset?token_hash=${encodeURIComponent(tokenHash)}&type=recovery`;
  if (accessToken) return "/login/reset";
  return `/login/reset?token=${encodeURIComponent(token)}`;
}

async function saveRecoveredPassword(email: string, authUserId: string, password: string) {
  const db = await getDb();
  const person = (await db.prepare("SELECT id FROM users WHERE email = $1").get(email)) as { id: number } | undefined;
  if (!person) return false;
  const replaced = await replacePassword(person.id, password);
  if (!replaced) return false;
  await syncAuthPassword(authUserId, password);
  return true;
}

export async function resetPasswordAction(formData: FormData) {
  const token = String(formData.get("token") ?? "").trim();
  const tokenHash = String(formData.get("token_hash") ?? "").trim();
  const accessToken = String(formData.get("access_token") ?? "").trim();
  const next = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const back = resetBack(token, tokenHash, accessToken);
  const withError = (code: string) => `${back}${back.includes("?") ? "&" : "?"}error=${code}`;
  if (next.length < 8) redirect(withError("password"));
  if (!passwordIncludesBrightpaths(next)) redirect(withError("brightpaths"));
  if (next !== confirm) redirect(withError("match"));
  const db = await getDb();
  if (accessToken) {
    if (!/^[\w-]{20,}\.[\w-]{10,}\.[\w-]{20,}$/.test(accessToken)) redirect("/login/forgot?error=reset");
    const identity = await emailFromAccessToken(accessToken);
    if (!identity || !(await saveRecoveredPassword(identity.email, identity.id, next))) {
      redirect("/login/forgot?error=reset");
    }
    redirect("/login?saved=reset");
  }
  if (tokenHash) {
    if (!/^[A-Za-z0-9_-]{20,200}$/.test(tokenHash)) redirect("/login/forgot?error=reset");
    const identity = await emailFromRecoveryHash(tokenHash);
    if (!identity || !(await saveRecoveredPassword(identity.email, identity.id, next))) {
      redirect("/login/forgot?error=reset");
    }
    redirect("/login?saved=reset");
  }
  if (!/^[A-Za-z0-9_-]{20,}$/.test(token)) redirect("/login/forgot?error=reset");
  const row = (await db
    .prepare(
      `SELECT id, user_id FROM password_resets
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > $2`,
    )
    .get(hashResetToken(token), nowIso())) as { id: number; user_id: number } | undefined;
  if (!row) redirect("/login/forgot?error=reset");
  const replaced = await replacePassword(row.user_id, next);
  if (!replaced) redirect("/login/forgot?error=reset");
  await db.prepare("UPDATE password_resets SET used_at = $1 WHERE id = $2").run(nowIso(), row.id);
  await db.prepare("DELETE FROM password_resets WHERE user_id = $1 AND used_at IS NULL").run(row.user_id);
  redirect("/login?saved=reset");
}

export async function logoutAction() {
  await clearSessionCookie();
  redirect("/");
}
