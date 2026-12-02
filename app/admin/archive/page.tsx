import { PeopleFilters, PeopleTable } from "@/components/people";
import { Flash, PageHeader } from "@/components/ui";
import { listPeople, listTags } from "@/lib/data";
import { queryValue } from "@/lib/format";

export const metadata = { title: "Archive" };

export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const people = await listPeople({
    q: queryValue(params.q),
    role: queryValue(params.role),
    status: "",
    statuses: ["inactive", "alumni"],
    tagId: Number(queryValue(params.tag)) || 0,
    background: queryValue(params.background),
  });
  return (
    <div className="stack" id="content">
      <PageHeader title="Archive" />
      <Flash error={queryValue(params.error)} saved={queryValue(params.saved)} />
      <PeopleFilters
        action="/admin/archive"
        tags={await listTags()}
        showStatus={false}
        values={{
          q: queryValue(params.q),
          role: queryValue(params.role),
          tag: queryValue(params.tag),
          background: queryValue(params.background),
        }}
      />
      <PeopleTable people={people} listPath="/admin/archive" />
    </div>
  );
}
