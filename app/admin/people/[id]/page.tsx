import Link from "next/link";
import { notFound } from "next/navigation";
import { Flash, PageHeader, Pill } from "@/components/ui";
import { logHoursAction } from "@/lib/actions/events";
import { addNoteAction, savePersonAction } from "@/lib/actions/people";
import { DeletePerson } from "@/components/people";
import { getApplicationForUser, getPerson, listEvents, listHours, listNotes, listTags, participationFor, tagIdsForUser } from "@/lib/data";
import { formatDay, formatHours, formatWhen, queryValue, signupLabel } from "@/lib/format";

export const metadata = { title: "Profile" };

export default async function PersonPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const person = await getPerson(Number(id));
  if (!person) notFound();
  const query = await searchParams;
  const tags = await listTags();
  const selected = new Set(await tagIdsForUser(person.id));
  const notes = await listNotes(person.id);
  const hours = await listHours({ userId: person.id });
  const history = await participationFor(person.id);
  const application = await getApplicationForUser(person.id);
  const events = await listEvents();

  return (
    <div className="stack" id="content">
      <PageHeader title={person.name} lede={`${person.email} · ${person.phone || "No phone"}`}>
        <Link className="btn-ghost" href={`/admin/people/${person.id}/summary`}>
          Print involvement summary
        </Link>
      </PageHeader>
      <Flash error={queryValue(query.error)} saved={queryValue(query.saved)} />
      <section className="card stack">
        <h2>Profile</h2>
        {application ? (
          <p>
            <Link href={`/admin/applications/${application.id}`}>View application</Link>
          </p>
        ) : null}
        <form className="stack" action={savePersonAction}>
          <input type="hidden" name="id" value={person.id} />
          <div className="form-grid">
            <label className="field">
              <span>Role</span>
              <select name="role" defaultValue={person.role}>
                <option value="volunteer">Volunteer</option>
                <option value="intern">Intern</option>
              </select>
            </label>
            <label className="field">
              <span>Account</span>
              <select name="account_status" defaultValue={person.account_status}>
                <option value="applicant">Applicant</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="alumni">Alumni</option>
              </select>
            </label>
            <label className="field">
              <span>Background check</span>
              <select name="background_check" defaultValue={person.background_check}>
                <option value="not_started">Not started</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="expired">Expired</option>
              </select>
            </label>
            <label className="field">
              <span>Phone</span>
              <input name="phone" defaultValue={person.phone} />
            </label>
          </div>
          <label className="field">
            <span>Availability</span>
            <textarea className="short" name="availability" defaultValue={person.availability} placeholder="Weekday mornings, Saturday afternoons, or weekends" />
            <p className="muted">Suggested shifts use days and times named here, plus profile tags.</p>
          </label>
          <fieldset>
            <legend>Tags</legend>
            <div className="checks">
              {tags.map((tag) => (
                <label className="check" key={tag.id}>
                  <input type="checkbox" name="tag" value={tag.id} defaultChecked={selected.has(tag.id)} /> {tag.name}
                </label>
              ))}
            </div>
          </fieldset>
          <button className="btn" type="submit">
            Save profile
          </button>
        </form>
      </section>
      <section className="card stack">
        <h2>Notes</h2>
        <p className="muted">Staff only. Don't include ID numbers.</p>
        {notes.map((note) => (
          <article className="note" key={note.id}>
            <p className="copy">{note.body}</p>
            <time>
              {note.author_name} · {formatWhen(note.created_at)}
            </time>
          </article>
        ))}
        {!notes.length ? <p className="muted">No notes yet.</p> : null}
        <form className="stack" action={addNoteAction}>
          <input type="hidden" name="id" value={person.id} />
          <label className="field">
            <span>Add a note</span>
            <textarea name="body" required />
          </label>
          <button className="btn-ghost" type="submit">
            Save note
          </button>
        </form>
      </section>
      <section className="card stack">
        <h2>Hours</h2>
        <p className="hours-total">{formatHours(Number(person.hours_total))}</p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Event</th>
                <th>Hours</th>
              </tr>
            </thead>
            <tbody>
              {hours.map((entry) => (
                <tr key={entry.id}>
                  <td>{formatDay(entry.served_on)}</td>
                  <td>{entry.event_title || entry.note || "Recorded hours"}</td>
                  <td>{formatHours(Number(entry.hours))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {person.background_check !== "approved" ? (
          <p className="banner warn" role="status">
            This person has no background check. You can still record the hours.
          </p>
        ) : null}
        <form className="filters" action={logHoursAction}>
          <input type="hidden" name="userId" value={person.id} />
          <input type="hidden" name="returnTo" value={`/admin/people/${person.id}`} />
          <label className="field">
            <span>Date</span>
            <input type="date" name="servedOn" required />
          </label>
          <label className="field">
            <span>Hours</span>
            <input type="number" name="hours" min={0.25} step={0.25} required />
          </label>
          <label className="field">
            <span>Event</span>
            <select name="eventId" defaultValue="">
              <option value="">Not tied to an event</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </select>
          </label>
          <label className="field wide">
            <span>Note</span>
            <textarea className="short" name="note" />
          </label>
          <button className="btn" type="submit">
            Record hours
          </button>
        </form>
      </section>
      <section className="card stack">
        <h2>Shifts</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Event</th>
                <th>When</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {history.map((item) => (
                <tr key={item.id}>
                  <td>
                    <Link href={`/admin/events/${item.event_id}`}>{item.title}</Link>
                  </td>
                  <td>{formatWhen(item.starts_at)}</td>
                  <td>
                    <Pill value={item.status}>{signupLabel(item.status)}</Pill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!history.length ? <p className="muted">No events yet.</p> : null}
      </section>
      <section className="card stack" id="delete">
        <h2>Delete this person</h2>
        <DeletePerson id={person.id} name={person.name} returnTo={`/admin/people/${person.id}`} open />
      </section>
    </div>
  );
}
