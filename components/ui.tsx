import Link from "next/link";
import { formatDay, formatHours } from "@/lib/format";

const ERRORS: Record<string, string> = {
  credentials: "We couldn't match that email and password. Try again.",
  mail: "This site cannot send email yet, so a reset link cannot go out.",
  unauthorized: "Supabase can only email the project owners right now. Other addresses need a mail service before a reset can go out.",
  rate: "Too many reset emails went out this hour. Try again later.",
  failed: "The reset email could not be sent. Try again in a little while.",
  reset: "That reset link is no longer valid. Ask for a new one.",
  sample: "That practice login is turned off. Sign in with the staff email added on Upkeep.",
  missing: "A few required fields are still empty.",
  application: "That application is no longer in the portal.",
  password: "Use a password of at least 8 characters.",
  brightpaths: "Put brightpaths somewhere in the password.",
  closed: "This shift isn't open for sign-up right now.",
  qualify: "This shift isn't a match for your profile yet.",
  already: "You're already on this one.",
  past: "That shift has already started.",
  hours: "Enter a valid date and a number of hours greater than 0.",
  duplicate: "Those hours are already on this shift. Attendance may have added them.",
  person: "Choose a person.",
  staffpassword: "That password does not match your staff login.",
  tag: "Use a name between 2 and 60 characters that isn't already in the list.",
  email: "Enter a valid email address.",
  phone: "Enter a phone number with 10 to 15 digits, or leave it blank.",
  empty: "That spreadsheet has no people to add.",
  match: "Those passwords do not match.",
  taken: "That email is already in the portal.",
  backup: "The copy could not be saved on this computer.",
  csv: "Choose the Excel or CSV spreadsheet you already use.",
  format: "Save that file as an Excel workbook (.xlsx) or CSV, then upload it again.",
  large: "That spreadsheet is too big. Upload 300 people or fewer at a time.",
  columns: "We couldn't find a name and an email in that spreadsheet. Use the file that has each person's name and email.",
};

const SAVED: Record<string, string> = {
  application: "Updated.",
  note: "Note saved.",
  profile: "Saved.",
  event: "Shift saved.",
  hours: "Hours recorded.",
  signup: "You're signed up.",
  waitlist: "You're on the waitlist.",
  cancel: "You're off that shift.",
  attendance: "Attendance updated.",
  message: "Sent.",
  emailed: "Sent. It is in the portal and in their email.",
  portalonly: "Saved in the portal. Open the email on this page and send it.",
  partial: "Saved in the portal. Some emails did not go out.",
  practice: "Saved in the portal. Practice addresses were not emailed.",
  read: "Alerts updated.",
  contact: "Saved.",
  password: "Password updated.",
  reset: "Password updated. Sign in with the new one.",
  resetlink: "If that email has an account, a reset link is on its way. It lasts one hour.",
  applied: "Application sent.",
  site: "Saved.",
  tag: "Saved.",
  staff: "Staff account added.",
  backup: "Copy saved. Download it and keep it private.",
  import: "People added. Each new person was emailed their own temporary password.",
  deleted: "Deleted. That person and their records are gone from the portal and cannot be brought back.",
};

export function Flash({ error, saved }: { error?: string; saved?: string }) {
  if (error && ERRORS[error]) return <p className="banner bad">{ERRORS[error]}</p>;
  if (saved && SAVED[saved]) return <p className="banner ok">{SAVED[saved]}</p>;
  return null;
}

export function PageHeader({
  title,
  lede,
  children,
}: {
  title: string;
  lede?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {lede ? <p>{lede}</p> : null}
      </div>
      {children}
    </header>
  );
}

type PillKind = "role" | "status" | "tag" | "meta" | "channel";

export function Pill({
  value,
  kind = "status",
  children,
}: {
  value: string;
  kind?: PillKind;
  children: React.ReactNode;
}) {
  return <span className={`pill ${kind} ${value}`}>{children}</span>;
}

const TAG_TONES: Record<string, string> = {
  "first steps bags": "bags",
  childcare: "childcare",
  "family resource closet": "closet",
  "donation drives": "drives",
  "events and community": "events",
};

function toneForTag(name: string) {
  const known = TAG_TONES[name.trim().toLowerCase()];
  if (known) return known;
  const extras = ["bags", "childcare", "closet", "drives", "events"];
  let hash = 0;
  for (const char of name) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  return extras[hash % extras.length];
}

export function TagPill({ name }: { name: string }) {
  return <span className={`pill tag ${toneForTag(name)}`}>{name}</span>;
}

export function volunteerGap(filled: number, minimum: number) {
  const gap = Math.max(0, minimum - filled);
  return gap === 1 ? "1 more volunteer to reach the minimum" : `${gap} more volunteers to reach the minimum`;
}

export function VolunteerNeed({
  title,
  when,
  filled,
  capacity,
  minimum,
  action,
}: {
  title: string;
  when: string;
  filled: number;
  capacity: number;
  minimum: number;
  action: React.ReactNode;
}) {
  return (
    <article className="need-row">
      <div>
        <strong>{title}</strong>
        <div className="muted">{when}</div>
        <CapacityBar filled={filled} capacity={capacity} minimum={minimum} />
        <p className="need-gap">{volunteerGap(filled, minimum)}</p>
      </div>
      {action}
    </article>
  );
}

export function CapacityBar({
  filled,
  capacity,
  minimum,
}: {
  filled: number;
  capacity: number;
  minimum: number;
}) {
  const pct = capacity ? Math.min(100, Math.round((filled / capacity) * 100)) : 0;
  const mark = capacity ? Math.min(100, Math.round((minimum / capacity) * 100)) : 0;
  const short = filled < minimum;
  return (
    <div className="capacity">
      <div className="capacity-track" aria-hidden="true">
        {pct > 0 ? <span className={short ? "fill short" : "fill"} style={{ width: `${pct}%` }} /> : null}
        {mark > 2 && mark < 98 ? <span className="capacity-mark" style={{ left: `${mark}%` }} /> : null}
      </div>
      <span>
        {filled} / {capacity} signed up
        {short ? ` · needs ${minimum}` : ""}
      </span>
    </div>
  );
}

export function HoursToolbar({
  path,
  rangeKey,
  from,
  to,
  personId,
  people,
}: {
  path: string;
  rangeKey: string;
  from: string;
  to: string;
  personId?: string;
  people?: { id: number; name: string }[];
}) {
  const person = personId ? `&person=${personId}` : "";
  return (
    <div className="stack">
      <div className="tabs">
        <Link className={rangeKey === "month" ? "current" : ""} href={`${path}?range=month${person}`}>
          This month
        </Link>
        <Link className={rangeKey === "quarter" ? "current" : ""} href={`${path}?range=quarter${person}`}>
          Last 3 months
        </Link>
        <Link className={rangeKey === "all" ? "current" : ""} href={`${path}?range=all${person}`}>
          All hours
        </Link>
      </div>
      <form className="filters" action={path} method="get">
        <label className="field">
          <span>From</span>
          <input type="date" name="from" defaultValue={from} />
        </label>
        <label className="field">
          <span>To</span>
          <input type="date" name="to" defaultValue={to} />
        </label>
        {people ? (
          <label className="field">
            <span>Person</span>
            <select name="person" defaultValue={personId ?? ""}>
              <option value="">Everyone</option>
              {people.map((personOption) => (
                <option key={personOption.id} value={personOption.id}>
                  {personOption.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <button className="btn-ghost" type="submit">
          Apply dates
        </button>
      </form>
    </div>
  );
}

export function HoursTable({
  rows,
}: {
  rows: { id: number; served_on: string; hours: number; event_title: string | null; note: string; person_name?: string }[];
}) {
  if (!rows.length) return <p className="muted">No hours in this range.</p>;
  const total = rows.reduce((sum, row) => sum + Number(row.hours), 0);
  return (
    <div className="stack">
      <p className="hours-total">{formatHours(total)} hours</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              {rows.some((row) => row.person_name) ? <th>Person</th> : null}
              <th>Event</th>
              <th>Hours</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{formatDay(row.served_on)}</td>
                {rows.some((item) => item.person_name) ? <td>{row.person_name}</td> : null}
                <td>{row.event_title || "Recorded hours"}</td>
                <td>{formatHours(Number(row.hours))}</td>
                <td>{row.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
