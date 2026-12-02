"use client";

import { useEffect, useState } from "react";
import { resetPasswordAction } from "@/lib/actions/session";
import { passwordWithBrightpaths, randomPasswordExtra } from "@/lib/password-word";

const STORAGE_KEY = "bp_recovery";

export function RecoveryResetForm() {
  const [accessToken, setAccessToken] = useState("");
  const [suggestion, setSuggestion] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const fromHash = hash.get("type") === "recovery" ? hash.get("access_token") || "" : "";
    const stored = fromHash || window.sessionStorage.getItem(STORAGE_KEY) || "";
    if (fromHash) {
      window.sessionStorage.setItem(STORAGE_KEY, fromHash);
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    }
    setAccessToken(stored);
    setSuggestion(passwordWithBrightpaths(randomPasswordExtra()));
    setReady(true);
  }, []);

  if (!ready) return null;
  if (!accessToken) return <p className="banner bad">That reset link is no longer valid. Ask for a new one.</p>;

  return (
    <form
      className="stack"
      action={resetPasswordAction}
      onSubmit={() => window.sessionStorage.removeItem(STORAGE_KEY)}
    >
      <input type="hidden" name="access_token" value={accessToken} />
      <PasswordFields suggestion={suggestion} />
    </form>
  );
}

export function PasswordFields({ suggestion }: { suggestion: string }) {
  return (
    <>
      <p>
        You can use <strong>{suggestion}</strong>. It has brightpaths in it, and you can change the rest.
      </p>
      <label className="field">
        <span>New password</span>
        <input name="password" type="text" autoComplete="new-password" required minLength={8} defaultValue={suggestion} />
      </label>
      <label className="field">
        <span>Confirm password</span>
        <input name="confirm" type="text" autoComplete="new-password" required minLength={8} defaultValue={suggestion} />
      </label>
      <button className="btn" type="submit">
        Save password
      </button>
    </>
  );
}
