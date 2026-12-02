import Link from "next/link";
import { redirect } from "next/navigation";
import { PublicHeader } from "@/components/public-header";
import { Flash } from "@/components/ui";
import { requestPasswordResetAction } from "@/lib/actions/session";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { queryValue } from "@/lib/format";

export const metadata = { title: "Reset password" };

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user));
  const params = await searchParams;
  return (
    <>
      <PublicHeader>
        <Link href="/apply">Apply</Link>
      </PublicHeader>
      <main className="public-main stage" id="content">
        <div className="login-grid">
          <section className="card stack">
            <h1>Reset password</h1>
            <p>Enter the email on the account. The email has a button that opens this site so you can choose a new password.</p>
            <Flash error={queryValue(params.error)} saved={queryValue(params.sent) === "1" ? "resetlink" : ""} />
            <form className="stack" action={requestPasswordResetAction}>
              <label className="field">
                <span>Email</span>
                <input name="email" type="email" autoComplete="username" required />
              </label>
              <button className="btn" type="submit">
                Send reset link
              </button>
              <Link href="/login">Back to sign in</Link>
            </form>
          </section>
        </div>
      </main>
    </>
  );
}
