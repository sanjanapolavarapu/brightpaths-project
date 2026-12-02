import assert from "node:assert/strict";
import test from "node:test";
import { announcementCutoff } from "./format.ts";
import { authUserAlreadyExists, supabaseResetProblem } from "./supabase-mail.ts";
import { accountCreatedText, announcementText, mailboxDraft, mailProblem, passwordResetText, temporaryPassword } from "./mail.ts";
import { hashResetToken } from "./password-reset.ts";

test("practice and invalid addresses are not treated as real inboxes", () => {
  assert.equal(mailProblem("maya@brightpaths.test"), "practice");
  assert.equal(mailProblem("person@example.com"), "practice");
  assert.equal(mailProblem("not-an-email"), "invalid");
  assert.equal(mailProblem("volunteer@brightpaths.org"), null);
});

test("an account note does not add the announcement footer", () => {
  const draft = mailboxDraft({
    subject: "Your Brightpaths volunteer portal account",
    body: "An account was created for you.",
    emails: ["volunteer@brightpaths.org"],
    portalNote: false,
  });
  assert.equal(draft.text, "An account was created for you.");
  assert.doesNotMatch(draft.text, /also in your Brightpaths volunteer portal/);
});

test("a short recipient list opens with the addresses hidden in BCC", () => {
  const draft = mailboxDraft({
    subject: "Saturday still needs help",
    body: "One more person can take this shift.",
    emails: ["maya@brightpaths.org", "not-an-email", "maya@brightpaths.org"],
  });
  assert.deepEqual(draft.emails, ["maya@brightpaths.org"]);
  assert.equal(draft.needsBccPaste, false);
  assert.match(draft.href, /^mailto:\?bcc=maya%40brightpaths\.org/);
  assert.match(draft.text, /Brightpaths volunteer portal\.$/);
});

test("announcement email greets the person and points back to the portal", () => {
  const text = announcementText("Maya Chen", "Saturday still needs one more person.");
  assert.match(text, /^Hi Maya,\n\nSaturday still needs one more person\./);
  assert.match(text, /Brightpaths volunteer portal\.$/);
});

test("a temporary password includes brightpaths", () => {
  const first = temporaryPassword();
  const second = temporaryPassword();
  assert.match(first, /^brightpaths[a-z0-9]+$/);
  assert.notEqual(first, second);
});

test("a new account email names the temporary password and asks for a new one", () => {
  const text = accountCreatedText("Jane Doe", "welcome123", "https://portal.example.org/login");
  assert.match(text, /^Hi Jane,\n\nAn account was created for you on the Brightpaths volunteer portal\./);
  assert.match(text, /Sign in here: https:\/\/portal\.example\.org\/login/);
  assert.match(text, /The password on the account right now is temporary:\n\nwelcome123/);
  assert.match(text, /After you sign in, choose your own password/);
});

test("a supabase reset error stays a short reason", () => {
  assert.equal(supabaseResetProblem(200, "{}"), null);
  assert.equal(supabaseResetProblem(429, "{}"), "rate");
  assert.equal(
    supabaseResetProblem(400, JSON.stringify({ error_code: "email_address_not_authorized" })),
    "unauthorized",
  );
  assert.equal(supabaseResetProblem(500, "nope"), "failed");
  assert.equal(authUserAlreadyExists(422, JSON.stringify({ error_code: "email_exists" })), true);
});

test("an announcement cutoff is three calendar months earlier", () => {
  const from = new Date(2026, 5, 15, 12, 0, 0);
  const cutoff = new Date(announcementCutoff(from));
  assert.equal(cutoff.getFullYear(), 2026);
  assert.equal(cutoff.getMonth(), 2);
  assert.equal(cutoff.getDate(), 15);
});

test("a reset email names the link and does not store the raw token as its hash", () => {
  const token = "reset-token-value";
  const text = passwordResetText("Sam Lee", `https://portal.example.org/login/reset?token=${token}`);
  assert.match(text, /^Hi Sam,\n\nA password reset was requested/);
  assert.match(text, /https:\/\/portal\.example\.org\/login\/reset\?token=reset-token-value/);
  assert.match(text, /one hour/);
  assert.notEqual(hashResetToken(token), token);
  assert.equal(hashResetToken(token), hashResetToken(token));
});

test("a new account email still explains the next step when there is no sign-in link", () => {
  const text = accountCreatedText("", "temp-pass", "");
  assert.doesNotMatch(text, /^Hi /);
  assert.match(text, /Sign in to the Brightpaths volunteer portal with this email address\./);
  assert.match(text, /temp-pass/);
});
