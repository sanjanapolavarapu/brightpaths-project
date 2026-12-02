import { Flash, PageHeader, Pill, TagPill } from "@/components/ui";
import { updateOwnProfileAction } from "@/lib/actions/people";
import { requireUser } from "@/lib/auth";
import { getPerson, tagIdsForUser } from "@/lib/data";
import { backgroundLabel, queryValue, roleLabel, statusLabel, tagList } from "@/lib/format";
import { listTags } from "@/lib/data";

export const metadata = { title: "Profile" };

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const person = await getPerson(user.id);
  const tagIds = await tagIdsForUser(user.id);
  const tags = (await listTags()).filter((tag) => tagIds.includes(tag.id));
  return (
    <div className="stack" id="content">
      <PageHeader title="Profile" />
      <Flash error={queryValue(params.error)} saved={queryValue(params.saved)} />
      <section className="card stack">
        <div className="pills">
          <Pill kind="role" value={user.role}>{roleLabel(user.role)}</Pill>
          <Pill value={user.account_status}>{statusLabel(user.account_status)}</Pill>
          <Pill value={user.background_check}>{backgroundLabel(user.background_check)}</Pill>
        </div>
        <div className="pills">
          {tagList(person?.tag_names).map((tag) => (
            <TagPill name={tag} key={tag} />
          ))}
          {!tags.length ? <span className="muted">No interests listed yet. Staff can add those.</span> : null}
        </div>
      </section>
      <section className="card stack">
        <h2>Phone</h2>
        <form className="stack" action={updateOwnProfileAction}>
          <label className="field">
            <span>Email</span>
            <input value={user.email} disabled />
          </label>
          <label className="field">
            <span>Phone</span>
            <input name="phone" defaultValue={user.phone} required />
          </label>
          <label className="field">
            <span>Availability</span>
            <textarea className="short" name="availability" defaultValue={user.availability} placeholder="Weekday mornings, Saturday afternoons, or weekends" />
            <p className="muted">Days and time of day.</p>
          </label>
          <h3>Change password</h3>
          <p className="muted">If you were given a temporary password, replace it here.</p>
          <label className="field">
            <span>Current password</span>
            <input name="currentPassword" type="password" autoComplete="current-password" />
          </label>
          <label className="field">
            <span>New password</span>
            <input name="nextPassword" type="password" autoComplete="new-password" />
          </label>
          <button className="btn" type="submit">
            Save
          </button>
        </form>
      </section>
    </div>
  );
}
