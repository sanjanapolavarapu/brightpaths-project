"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createSession, homeFor, replacePassword, requireAdmin, requireUser, setSessionCookie, verifyLogin } from "../auth";
import { emailTaken, getUser, listTags, replaceUserTags } from "../data";
import { getDb } from "../db";
import { idOf, isEmail, tagIdsFrom, text, uniqueEmail, validPhone, withParam } from "../form";
import { nowIso } from "../format";
import { readVolunteerCsv, readVolunteerTable, tagIdsForLabels } from "../import-csv";
import { accountCreatedText, mailConfigured, sendAccountCreatedEmails, temporaryPassword } from "../mail";
import { ownPasswordIssue } from "../password-word";

const ACCOUNT_EMAIL_SUBJECT = "Your Brightpaths volunteer portal account";

export type ImportNote = {
  email: string;
  name: string;
  subject: string;
  body: string;
};

export type ImportDraft = {
  added: number;
  skipped: number;
  omitted: boolean;
  emailed: number;
  notes: ImportNote[];
};

async function portalSignInUrl() {
  const headerList = await headers();
  const host = (headerList.get("x-forwarded-host") || headerList.get("host") || "").split(",")[0].trim();
  if (!host || host.length > 200 || /[\s/\\]/.test(host)) return "";
  const forwarded = (headerList.get("x-forwarded-proto") || "").split(",")[0].trim().toLowerCase();
  const proto =
    forwarded === "http" || forwarded === "https"
      ? forwarded
      : host.startsWith("localhost") || host.startsWith("127.0.0.1")
        ? "http"
        : "https";
  return `${proto}://${host}/login`;
}

export async function savePersonAction(formData: FormData) {
  await requireAdmin();
  const id = idOf(formData.get("id"));
  const person = await getUser(id);
  if (!person || person.role === "admin") redirect("/admin/people?error=person");
  const role = text(formData, "role");
  const account = text(formData, "account_status");
  const background = text(formData, "background_check");
  const phone = text(formData, "phone");
  const availability = text(formData, "availability");
  const roles = ["volunteer", "intern"];
  const accounts = ["applicant", "active", "inactive", "alumni"];
  const checks = ["not_started", "pending", "approved", "expired"];
  if (!roles.includes(role) || !accounts.includes(account) || !checks.includes(background)) {
    redirect(`/admin/people/${id}?error=missing`);
  }
  if (phone && !validPhone(phone)) redirect(`/admin/people/${id}?error=phone`);
  await (await getDb())
    .prepare(
      `UPDATE users
       SET role = $1, account_status = $2, background_check = $3, phone = $4, availability = $5
       WHERE id = $6`,
    )
    .run(role, account, background, phone, availability, id);
  const known = new Set((await listTags()).map((tag) => tag.id));
  await replaceUserTags(id, tagIdsFrom(formData).filter((tagId) => known.has(tagId)));
  redirect(`/admin/people/${id}?saved=profile`);
}

export async function addNoteAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = idOf(formData.get("id"));
  const body = text(formData, "body");
  if (!await getUser(id) || !body || body.length > 2000) redirect(`/admin/people/${id}?error=missing`);
  await (await getDb())
    .prepare("INSERT INTO notes (user_id, author_id, body, created_at) VALUES ($1, $2, $3, $4)")
    .run(id, admin.id, body, nowIso());
  redirect(`/admin/people/${id}?saved=note`);
}

export async function chooseOwnPasswordAction(_prev: { error: string }, formData: FormData) {
  const user = await requireUser();
  const db = await getDb();
  const flag = await db.prepare("SELECT must_change_password FROM users WHERE id = $1").get(user.id) as
    | { must_change_password: number }
    | undefined;
  if (Number(flag?.must_change_password) !== 1) redirect(homeFor(user));
  const nextPassword = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const issue = ownPasswordIssue(nextPassword, confirm);
  if (issue === "short") return { error: "Use a password of at least 8 characters." };
  if (issue === "match") return { error: "Those passwords do not match." };
  const replaced = await replacePassword(user.id, nextPassword);
  if (!replaced) return { error: "That password could not be saved. Try again." };
  await setSessionCookie(createSession(replaced.email, replaced.sessionVersion));
  redirect(homeFor(user));
}

export async function updateOwnProfileAction(formData: FormData) {
  const user = await requireUser();
  const phone = text(formData, "phone");
  const availability = text(formData, "availability");
  if (!validPhone(phone)) redirect("/portal/profile?error=phone");
  await (await getDb()).prepare("UPDATE users SET phone = $1, availability = $2 WHERE id = $3").run(phone, availability, user.id);

  const nextPassword = String(formData.get("nextPassword") ?? "");
  const current = String(formData.get("currentPassword") ?? "");
  if (nextPassword || current) {
    if (nextPassword.length < 8) redirect("/portal/profile?error=password");
    if (!await verifyLogin(user.email, current)) redirect("/portal/profile?error=credentials");
    const replaced = await replacePassword(user.id, nextPassword);
    if (replaced) await setSessionCookie(createSession(replaced.email, replaced.sessionVersion));
    redirect("/portal/profile?saved=password");
  }
  redirect("/portal/profile?saved=contact");
}

export async function importVolunteersAction(_prev: ImportDraft | null, formData: FormData): Promise<ImportDraft | null> {
  await requireAdmin();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) redirect("/admin/people?error=csv");
  if (file.size > 2_000_000) redirect("/admin/people?error=large");
  const filename = file.name.toLowerCase();
  if (filename.endsWith(".xls") || filename.endsWith(".numbers")) redirect("/admin/people?error=format");
  let parsed: ReturnType<typeof readVolunteerCsv>;
  try {
    parsed = filename.endsWith(".xlsx")
      ? readVolunteerTable(await (await import("../import-sheet")).readXlsx(Buffer.from(await file.arrayBuffer())))
      : readVolunteerCsv(await file.text());
  } catch {
    redirect("/admin/people?error=format");
  }
  if ("error" in parsed) redirect(`/admin/people?error=${parsed.error}`);
  const tags = await listTags();
  const db = await getDb();
  const stamp = nowIso();
  let added = 0;
  let skipped = parsed.skipped;
  const created: { email: string; name: string; temporaryPassword: string }[] = [];
  const seen = new Set<string>();
  for (const row of parsed.rows) {
    const digits = row.phone.replace(/\D/g, "");
    const phone = digits.length >= 10 && digits.length <= 15 ? row.phone : "";
    if (!row.name || !isEmail(row.email) || seen.has(row.email)) {
      skipped += 1;
      continue;
    }
    seen.add(row.email);
    if (await emailTaken(row.email)) {
      skipped += 1;
      continue;
    }
    const password = temporaryPassword();
    let inserted: { lastInsertRowid: number };
    try {
      inserted = await db
        .prepare(
          `INSERT INTO users
            (email, password_hash, name, phone, role, account_status, background_check, availability, must_change_password, needs_application, created_at)
           VALUES ($1, $2, $3, $4, $5, 'active', $6, $7, 1, 1, $8)
           RETURNING id`,
        )
        .run(row.email, bcrypt.hashSync(password, 10), row.name, phone, row.role, row.background, row.availability, stamp);
    } catch (error) {
      if (!uniqueEmail(error)) throw error;
      skipped += 1;
      continue;
    }
    const id = Number(inserted.lastInsertRowid);
    if (!id) {
      skipped += 1;
      continue;
    }
    const tagIds = tagIdsForLabels(row.tags, tags);
    if (tagIds.length) await replaceUserTags(id, tagIds);
    created.push({ email: row.email, name: row.name, temporaryPassword: password });
    added += 1;
  }
  const omitted = parsed.omitted;
  const signInUrl = await portalSignInUrl();
  const noteFor = (person: { email: string; name: string; temporaryPassword: string }) => ({
    email: person.email,
    name: person.name,
    subject: ACCOUNT_EMAIL_SUBJECT,
    body: accountCreatedText(person.name, person.temporaryPassword, signInUrl),
  });
  if (!created.length) {
    const omittedQuery = omitted ? "&omitted=1" : "";
    redirect(`/admin/people?saved=import&added=${added}&skipped=${skipped}&mail=off${omittedQuery}`);
  }
  if (!mailConfigured()) {
    return { added, skipped, omitted, emailed: 0, notes: created.map(noteFor) };
  }
  const deliveries = await sendAccountCreatedEmails(created, { signInUrl });
  const emailed = deliveries.filter((delivery) => delivery.status === "sent").length;
  const unsent = deliveries.filter((delivery) => delivery.status !== "sent");
  if (!unsent.length) {
    const omittedQuery = omitted ? "&omitted=1" : "";
    redirect(
      `/admin/people?saved=import&added=${added}&skipped=${skipped}&emailed=${emailed}&mail=on${omittedQuery}`,
    );
  }
  return { added, skipped, omitted, emailed, notes: unsent.map(noteFor) };
}

function safeDeleteReturn(value: string, id: number) {
  if (value === "/admin/people" || value === "/admin/archive" || value === `/admin/people/${id}`) return value;
  return "/admin/people";
}

const DELETE_PERSON = `
WITH gone AS (
  SELECT id FROM users WHERE id = $1 AND role <> 'admin'
),
drop_notifications AS (
  DELETE FROM notifications WHERE user_id IN (SELECT id FROM gone)
),
drop_recipients AS (
  DELETE FROM message_recipients WHERE user_id IN (SELECT id FROM gone)
),
drop_signups AS (
  DELETE FROM signups WHERE user_id IN (SELECT id FROM gone)
),
drop_hours AS (
  DELETE FROM hours_entries WHERE user_id IN (SELECT id FROM gone)
),
drop_application_alerts AS (
  DELETE FROM notifications
  WHERE href IN (
    SELECT '/admin/applications/' || applications.id::text
    FROM applications
    WHERE applications.user_id IN (SELECT id FROM gone)
  )
  OR href IN (
    SELECT '/admin/people/' || gone.id::text FROM gone
    UNION
    SELECT '/admin/people/' || gone.id::text || '/summary' FROM gone
  )
),
drop_applications AS (
  DELETE FROM applications WHERE user_id IN (SELECT id FROM gone)
),
drop_tags AS (
  DELETE FROM user_tags WHERE user_id IN (SELECT id FROM gone)
),
drop_notes AS (
  DELETE FROM notes WHERE user_id IN (SELECT id FROM gone)
),
drop_sessions AS (
  DELETE FROM sessions WHERE user_id IN (SELECT id FROM gone)
),
keep_notes AS (
  UPDATE notes SET author_id = $2
  WHERE author_id IN (SELECT id FROM gone) AND user_id NOT IN (SELECT id FROM gone)
),
keep_hours AS (
  UPDATE hours_entries SET logged_by = $2
  WHERE logged_by IN (SELECT id FROM gone) AND user_id NOT IN (SELECT id FROM gone)
),
keep_events AS (
  UPDATE events SET created_by = $2 WHERE created_by IN (SELECT id FROM gone)
),
keep_messages AS (
  UPDATE messages SET sent_by = $2 WHERE sent_by IN (SELECT id FROM gone)
)
DELETE FROM users WHERE id IN (SELECT id FROM gone) RETURNING id`;

export async function deletePersonAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = idOf(formData.get("id"));
  const password = String(formData.get("password") ?? "");
  const back = safeDeleteReturn(String(formData.get("returnTo") ?? ""), id);
  if (!id || id === admin.id) redirect(withParam(back, "error", "person"));
  if (!password || !(await verifyLogin(admin.email, password))) {
    redirect(withParam(back, "error", "staffpassword"));
  }
  const removed = await (await getDb()).prepare(DELETE_PERSON).run(id, admin.id);
  if (!removed.lastInsertRowid) redirect(withParam(back, "error", "person"));
  const list = back.startsWith("/admin/archive") ? "/admin/archive" : "/admin/people";
  redirect(`${list}?saved=deleted`);
}

