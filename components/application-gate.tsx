"use client";

import { useActionState, useEffect, useRef } from "react";
import type { completeImportedApplicationAction } from "@/lib/actions/applications";
import type { Tag } from "@/lib/types";

export function ApplicationGate({
  tags,
  availability,
  selected,
  action,
}: {
  tags: Tag[];
  availability: string;
  selected: number[];
  action: typeof completeImportedApplicationAction;
}) {
  const [state, submit, pending] = useActionState(action, { error: "" });
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panel.current?.querySelector<HTMLElement>("input, textarea")?.focus();
  }, []);

  function keepFocus(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      return;
    }
    if (event.key !== "Tab" || !panel.current) return;
    const items = [...panel.current.querySelectorAll<HTMLElement>("input, textarea, button")].filter(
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
    <div className="intake-gate" role="presentation">
      <div
        className="card stack"
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="intake-gate-title"
        onKeyDown={keepFocus}
      >
        <h2 id="intake-gate-title">How you'd like to help</h2>
        <p>Your account is already set up. Add the details staff need before you continue.</p>
        <form className="stack" action={submit}>
          {state.error ? <p className="banner bad">{state.error}</p> : null}
          <fieldset>
            <legend>Are you a</legend>
            <div className="checks">
              <label className="check">
                <input type="radio" name="volunteerAs" value="individual" defaultChecked /> Individual
              </label>
              <label className="check">
                <input type="radio" name="volunteerAs" value="church_group" /> Church group
              </label>
              <label className="check">
                <input type="radio" name="volunteerAs" value="corporate_group" /> Corporate group
              </label>
              <label className="check">
                <input type="radio" name="volunteerAs" value="other" /> Other
              </label>
            </div>
          </fieldset>
          <fieldset>
            <legend>Would you like</legend>
            <div className="checks">
              <label className="check">
                <input type="radio" name="cadence" value="once" /> A one-time opportunity
              </label>
              <label className="check">
                <input type="radio" name="cadence" value="ongoing" defaultChecked /> An ongoing opportunity
              </label>
            </div>
          </fieldset>
          <fieldset>
            <legend>How are you interested in helping?</legend>
            <p className="muted">A box marked background check needs that check before those shifts.</p>
            <div className="checks">
              {(tags ?? []).map((tag) => (
                <label className="check" key={tag.id}>
                  <input type="checkbox" name="tag" value={tag.id} defaultChecked={(selected ?? []).includes(tag.id)} /> {tag.name}
                  {tag.requires_background ? " (background check)" : ""}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field">
            <span>Another way you'd like to help</span>
            <textarea className="short" name="otherHelp" placeholder="A skill or interest that isn't in the list" />
          </label>
          <label className="field">
            <span>When can you usually be here?</span>
            <textarea
              className="short"
              name="availability"
              required
              defaultValue={availability}
              placeholder="Weekday mornings, Saturday afternoons, or weekends"
            />
            <p className="muted">Days and time of day.</p>
          </label>
          <label className="field">
            <span>Comments</span>
            <textarea className="short" name="why" />
          </label>
          <label className="field">
            <span>Anything you've done that might help? Optional.</span>
            <textarea className="short" name="experience" />
          </label>
          <button className="btn" type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </button>
        </form>
      </div>
    </div>
  );
}
