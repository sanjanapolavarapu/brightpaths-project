"use client";

import { useEffect, useRef } from "react";
import { useActionState } from "react";
import { chooseOwnPasswordAction } from "@/lib/actions/people";

export function PasswordGate() {
  const [state, action, pending] = useActionState(chooseOwnPasswordAction, { error: "" });
  const panel = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    first.current?.focus();
  }, []);

  function keepFocus(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      return;
    }
    if (event.key !== "Tab" || !panel.current) return;
    const items = [...panel.current.querySelectorAll<HTMLElement>("input, button")].filter(
      (item) => !item.hasAttribute("disabled"),
    );
    if (!items.length) return;
    const start = items[0];
    const end = items[items.length - 1];
    if (event.shiftKey && document.activeElement === start) {
      event.preventDefault();
      end.focus();
    } else if (!event.shiftKey && document.activeElement === end) {
      event.preventDefault();
      start.focus();
    }
  }

  return (
    <div className="password-gate" role="presentation">
      <div
        className="card stack"
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="password-gate-title"
        onKeyDown={keepFocus}
      >
        <h2 id="password-gate-title">Choose your own password</h2>
        <p>You signed in with a temporary password. Choose your own password for this login.</p>
        <form className="stack" action={action}>
          {state.error ? <p className="banner bad">{state.error}</p> : null}
          <label className="field">
            <span>New password</span>
            <input ref={first} name="password" type="password" autoComplete="new-password" required minLength={8} />
          </label>
          <label className="field">
            <span>Confirm password</span>
            <input name="confirm" type="password" autoComplete="new-password" required minLength={8} />
          </label>
          <button className="btn" type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save password"}
          </button>
        </form>
      </div>
    </div>
  );
}
