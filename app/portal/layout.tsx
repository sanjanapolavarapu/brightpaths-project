import { PortalShell } from "@/components/shells";
import { requireUser } from "@/lib/auth";
import { unreadCount } from "@/lib/data";
import { portalUnlocked } from "@/lib/rules";
import { redirect } from "next/navigation";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (user.role === "admin") redirect("/admin");
  const unlocked = portalUnlocked(user);
  return (
    <PortalShell user={user} unread={unlocked ? await unreadCount(user.id, "message") : 0} unlocked={unlocked}>
      {children}
    </PortalShell>
  );
}
