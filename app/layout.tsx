import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import { ApplicationGate } from "@/components/application-gate";
import { AuthReturn } from "@/components/auth-return";
import { PasswordGate } from "@/components/password-gate";
import { completeImportedApplicationAction } from "@/lib/actions/applications";
import { getCurrentUser } from "@/lib/auth";
import { listTags, tagIdsForUser } from "@/lib/data";
import "./globals.css";

const sans = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: { default: "Brightpaths volunteer portal", template: "%s · Brightpaths" },
  description: "Apply, pick shifts, and keep hours with Brightpaths volunteers and interns.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const askPassword = user?.must_change_password === 1;
  const askApplication = Boolean(user && !askPassword && user.needs_application === 1 && user.role !== "admin");
  const tags = askApplication && user ? await listTags() : [];
  const selected = askApplication && user ? await tagIdsForUser(user.id) : [];
  return (
    <html lang="en" className={sans.variable}>
      <body>
        <a className="skip" href="#content">
          Skip to content
        </a>
        <AuthReturn />
        {askPassword ? <PasswordGate /> : null}
        {askApplication && user ? (
          <ApplicationGate
            tags={tags}
            availability={user.availability}
            selected={selected}
            action={completeImportedApplicationAction}
          />
        ) : null}
        {children}
      </body>
    </html>
  );
}
