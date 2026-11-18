

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Lock, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const recoveryStarted = useRef(false);

  const mismatch = confirm.length > 0 && password !== confirm;

  useEffect(() => {
    async function initializeRecoverySession() {
      if (recoveryStarted.current) return;
      recoveryStarted.current = true;

      const supabase = createClient();

      try {
        const { data, error } = await supabase.auth.getSession();

        if (error) throw error;

        if (!data.session) {
          throw new Error(
            "Your reset link is invalid or has expired. Please request a new one."
          );
        }

        const url = new URL(window.location.href);

        if (url.searchParams.has("code")) {
          url.searchParams.delete("code");
          window.history.replaceState({}, "", url.toString());
        }

        setReady(true);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to verify your reset link."
        );
      }
    }

    initializeRecoverySession();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (mismatch || !password || !ready) return;

    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) throw error;

      setDone(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update password. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="card-soft p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-shortlistedBg flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-6 h-6 text-shortlisted" />
        </div>

        <h1 className="text-[19px] font-bold text-ink mb-1.5">
          Password updated
        </h1>

        <p className="text-[13.5px] text-inkSoft mb-6">
          You can now sign in with your new password.
        </p>

        <Link href="/login" className="btn-gradient w-full">
          Go to login
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="card-soft p-8">
      <h1 className="text-[20px] font-bold text-ink mb-1.5">
        Set a new password
      </h1>

      <p className="text-[13.5px] text-inkSoft mb-7">
        Choose a strong password you haven&apos;t used before.
      </p>

      <label className="form-label">New password</label>

      <div className="relative mb-5">
        <Lock className="w-4 h-4 text-inkFaint absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          required
          type="password"
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 8 characters"
          className="input-field pl-10"
        />
      </div>

      <label className="form-label">Confirm password</label>

      <div className="relative mb-2">
        <Lock className="w-4 h-4 text-inkFaint absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          required
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Re-enter password"
          className="input-field pl-10"
        />
      </div>

      {mismatch && (
        <p className="text-[12.5px] text-rejected mb-4">
          Passwords don&apos;t match.
        </p>
      )}

      {error && (
        <p className="text-[12.5px] text-rejected mb-4">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={!ready || loading || mismatch || !password}
        className="btn-gradient w-full mt-4"
      >
        {loading
          ? "Updating…"
          : !ready && !error
            ? "Verifying reset link…"
            : "Update password"}
      </button>
    </form>
  );
}



