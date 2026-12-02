import Link from "next/link";
import { PasswordFields, RecoveryResetForm } from "@/components/recovery-reset";
import { PublicHeader } from "@/components/public-header";
import { Flash } from "@/components/ui";
import { resetPasswordAction } from "@/lib/actions/session";
import { temporaryPassword } from "@/lib/mail";
import { queryValue } from "@/lib/format";

export const metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const token = queryValue(params.token);
  const tokenHash = queryValue(params.token_hash);
  const link = tokenHash || token;
  const suggestion = temporaryPassword();
  return (
    <>
      <PublicHeader>
        <Link href="/apply">Apply</Link>
      </PublicHeader>
      <main className="public-main stage" id="content">
        <div className="login-grid">
          <section className="card stack">
            <h1>Choose a new password</h1>
            <p>Use at least 8 characters, and keep the word brightpaths in the password.</p>
            <Flash error={queryValue(params.error)} />
            {link ? (
              <form className="stack" action={resetPasswordAction}>
                {tokenHash ? <input type="hidden" name="token_hash" value={tokenHash} /> : <input type="hidden" name="token" value={token} />}
                <PasswordFields suggestion={suggestion} />
              </form>
            ) : (
              <RecoveryResetForm />
            )}
            <Link href="/login/forgot">Ask for a new link</Link>
          </section>
        </div>
      </main>
    </>
  );
}
