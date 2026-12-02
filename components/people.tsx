import Link from "next/link";
import { deletePersonAction } from "@/lib/actions/people";
import { backgroundLabel, formatHours, roleLabel, statusLabel, tagList } from "@/lib/format";
import type { PersonRow, Tag } from "@/lib/types";
import { Pill, TagPill } from "./ui";

export function DeletePerson({
  id,
  name,
  returnTo,
  open = false,
}: {
  id: number;
  name: string;
  returnTo: string;
  open?: boolean;
}) {
  const form = (
    <form className="stack delete-person-form" action={deletePersonAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <p>
        This permanently deletes {name} and their application, notes, shifts, and hours. It cannot be undone. A copy
        already saved on Upkeep is a separate file and is not changed.
      </p>
      <label className="field">
        <span>Your password</span>
        <input name="password" type="password" required autoComplete="current-password" />
      </label>
      <button className="btn-danger" type="submit">
        Delete forever
      </button>
    </form>
  );
  if (open) return form;
  return (
    <details className="delete-person">
      <summary className="btn-danger">Delete</summary>
      {form}
    </details>
  );
}

export function PeopleFilters({
  action,
  tags,
  values,
  showStatus = true,
}: {
  action: string;
  tags: Tag[];
  values: { q?: string; role?: string; status?: string; tag?: string; background?: string };
  showStatus?: boolean;
}) {
  return (
    <form className="filters" action={action} method="get">
      <label className="field">
        <span>Search</span>
        <input name="q" defaultValue={values.q} placeholder="Name or email" />
      </label>
      <label className="field">
        <span>Role</span>
        <select name="role" defaultValue={values.role ?? ""}>
          <option value="">All roles</option>
          <option value="volunteer">Volunteers</option>
          <option value="intern">Interns</option>
        </select>
      </label>
      {showStatus ? (
        <label className="field">
          <span>Status</span>
          <select name="status" defaultValue={values.status ?? ""}>
            <option value="">Active</option>
            <option value="all">Any status</option>
            <option value="applicant">Applicants</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="alumni">Alumni</option>
          </select>
        </label>
      ) : null}
      <label className="field">
        <span>Tag</span>
        <select name="tag" defaultValue={values.tag ?? ""}>
          <option value="">Any tag</option>
          {tags.map((tag) => (
            <option key={tag.id} value={tag.id}>
              {tag.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Background check</span>
        <select name="background" defaultValue={values.background ?? ""}>
          <option value="">Any</option>
          <option value="approved">Approved</option>
          <option value="pending">Pending</option>
          <option value="not_started">Not started</option>
          <option value="expired">Expired</option>
        </select>
      </label>
      <button className="btn" type="submit">
        Filter
      </button>
      <Link className="btn-ghost" href={action}>
        Clear
      </Link>
    </form>
  );
}

export function PeopleTable({ people, listPath = "/admin/people" }: { people: PersonRow[]; listPath?: string }) {
  if (!people.length) return <p className="muted">No one matches those filters.</p>;
  return (
    <div className="table-wrap card">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Role</th>
            <th>Status</th>
            <th>Tags</th>
            <th>Background check</th>
            <th>Hours</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {people.map((person) => (
            <tr key={person.id}>
              <td>
                <Link href={`/admin/people/${person.id}`}>
                  <strong>{person.name}</strong>
                </Link>
                <div className="muted">{person.email}</div>
              </td>
              <td>
                <Pill kind="role" value={person.role}>{roleLabel(person.role)}</Pill>
              </td>
              <td>
                <Pill value={person.account_status}>{statusLabel(person.account_status)}</Pill>
              </td>
              <td>
                <div className="pills">
                  {tagList(person.tag_names).map((tag) => (
                    <TagPill name={tag} key={tag} />
                  ))}
                </div>
              </td>
              <td>
                <Pill value={person.background_check}>{backgroundLabel(person.background_check)}</Pill>
              </td>
              <td>{formatHours(Number(person.hours_total))}</td>
              <td>
                <DeletePerson id={person.id} name={person.name} returnTo={listPath} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
