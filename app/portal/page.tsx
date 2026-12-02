import Link from "next/link";
import { Flash, PageHeader, Pill, VolunteerNeed } from "@/components/ui";
import { signupAction } from "@/lib/actions/events";
import { requireUser } from "@/lib/auth";
import { getApplicationForUser, hoursByPerson, participationFor, shortEventsFor, suggestedEventsFor, tagIdsForUser } from "@/lib/data";
import { applicationLabel, dateRange, formatHours, formatWhen, queryValue } from "@/lib/format";
import { portalHoldMessage, portalUnlocked } from "@/lib/rules";

export const metadata = { title: "Your home" };

const steps = ["submitted", "interview", "background_check", "approved"] as const;

export default async function PortalHome({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const range = dateRange({ range: "month" });
  const monthHours = await hoursByPerson({ from: range.from, to: range.to, userId: user.id });
  const total = monthHours[0]?.hours ?? 0;
  const application = await getApplicationForUser(user.id);
  const upcoming = (await participationFor(user.id)).filter(
    (item) => item.status === "signed_up" && new Date(item.starts_at).getTime() >= Date.now(),
  );
  const unlocked = portalUnlocked(user);
  const tagIds = unlocked ? await tagIdsForUser(user.id) : [];
  const signedUp = new Set(upcoming.map((item) => item.event_id));
  const short = (unlocked ? await shortEventsFor(user, tagIds) : []).filter((event) => !signedUp.has(event.id));
  const suggested = unlocked ? await suggestedEventsFor(user, tagIds) : [];
  const first = user.name.split(" ")[0];

  return (
    <div className="stack" id="content">
      <PageHeader title={`Hello, ${first}`} />
      <Flash saved={queryValue(params.saved)} />
      {application && user.account_status === "applicant" ? (
        <section className="card stack">
          <h2>Application</h2>
          <div className="timeline">
            {steps.map((step, index) => (
              <span className={index <= steps.indexOf(application.status as (typeof steps)[number]) ? "on" : ""} key={step}>
                {applicationLabel(step)}
              </span>
            ))}
            {application.status === "rejected" ? <span className="on">Not accepted</span> : null}
          </div>
          <p>
            Current step: <Pill value={application.status}>{applicationLabel(application.status)}</Pill>
          </p>
          <p className="muted">{portalHoldMessage(user.account_status)}</p>
        </section>
      ) : null}
      {user.account_status === "alumni" || user.account_status === "inactive" ? (
        <p className="banner info">This profile is archived. Hours are still here.</p>
      ) : null}
      <section className="stats">
        <article className="stat">
          <span>Hours this month</span>
          <b>{formatHours(Number(total))}</b>
        </article>
        <article className="stat">
          <span>Upcoming shifts</span>
          <b>{upcoming.length}</b>
        </article>
      </section>
      <section className="card stack">
        <h2>On your calendar</h2>
        {unlocked
          ? upcoming.map((item) => (
              <Link key={item.id} href={`/portal/events/${item.event_id}`}>
                <strong>{item.title}</strong>
                <div className="muted">{formatWhen(item.starts_at)}</div>
              </Link>
            ))
          : null}
        {unlocked && !upcoming.length ? <p className="muted">No upcoming shifts.</p> : null}
        {!unlocked ? <p className="muted">{portalHoldMessage(user.account_status)}</p> : null}
        <Link href="/portal/hours">Look up your hours</Link>
      </section>
      {suggested.length ? (
        <section className="card stack">
          <h2>Suggested shifts</h2>
          {suggested.map((event) => (
            <Link key={event.id} href={`/portal/events/${event.id}`}>
              {event.title} · {formatWhen(event.starts_at)}
            </Link>
          ))}
        </section>
      ) : null}
      {short.length ? (
        <section className="need-card card stack">
          <div>
            <p className="eyebrow">This week</p>
            <h2>Need volunteers</h2>
            <p className="muted">These shifts are under the minimum, and you qualify. Sign up if you can make one.</p>
          </div>
          <div className="need-list">
            {short.map((event) => (
              <VolunteerNeed
                key={event.id}
                title={event.title}
                when={formatWhen(event.starts_at)}
                filled={event.signed_up}
                capacity={event.capacity}
                minimum={event.minimum_volunteers}
                action={
                  <form action={signupAction}>
                    <input type="hidden" name="eventId" value={event.id} />
                    <button className="btn" type="submit">
                      Sign up
                    </button>
                  </form>
                }
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
