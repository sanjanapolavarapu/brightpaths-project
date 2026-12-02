"use client";

import { useEffect } from "react";

export function AuthReturn() {
  useEffect(() => {
    if (window.location.pathname === "/login/forgot") window.sessionStorage.removeItem("bp_recovery");
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const accessToken = hash.get("access_token") || "";
    const type = hash.get("type") || "";
    if (accessToken && type === "recovery" && window.location.pathname !== "/login/reset") {
      window.location.replace(`/login/reset${window.location.hash}`);
      return;
    }
    const error = hash.get("error_code") || hash.get("error") || "";
    if ((error === "otp_expired" || error === "access_denied") && window.location.pathname !== "/login/forgot") {
      window.location.replace("/login/forgot?error=reset");
    }
  }, []);
  return null;
}
