import { notFound } from "next/navigation";
import { MailboxSend } from "@/components/mailbox-send";
import { Flash, PageHeader, Pill } from "@/components/ui";
import { getMessage, messageRecipients } from "@/lib/data";
import { channelLabel, emailDeliveryLabel, formatWhen, queryValue, roleLabel, sendsEmail } from "@/lib/format";
import { announcementSender, mailConfigured } from "@/lib/mail";

export const metadata = { title: "Announcement" };

export default async function MessageDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const message = await getMessage(Number(id));
  if (!message) notFound();
  const query = await searchParams;
  const recipients = await messageRecipients(message.id);
  const emailed = recipients.filter((person) => person.email_status === "sent").length;
  const unsent = recipients.length - emailed;
  return (
    <div className="stack" id="content">
      <PageHeader title={message.subject || "Announcement"} lede={`${formatWhen(message.sent_at)} · ${message.sender_name}`}>
        <Pill kind="channel" value={message.channel}>{channelLabel(message.channel)}</Pill>
      </PageHeader>
      <Flash saved={queryValue(query.saved)} />
      {sendsEmail(message.channel) && emailed === 0 && !mailConfigured() ? (
        <MailboxSend
          fromEmail={announcementSender()}
          subject={message.subject || "Announcement"}
          body={message.body}
          emails={recipients.map((person) => person.email)}
        />
      ) : null}
      <section className="card stack">
        <p className="copy">{message.body}</p>
        <p className="muted">{message.filter_summary}</p>
        {sendsEmail(message.channel) && (emailed > 0 || mailConfigured()) ? (
          <p className="muted">
            {emailed} emailed. {unsent} not sent.
          </p>
        ) : null}
      </section>
      <section className="card">
        <h2>Recipients</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Email</th>
                {sendsEmail(message.channel) ? <th>Delivery</th> : null}
              </tr>
            </thead>
            <tbody>
              {recipients.map((person) => (
                <tr key={person.id}>
                  <td>{person.name}</td>
                  <td>{roleLabel(person.role)}</td>
                  <td>{person.email}</td>
                  {sendsEmail(message.channel) ? (
                    <td>
                      <Pill
                        value={
                          person.email_status === "sent"
                            ? "approved"
                            : person.email_status === "failed"
                              ? "rejected"
                              : person.email_status === "skipped"
                                ? "pending"
                                : "inactive"
                        }
                      >
                        {emailDeliveryLabel(person.email_status)}
                      </Pill>
                      {person.email_error ? <div className="muted">{person.email_error}</div> : null}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
