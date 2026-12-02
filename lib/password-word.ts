const EXTRA = "abcdefghijkmnopqrstuvwxyz23456789";

export function passwordWithBrightpaths(extra: string) {
  const suffix = extra.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 6);
  return `brightpaths${suffix}`;
}

export function passwordIncludesBrightpaths(password: string) {
  return password.toLowerCase().includes("brightpaths");
}

export function ownPasswordIssue(password: string, confirm: string) {
  if (password.length < 8) return "short" as const;
  if (password !== confirm) return "match" as const;
  return null;
}

export function randomPasswordExtra(length = 4) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => EXTRA[byte % EXTRA.length]).join("");
}
