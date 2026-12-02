import { ImportSpreadsheet } from "@/components/import-people";
import { PeopleFilters, PeopleTable } from "@/components/people";
import { Flash, PageHeader } from "@/components/ui";
import { listPeople, listTags } from "@/lib/data";
import { queryValue } from "@/lib/format";
import { announcementSender, mailConfigured } from "@/lib/mail";

function importSummary(params: Record<string, string | string[] | undefined>) {
  const added = countParam(queryValue(params.added));
  const skipped = countParam(queryValue(params.skipped));
  const emailed = countParam(queryValue(params.emailed));
  const held = countParam(queryValue(params.held));
  const failed = countParam(queryValue(params.failed));
  const omitted = queryValue(params.omitted) === "1" ? " Extra columns were not saved." : "";
  let email = "";
  if (added > 0 && emailed && !held && !failed) {
    email = ` Emailed ${emailed}. Each person got their own temporary password and was asked to choose their own.`;
  } else if (added > 0) {
    const bits: string[] = [];
    if (emailed) bits.push(`Emailed ${emailed}.`);
    if (held) bits.push(held === 1 ? "1 practice address was not emailed." : `${held} practice addresses were not emailed.`);
    if (failed) bits.push(failed === 1 ? "1 email did not go out." : `${failed} emails did not go out.`);
    if (held || failed || !emailed) bits.push("Tell anyone who did not get the email the temporary password.");
    email = bits.length ? ` ${bits.join(" ")}` : "";
  }
  return `Added ${added}. Skipped ${skipped}.${omitted}${email}`;
}

function countParam(value: string) {
  const count = Number(value);
  return Number.isInteger(count) && count >= 0 && count <= 300 ? count : 0;
}

export const metadata = { title: "People" };

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const status = queryValue(params.status);
  const people = await listPeople({
    q: queryValue(params.q),
    role: queryValue(params.role),
    status: status === "all" ? "" : status,
    statuses: status ? [] : ["active"],
    tagId: Number(queryValue(params.tag)) || 0,
    background: queryValue(params.background),
  });
  return (
    <div className="stack" id="content">
      <PageHeader title="People" />
      <Flash
        error={queryValue(params.error)}
        saved={queryValue(params.saved) === "import" ? undefined : queryValue(params.saved)}
      />
      {queryValue(params.saved) === "import" ? <p className="banner ok">{importSummary(params)}</p> : null}
      <ImportSpreadsheet emailOn={mailConfigured()} fromEmail={announcementSender()} />
      <PeopleFilters
        action="/admin/people"
        tags={await listTags()}
        values={{
          q: queryValue(params.q),
          role: queryValue(params.role),
          status,
          tag: queryValue(params.tag),
          background: queryValue(params.background),
        }}
      />
      <PeopleTable people={people} />
    </div>
  );
}
