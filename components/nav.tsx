"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "./brand";

const adminLinks = [
  ["/admin", "Dashboard"],
  ["/admin/applications", "Applications"],
  ["/admin/people", "People"],
  ["/admin/archive", "Archive"],
  ["/admin/events", "Events"],
  ["/admin/hours", "Hours"],
  ["/admin/messages", "Announcements"],
  ["/admin/site", "Website"],
  ["/admin/upkeep", "Upkeep"],
];

const portalLinks = [
  ["/portal", "Home"],
  ["/portal/events", "Events"],
  ["/portal/hours", "Hours"],
  ["/portal/messages", "Announcements"],
  ["/portal/profile", "Profile"],
];

function Item({ href, label, badge, exact }: { href: string; label: string; badge?: number; exact?: boolean }) {
  const path = usePathname();
  const active = exact ? path === href : path === href || path.startsWith(`${href}/`);
  return (
    <Link className={active ? "active" : ""} href={href}>
      {label}
      {badge ? <span className="badge">{badge}</span> : null}
    </Link>
  );
}

export function AdminNav() {
  return (
    <aside className="sidebar no-print">
      <Wordmark href="/admin" onDark />
      <nav className="side-links" aria-label="Staff">
        {adminLinks.map(([href, label]) => (
          <Item key={href} href={href} label={label} exact={href === "/admin"} />
        ))}
      </nav>
    </aside>
  );
}

export function AlertBell({ unread }: { unread: number }) {
  const path = usePathname();
  const active = path === "/admin/alerts" || path.startsWith("/admin/alerts/");
  const label = unread > 0 ? `Alerts, ${unread} unread` : "Alerts";
  return (
    <Link className={active ? "alert-bell active" : "alert-bell"} href="/admin/alerts" aria-label={label}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 20a2 2 0 0 0 4 0" />
      </svg>
      {unread > 0 ? <span className="badge">{unread}</span> : null}
    </Link>
  );
}

export function PortalNav({ unread, unlocked }: { unread: number; unlocked: boolean }) {
  const links = unlocked
    ? portalLinks
    : portalLinks.filter(([href]) => href !== "/portal/events" && href !== "/portal/messages");
  return (
    <aside className="sidebar no-print">
      <Wordmark href="/portal" onDark />
      <nav className="side-links" aria-label="Your portal">
        {links.map(([href, label]) => (
          <Item
            key={href}
            href={href}
            label={label}
            exact={href === "/portal"}
            badge={href === "/portal/messages" ? unread : 0}
          />
        ))}
      </nav>
    </aside>
  );
}
