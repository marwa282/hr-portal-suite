

import crypto from "node:crypto";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

const GOOGLE_AUTH_URL =
  "https://accounts.google.com/o/oauth2/v2/auth";

const GOOGLE_REDIRECT_URI =
  "http://localhost:3000/api/integrations/google/callback";

const GOOGLE_SCOPE =
  "https://www.googleapis.com/auth/gmail.readonly";

export async function GET() {
  try {
    // -----------------------------------------
    // 1. Create Supabase server client
    // -----------------------------------------

    const supabase = await createClient();

    // -----------------------------------------
    // 2. Verify signed-in user
    // -----------------------------------------

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.redirect(
        new URL(
          "/login",
          "http://localhost:3000"
        )
      );
    }

    // -----------------------------------------
    // 3. Get active organization membership
    // -----------------------------------------

    const {
      data: membership,
      error: membershipError,
    } = await supabase
      .from("organization_members")
      .select("organization_id, role")
      .eq("user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle();

    if (membershipError) {
      console.error(
        "Google OAuth membership error:",
        membershipError
      );

      return NextResponse.json(
        {
          error:
            "Unable to determine organization membership.",
        },
        { status: 500 }
      );
    }

    if (!membership) {
      return NextResponse.json(
        {
          error:
            "No active organization found.",
        },
        { status: 403 }
      );
    }

    // -----------------------------------------
    // 4. Only OWNER / ADMIN can connect
    //    organization email
    // -----------------------------------------

    if (
      membership.role !== "OWNER" &&
      membership.role !== "ADMIN"
    ) {
      return NextResponse.json(
        {
          error:
            "Only organization owners and administrators can connect email.",
        },
        { status: 403 }
      );
    }

    // -----------------------------------------
    // 5. Validate Google environment variables
    // -----------------------------------------

    const clientId =
      process.env.GOOGLE_CLIENT_ID;

    const clientSecret =
      process.env.GOOGLE_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      console.error(
        "Google OAuth environment variables are missing."
      );

      return NextResponse.json(
        {
          error:
            "Google OAuth is not configured.",
        },
        { status: 500 }
      );
    }

    // -----------------------------------------
    // 6. Generate CSRF state
    // -----------------------------------------

    const state =
      crypto
        .randomBytes(32)
        .toString("hex");

    // -----------------------------------------
    // 7. Build Google OAuth authorization URL
    // -----------------------------------------

    const params =
      new URLSearchParams({
        client_id: clientId,

        redirect_uri:
          GOOGLE_REDIRECT_URI,

        response_type: "code",

        scope:
          GOOGLE_SCOPE,

        access_type: "offline",

        prompt: "consent",

        include_granted_scopes:
          "true",

        state,
      });

    const authorizationUrl =
      `${GOOGLE_AUTH_URL}?${params.toString()}`;

    // -----------------------------------------
    // 8. Redirect user to Google
    // -----------------------------------------

    const response =
      NextResponse.redirect(
        authorizationUrl
      );

    // -----------------------------------------
    // 9. Save OAuth state securely
    // -----------------------------------------

    response.cookies.set(
      "cvscan_google_oauth_state",
      state,
      {
        httpOnly: true,

        secure:
          process.env.NODE_ENV ===
          "production",

        sameSite: "lax",

        maxAge: 60 * 10,

        path: "/",
      }
    );

    return response;
  } catch (error) {
    console.error(
      "Google OAuth start error:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Unable to start Google OAuth.",
      },
      { status: 500 }
    );
  }
}