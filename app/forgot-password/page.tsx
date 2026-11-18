
"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const supabase = createClient();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    setLoading(true);
    setError("");

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/reset-password`,
        }
      );

      if (error) {
        throw error;
      }

      setSent(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card-soft p-8">
      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-inkSoft hover:text-ink transition-colors mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to login
      </Link>

      <h1 className="text-[20px] font-bold text-ink mb-1.5">
        {sent ? "Check your email" : "Forgot password?"}
      </h1>

      <p className="text-[13.5px] text-inkSoft mb-7">
        {sent
          ? "If an account exists, we've sent password reset instructions."
          : "Enter your email address and we'll send you a link to reset your password."}
      </p>

      {!sent && (
        <form onSubmit={handleSubmit}>
          <label className="form-label">Email</label>

          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="input-field mb-5"
          />

          {error && (
            <p className="text-[12.5px] text-red-500 mb-4">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-gradient w-full"
          >
            {loading ? "Sending..." : "Send reset link"}
          </button>
        </form>
      )}

      {sent && (
        <Link
          href="/login"
          className="btn-gradient w-full block text-center"
        >
          Back to login
        </Link>
      )}
    </div>
  );
}


