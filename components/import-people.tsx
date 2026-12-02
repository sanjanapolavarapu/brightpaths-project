"use client";

import { useActionState } from "react";
import { importVolunteersAction, type ImportDraft } from "@/lib/actions/people";
import { mailboxDraft } from "@/lib/mail";

export function ImportSpreadsheet({ emailOn, fromEmail }: { emailOn: boolean; fromEmail: string }) {
  const [result, action, pending] = useActionState(importVolunteersAction, null as ImportDraft | null);
  return (
    <>
      <section className="card stack">
        <h2>Upload a spreadsheet</h2>
        <p>Excel or CSV. Address, birth date, and ID numbers in the file are skipped.</p>
        <form className="stack" action={action}>
          <label className="field">
            <span>Spreadsheet</span>
            <input
              name="file"
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              required
            />
          </label>
          <p className="muted">
            {emailOn
              ? "Each new person is emailed their own temporary password and asked to sign in and choose their own."
              : "Each new person gets their own temporary password. After the upload, open each email and send it."}
          </p>
          <button className="btn" type="submit" disabled={pending}>
            {pending ? "Uploading…" : "Upload spreadsheet"}
          </button>
        </form>
        {result ? (
          <p className="banner ok">
            Added {result.added}. Skipped {result.skipped}.{result.omitted ? " Extra columns were not saved." : ""}
            {result.emailed ? ` Emailed ${result.emailed}.` : ""}
            {result.notes.length ? " Open each email below and send it. The temporary password is in the note." : ""}
          </p>
        ) : null}
      </section>
      {result?.notes.length ? (
        <section className="card stack">
          <h2>Send the temporary passwords</h2>
          <p>
            {result.emailed
              ? `These notes did not go out. Open each one and send it from ${fromEmail}.`
              : `These notes are not sent on their own yet. Open each one and send it from ${fromEmail}.`}{" "}
            The temporary password is already in the note. Each person should sign in and choose their own password.
          </p>
          <div className="list">
            {result.notes.map((note) => {
              const draft = mailboxDraft({
                subject: note.subject,
                body: note.body,
                emails: [note.email],
                portalNote: false,
              });
              return (
                <div className="filters" key={note.email}>
                  <div>
                    <strong>{note.name}</strong>
                    <div className="muted">{note.email}</div>
                  </div>
                  <a className="btn" href={draft.href}>
                    Open email
                  </a>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </>
  );
}
