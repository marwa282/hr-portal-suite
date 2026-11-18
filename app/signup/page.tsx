

"use client";

import { useState,Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import {
  CheckCircle2,
  Building2,
  Mail,
  Lock,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

function SignUpContent() {
  const router = useRouter();
  const params = useSearchParams();
  const supabase = createClient();
  const next = params.get("next");

const isInvitationSignup =
  Boolean(next && next.startsWith("/invite/"));
  
   
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    setLoading(true);
    setError(null);
    
    

    try {
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
             company_name: companyName.trim(),
          },
          ...(isInvitationSignup
            ? {
                emailRedirectTo: `${window.location.origin}${next}`,
              }
            : {}),
        },
      });

      if (signUpError) {
        throw signUpError;
      }

      /*
       * If email confirmation is enabled in Supabase,
       * there will be no active session yet.
       */
      if (!data.session) {
        setSuccess(true);
        return;
      }

      /*
      * Invited users must return to the invitation page.
      * They must NOT create a new organization.
      */
      if (isInvitationSignup && next) {
        router.push(next);
        router.refresh();
        return;
      }

      /*
       * Normal new users go through onboarding.
       */
      router.push("/onboarding-wizard");
      
    } catch (err) {
      console.error(err);

      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Couldn't create your account. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="card-soft p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-shortlistedBg flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="w-6 h-6 text-shortlisted" />
        </div>

        <h1 className="text-[19px] font-bold text-ink mb-1.5">
          Check your email
        </h1>

        <p className="text-[13.5px] text-inkSoft mb-6">
          We sent a confirmation link to{" "}
          <span className="font-semibold text-ink">{email}</span>.
          Confirm your email, then sign in to continue setting up your
          workspace.
        </p>

        <Link
           href={
             isInvitationSignup && next
               ? `/login?next=${encodeURIComponent(next)}`
               : "/login"
           }
           className="btn-gradient w-full"
         >
           Continue to login
         </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="card-soft p-8">
      <h1 className="text-[20px] font-bold text-ink mb-1.5">
        Create your account
      </h1>

      <p className="text-[13.5px] text-inkSoft mb-7">
        Start screening candidates in minutes.
      </p>

      <label className="form-label">Full name</label>

      <div className="relative mb-5">
        <User className="w-4 h-4 text-inkFaint absolute left-3.5 top-1/2 -translate-y-1/2" />

        <input
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Jane Doe"
          className="input-field pl-10"
        />
      </div>

      <label className="form-label">Company name</label>

      <div className="relative mb-5">
        <Building2 className="w-4 h-4 text-inkFaint absolute left-3.5 top-1/2 -translate-y-1/2" />

        <input
          required
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          placeholder="Acme Inc."
          className="input-field pl-10"
        />
      </div>

      <label className="form-label">Work email</label>

      <div className="relative mb-5">
        <Mail className="w-4 h-4 text-inkFaint absolute left-3.5 top-1/2 -translate-y-1/2" />

        <input
          required
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com"
          className="input-field pl-10"
        />
      </div>

      <label className="form-label">Password</label>

      <div className="relative mb-6">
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

      {error && (
        <p className="text-[13px] text-rejected mb-4">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="btn-gradient w-full mb-5"
      >
        {loading ? "Creating account…" : "Create account"}
      </button>

      <p className="text-center text-[13px] text-inkSoft">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-brand hover:text-brand-dark transition-colors"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
export default function SignUpPage() {
  return (
    <Suspense fallback={<div className="card-soft p-8" />}>
      <SignUpContent />
    </Suspense>
  );
}
