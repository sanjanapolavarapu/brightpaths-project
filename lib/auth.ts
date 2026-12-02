import { createHmac, timingSafeEqual } from "crypto";
import { cache } from "react";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "./db";
import { requireSessionSecret } from "./session-secret";
import type { User } from "./types";

const COOKIE = "bp_session";
const TWO_WEEKS_MS = 14 * 24 * 60 * 60 * 1000;

const USER_COLUMNS = `id, email, name, phone, role, account_status, background_check, availability, must_change_password, needs_application, created_at`;

function plain<T>(row: Record<string, unknown> | undefined) {
  return row ? ({ ...row } as T) : undefined;
}

// Practice accounts appear only when SHOW_SAMPLE_LOGINS is 1.
export function sampleLoginsOpen() {
  return process.env.SHOW_SAMPLE_LOGINS === "1";
}

// The cookie stores the email, when it expires, and a signature made with SESSION_SECRET.

function sessionSecret() {
  return requireSessionSecret();
}

function sign(payload: string) {
  return createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
}

function encodeSession(email: string, version: number) {
  const payload = Buffer.from(JSON.stringify({ email, exp: Date.now() + TWO_WEEKS_MS, v: version })).toString(
    "base64url",
  );
  return `${payload}.${sign(payload)}`;
}

function readSession(token: string) {
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expected = sign(payload);
  const actual = Buffer.from(signature);
  const match = Buffer.from(expected);
  if (actual.length !== match.length || !timingSafeEqual(actual, match)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as {
      email?: unknown;
      exp?: unknown;
      v?: unknown;
    };
    if (typeof data.email !== "string" || typeof data.exp !== "number") return null;
    if (data.exp < Date.now()) return null;
    const version = typeof data.v === "number" && Number.isInteger(data.v) && data.v >= 0 ? data.v : 0;
    return { email: data.email, version };
  } catch {
    return null;
  }
}

export const getCurrentUser = cache(async function getCurrentUser() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const session = readSession(token);
  if (!session) return null;
  const db = await getDb();
  const row = plain<User & { session_version?: number }>(
    (await db.prepare(`SELECT ${USER_COLUMNS}, session_version FROM users WHERE email = $1`).get(session.email)) as
      | Record<string, unknown>
      | undefined,
  );
  if (!row) return null;
  if ((Number(row.session_version) || 0) !== session.version) return null;
  const { session_version: _version, ...user } = row;
  return {
    ...user,
    must_change_password: Number(user.must_change_password) === 1 ? 1 : 0,
    needs_application: Number(user.needs_application) === 1 ? 1 : 0,
  };
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/portal");
  return user;
}

export function homeFor(user: User) {
  return user.role === "admin" ? "/admin" : "/portal";
}

export function createSession(email: string, version = 0) {
  return encodeSession(email.trim().toLowerCase(), version);
}

export async function setSessionCookie(token: string) {
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TWO_WEEKS_MS / 1000,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.set(COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function verifyLogin(email: string, password: string) {
  const db = await getDb();
  const row = plain<User & { password_hash: string | null; session_version?: number }>(
    (await db
      .prepare(`SELECT ${USER_COLUMNS}, password_hash, session_version FROM users WHERE email = $1`)
      .get(email.trim().toLowerCase())) as Record<string, unknown> | undefined,
  );
  if (!row?.password_hash) return null;
  if (!bcrypt.compareSync(password, row.password_hash)) return null;
  const { password_hash: _hash, session_version: version, ...user } = row;
  return { ...user, sessionVersion: Number(version) || 0 };
}

export async function replacePassword(userId: number, password: string) {
  const db = await getDb();
  const row = plain<{ session_version: number; email: string }>(
    (await db
      .prepare(
        `UPDATE users
         SET password_hash = $1, session_version = session_version + 1, must_change_password = 0
         WHERE id = $2
         RETURNING session_version, email`,
      )
      .get(bcrypt.hashSync(password, 10), userId)) as Record<string, unknown> | undefined,
  );
  if (!row?.email) return null;
  return { email: row.email, sessionVersion: Number(row.session_version) || 0 };
}
