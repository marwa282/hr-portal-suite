

"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid, Mail, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

function LoginContent() {
  const router = useRouter();
  const params = useSearchParams();
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (loading) return;

    setLoading(true);
    setError(null);

    try {
      const { error: signInError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (signInError) {
        const errorMessage = signInError.message.toLowerCase();
        const errorCode = signInError.code?.toLowerCase() ?? "";

        console.error("Sign-in error:", {
          status: signInError.status,
          code: signInError.code,
        });

        const isRateLimited =
          signInError.status === 429 ||
          errorCode.includes("rate_limit") ||
          errorMessage.includes("rate limit") ||
          errorMessage.includes("too many requests");

        if (isRateLimited) {
          setError(
            "Too many login attempts. Please wait a few minutes and try again."
          );
        } else {
          setError(
            "Incorrect email or password. Please try again."
          );
        }

        return;
      }

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        console.error("User retrieval error:", {
          message: userError?.message,
        });

        setError(
          "Unable to load your account. Please try again."
        );
        return;
      }

      const { data: membership, error: membershipError } =
        await supabase
          .from("organization_members")
          .select("organization_id")
          .eq("user_id", user.id)
          .is("deleted_at", null)
          .maybeSingle();

      if (membershipError) {
        console.error("Membership check error:", {
          code: membershipError.code,
          message: membershipError.message,
        });

        setError(
          "Unable to check your organization. Please try again."
        );
        return;
      }

      const next = params.get("next");

      if (next?.startsWith("/invite/")) {
        router.push(next);
        router.refresh();
        return;
      }

      if (!membership) {
        router.push("/onboarding-wizard");
        router.refresh();
        return;
      }

      router.push(next || "/");
      router.refresh();
    } catch (err) {
      console.error("Login error:", err);

      setError(
        "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      className="min-h-screen w-full bg-[#F7F8FC] px-4 py-8 text-[#171A2B] sm:px-6"
      style={{ colorScheme: "light" }}
    >
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-md flex-col">

        {/* Logo */}
        <Link
          href="/landing"
          className="mx-auto mb-10 inline-flex items-center gap-2.5"
          aria-label="HR Portal Suite home"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-md shadow-violet-200">
            <LayoutGrid size={21} />
          </span>

          <span className="text-base font-bold tracking-tight">
            HR Portal Suite
          </span>
        </Link>

        {/* Login form */}
        <section className="my-auto">
          <div className="mb-7 text-center">
            <h1 className="text-3xl font-bold tracking-tight">
              Welcome back
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Sign in to your account.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_8px_30px_rgba(30,41,59,0.05)] sm:p-7">

            <form onSubmit={handleSubmit} className="space-y-5">

              {/* Email */}
              <div className="space-y-2">
                <label
                  htmlFor="email"
                  className="block text-sm font-semibold text-slate-700"
                >
                  Email address
                </label>

                <div className="relative">
                  <Mail
                    size={18}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    id="email"
                    name="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                    disabled={loading}
                    className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100 disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="password"
                    className="text-sm font-semibold text-slate-700"
                  >
                    Password
                  </label>

                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold text-violet-600 hover:text-violet-700 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>

                <div className="relative">
                  <Lock
                    size={18}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    id="password"
                    name="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    disabled={loading}
                    className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-100 disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Error */}
              {error && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:from-violet-700 hover:to-indigo-700 focus:outline-none focus:ring-4 focus:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Signing in..." : "Sign in"}
              </button>

            </form>

            <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
              Don&apos;t have an account?{" "}
              <Link
                href="/signup"
                className="font-semibold text-violet-600 hover:text-violet-700 hover:underline"
              >
                Create one
              </Link>
            </div>

          </div>
        </section>

        <footer className="mt-8 text-center text-xs text-slate-400">
          HR Portal Suite · AI Recruitment Platform
        </footer>

      </div>
    </main>
  );
}
export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F7F8FC]" />}>
      <LoginContent />
    </Suspense>
  );
}
