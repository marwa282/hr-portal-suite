

"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { acceptOrganizationInvitation } from "@/lib/api";

export default function InvitationPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();

  const token = String(params?.token ?? "");

  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadSession() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session?.user) {
          setLoading(false);
          return;
        }

        setUserEmail(session.user.email ?? null);
        setLoading(false);
      } catch (err) {
        console.error(err);
        setError("Unable to load your account.");
        setLoading(false);
      }
    }

    loadSession();
  }, []);

  async function handleAccept() {
    if (!token) {
      setError("Invalid invitation link.");
      return;
    }

    setAccepting(true);
    setError("");
    setMessage("");

    try {
      const result = await acceptOrganizationInvitation(token);

      setMessage(
        `Invitation accepted. You joined ${
          result.organizationName ?? "the organization"
        } as ${result.role}.`
      );

      setTimeout(() => {
        router.push("/");
      }, 1200);
    } catch (err) {
      console.error(err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to accept the invitation."
      );

      setAccepting(false);
    }
  }

  function handleLogin() {
    router.push(
      `/login?next=/invite/${encodeURIComponent(token)}`
    );
  }

  function handleSignup() {
    router.push(
      `/signup?next=/invite/${encodeURIComponent(token)}`
    );
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-sm text-gray-500">
          Loading invitation...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-2xl border bg-white p-8 shadow-sm">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-gray-900">
            Team Invitation
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            You have been invited to join an organization.
          </p>
        </div>

        {userEmail ? (
          <>
            <div className="mb-5 rounded-lg bg-gray-50 p-4">
              <p className="text-xs text-gray-500">
                Signed in as
              </p>

              <p className="mt-1 text-sm font-medium text-gray-900">
                {userEmail}
              </p>
            </div>

            <button
              type="button"
              onClick={handleAccept}
              disabled={accepting}
              className="w-full rounded-lg bg-black px-4 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {accepting
                ? "Accepting invitation..."
                : "Accept Invitation"}
            </button>
          </>
        ) : (
          <>
            <div className="mb-5 rounded-lg bg-gray-50 p-4">
              <p className="text-sm text-gray-600">
                Please sign in or create an account using the
                email address that received this invitation.
              </p>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={handleLogin}
                className="w-full rounded-lg bg-black px-4 py-3 text-sm font-medium text-white transition hover:opacity-90"
              >
                Sign In
              </button>

              <button
                type="button"
                onClick={handleSignup}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
              >
                Create Account
              </button>
            </div>
          </>
        )}

        {message && (
          <div className="mt-5 rounded-lg bg-green-50 p-3 text-sm text-green-700">
            {message}
          </div>
        )}

        {error && (
          <div className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}
      </div>
    </main>
  );
}